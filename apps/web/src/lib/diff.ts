import type { VersionDiffFile, VersionDiffResult } from "@minerva/shared";
import { getArtifactRecord } from "./artifacts";
import { getDb } from "./db";
import { readVersionFile } from "./storage";

const MAX_DIFF_LINES = 900;

function isTextMime(mime: string): boolean {
  return (
    mime.startsWith("text/") ||
    mime.includes("javascript") ||
    mime.includes("json") ||
    mime.includes("xml") ||
    mime.includes("svg") ||
    mime.includes("mermaid")
  );
}

interface DiffOp {
  type: "context" | "add" | "remove";
  line: string;
  oldLine?: number;
  newLine?: number;
}

/**
 * Pure TypeScript LCS line diff with 3-line surrounding context filtering.
 */
function computeUnifiedLineDiff(oldText: string, newText: string): { hunks: DiffOp[]; truncated: boolean } {
  const a = oldText.replace(/\r\n/g, "\n").split("\n");
  const b = newText.replace(/\r\n/g, "\n").split("\n");

  if (a.length > MAX_DIFF_LINES || b.length > MAX_DIFF_LINES) {
    return { hunks: [], truncated: true };
  }

  const m = a.length;
  const n = b.length;
  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const raw: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: "context", line: a[i], oldLine: i + 1, newLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: "remove", line: a[i], oldLine: i + 1 });
      i++;
    } else {
      raw.push({ type: "add", line: b[j], newLine: j + 1 });
      j++;
    }
  }
  while (i < m) {
    raw.push({ type: "remove", line: a[i], oldLine: i + 1 });
    i++;
  }
  while (j < n) {
    raw.push({ type: "add", line: b[j], newLine: j + 1 });
    j++;
  }

  // Keep only changed lines + 3 lines of surrounding context
  const keep = new Uint8Array(raw.length);
  for (let idx = 0; idx < raw.length; idx++) {
    if (raw[idx].type !== "context") {
      const start = Math.max(0, idx - 3);
      const end = Math.min(raw.length - 1, idx + 3);
      for (let k = start; k <= end; k++) keep[k] = 1;
    }
  }

  const hunks: DiffOp[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    if (keep[idx]) hunks.push(raw[idx]);
  }

  return { hunks: hunks.slice(0, 600), truncated: hunks.length > 600 };
}

export async function diffArtifactVersions(
  slug: string,
  fromVersionStr: string,
  toVersionStr: string
): Promise<VersionDiffResult> {
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) throw new Error("Artefato não encontrado.");

  const fromVer = await db.getVersion(artifact.id, fromVersionStr);
  const toVer = await db.getVersion(artifact.id, toVersionStr);
  if (!fromVer || !toVer) {
    throw new Error("Uma ou ambas as versões informadas não existem.");
  }

  const oldMap = new Map(fromVer.files.map((f) => [f.path, f]));
  const newMap = new Map(toVer.files.map((f) => [f.path, f]));
  const allPaths = Array.from(new Set([...oldMap.keys(), ...newMap.keys()])).sort();

  const files: VersionDiffFile[] = [];
  let addedFiles = 0;
  let removedFiles = 0;
  let modifiedFiles = 0;
  let unchangedFiles = 0;

  for (const p of allPaths) {
    const oldF = oldMap.get(p);
    const newF = newMap.get(p);

    if (!oldF && newF) {
      addedFiles++;
      const isBinary = !isTextMime(newF.mimeType);
      let hunks: DiffOp[] | undefined;
      if (!isBinary) {
        const buf = await readVersionFile(artifact.id, toVer.version, p);
        if (buf) {
          hunks = buf.buffer
            .toString("utf-8")
            .replace(/\r\n/g, "\n")
            .split("\n")
            .slice(0, 120)
            .map((line, idx) => ({ type: "add" as const, line, newLine: idx + 1 }));
        }
      }
      files.push({
        path: p,
        change: "added",
        oldBytes: 0,
        newBytes: newF.sizeBytes,
        isBinary,
        hunks,
      });
    } else if (oldF && !newF) {
      removedFiles++;
      files.push({
        path: p,
        change: "removed",
        oldBytes: oldF.sizeBytes,
        newBytes: 0,
        isBinary: !isTextMime(oldF.mimeType),
      });
    } else if (oldF && newF) {
      if (oldF.sha256 === newF.sha256) {
        unchangedFiles++;
        files.push({
          path: p,
          change: "unchanged",
          oldBytes: oldF.sizeBytes,
          newBytes: newF.sizeBytes,
          isBinary: !isTextMime(newF.mimeType),
        });
      } else {
        modifiedFiles++;
        const isBinary = !isTextMime(newF.mimeType);
        let hunks: DiffOp[] | undefined;
        let truncated = false;
        if (!isBinary) {
          const [oldBuf, newBuf] = await Promise.all([
            readVersionFile(artifact.id, fromVer.version, p),
            readVersionFile(artifact.id, toVer.version, p),
          ]);
          if (oldBuf && newBuf) {
            const diff = computeUnifiedLineDiff(
              oldBuf.buffer.toString("utf-8"),
              newBuf.buffer.toString("utf-8")
            );
            hunks = diff.hunks;
            truncated = diff.truncated;
          }
        }
        files.push({
          path: p,
          change: "modified",
          oldBytes: oldF.sizeBytes,
          newBytes: newF.sizeBytes,
          isBinary,
          hunks,
          truncated,
        });
      }
    }
  }

  const oldSections = new Set(fromVer.sections.map((s) => s.title));
  const newSections = new Set(toVer.sections.map((s) => s.title));
  const addedSections = toVer.sections.map((s) => s.title).filter((t) => !oldSections.has(t));
  const removedSections = fromVer.sections.map((s) => s.title).filter((t) => !newSections.has(t));

  return {
    slug,
    fromVersion: fromVer.version,
    toVersion: toVer.version,
    summary: {
      addedFiles,
      removedFiles,
      modifiedFiles,
      unchangedFiles,
      addedSections,
      removedSections,
    },
    files,
  };
}
