import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { guessMimeType, sanitizeArtifactPath, type StoredArtifactFile } from "@minerva/shared";
import { getConfig } from "./config";

export interface PreparedFile {
  path: string;
  buffer: Buffer;
  mimeType: string;
}

function getArtifactVersionDir(artifactId: string, version: string): string {
  const safeVersion = version.replace(/[^0-9a-zA-Z.-]/g, "_");
  const root = path.resolve(getConfig().dataDir, "artifacts");
  const versionDir = path.resolve(root, artifactId, `v${safeVersion}`);
  if (!versionDir.startsWith(root + path.sep)) {
    throw new Error("Invalid artifact storage path");
  }
  return versionDir;
}

export async function saveVersionFiles(
  artifactId: string,
  version: string,
  files: PreparedFile[]
): Promise<{ storedFiles: StoredArtifactFile[]; totalBytes: number }> {
  const versionDir = getArtifactVersionDir(artifactId, version);
  await fs.mkdir(versionDir, { recursive: true });

  const storedFiles: StoredArtifactFile[] = [];
  let totalBytes = 0;

  for (const file of files) {
    const safePath = sanitizeArtifactPath(file.path);
    const fullPath = path.resolve(versionDir, safePath);
    if (!fullPath.startsWith(versionDir + path.sep)) {
      throw new Error(`Path traversal rejected: ${file.path}`);
    }

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, file.buffer);

    const sha256 = crypto.createHash("sha256").update(file.buffer).digest("hex");
    const sizeBytes = file.buffer.byteLength;
    totalBytes += sizeBytes;

    storedFiles.push({
      path: safePath,
      mimeType: file.mimeType || guessMimeType(safePath),
      sizeBytes,
      sha256,
    });
  }

  return { storedFiles, totalBytes };
}

export async function readVersionFile(
  artifactId: string,
  version: string,
  relativePath: string
): Promise<{ buffer: Buffer; mimeType: string; safePath: string } | null> {
  const safePath = sanitizeArtifactPath(relativePath);
  const versionDir = getArtifactVersionDir(artifactId, version);
  const fullPath = path.resolve(versionDir, safePath);
  if (!fullPath.startsWith(versionDir + path.sep)) {
    return null;
  }

  try {
    const buffer = await fs.readFile(fullPath);
    return { buffer, mimeType: guessMimeType(safePath), safePath };
  } catch {
    return null;
  }
}

export async function deleteArtifactStorage(artifactId: string): Promise<void> {
  const root = path.resolve(getConfig().dataDir, "artifacts");
  const artifactDir = path.resolve(root, artifactId);
  if (!artifactDir.startsWith(root + path.sep)) {
    return;
  }
  await fs.rm(artifactDir, { recursive: true, force: true });
}
