"use client";

import {
  suggestNextVersions,
  type ArtifactAccessMode,
  type ArtifactDetail,
  type ArtifactFileInput,
  type ArtifactType,
  type ProjectSummary,
  type PublishArtifactResult,
  type SessionUser,
  type VersionStatus,
} from "@minerva/shared";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  FileUp,
  FolderUp,
  Layers,
  ListTree,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { OtpGate } from "./OtpGate";

const BINARY_EXTS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".ico",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".mp3",
  ".wav",
  ".ogg",
  ".mp4",
  ".webm",
  ".wasm",
]);

const IGNORED_PATH_PARTS = ["node_modules/", ".git/", ".next/", "__pycache__/", ".venv/"];
const IGNORED_FILE_NAMES = new Set([".DS_Store", "Thumbs.db", ".env", ".env.local"]);

interface UploadedItem extends ArtifactFileInput {
  sizeBytes: number;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectArtifactType(files: UploadedItem[], entryFile: string): ArtifactType {
  const lowerEntry = entryFile.toLowerCase();
  if (lowerEntry.endsWith(".md") || lowerEntry.endsWith(".markdown")) return "markdown";
  if (lowerEntry.endsWith(".html") || lowerEntry.endsWith(".htm")) return "html";
  if (files.some((f) => /\.(html|htm)$/i.test(f.path))) return "html";
  if (files.some((f) => /\.(md|markdown)$/i.test(f.path))) return "markdown";
  return "html";
}

function pickDefaultEntryFile(files: UploadedItem[]): string {
  return (
    files.find((f) => f.path.toLowerCase() === "index.html")?.path ||
    files.find((f) => f.path.toLowerCase().endsWith("/index.html"))?.path ||
    files.find((f) => /\.(html|htm)$/i.test(f.path))?.path ||
    files.find((f) => f.path.toLowerCase() === "readme.md")?.path ||
    files.find((f) => f.path.toLowerCase() === "index.md")?.path ||
    files.find((f) => /\.(md|markdown)$/i.test(f.path))?.path ||
    files[0]?.path ||
    ""
  );
}

function inferTitleFromFiles(files: UploadedItem[], entryFile: string): string {
  const entry = files.find((f) => f.path === entryFile) || files[0];
  if (!entry) return "";

  if (entry.encoding !== "base64") {
    if (/\.(html|htm)$/i.test(entry.path)) {
      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(entry.content);
      if (titleMatch?.[1]?.trim()) return titleMatch[1].trim().slice(0, 120);
      const h1Match = /<h1[^>]*>([^<]+)<\/h1>/i.exec(entry.content);
      if (h1Match?.[1]?.trim()) return h1Match[1].trim().slice(0, 120);
    } else if (/\.(md|markdown)$/i.test(entry.path)) {
      const h1Match = /^#\s+(.+)$/m.exec(entry.content);
      if (h1Match?.[1]?.trim()) return h1Match[1].replace(/[`*_~]/g, "").trim().slice(0, 120);
    }
  }

  const base = entry.path.split("/").pop() || entry.path;
  const cleaned = base.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  return cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "";
}

function extractPreviewSections(entry: UploadedItem | undefined, type: ArtifactType): string[] {
  if (!entry || entry.encoding === "base64") return [];
  if (type === "markdown") {
    const out: string[] = [];
    let inFence = false;
    for (const line of entry.content.split(/\r?\n/)) {
      const t = line.trim();
      if (/^```|^~~~/.test(t)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      const m = /^(#{1,3})\s+(.+?)\s*#*$/.exec(t);
      if (m?.[2]) out.push(m[2].replace(/[`*_~]/g, "").trim());
    }
    return out;
  }

  const out: string[] = [];
  const regex = /data-minerva-section\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(entry.content)) !== null) {
    if (m[1]?.trim()) out.push(m[1].trim());
  }
  return out;
}

/**
 * Builds an isolated preview document for multi-file HTML/CSS/JS bundles by inlining
 * uploaded relative stylesheets and scripts so the user can preview before publishing.
 */
function buildHtmlPreviewDoc(files: UploadedItem[], entryFile: string): string {
  const entry = files.find((f) => f.path === entryFile);
  if (!entry || entry.encoding === "base64") return "";

  const fileMap = new Map<string, UploadedItem>();
  for (const f of files) {
    fileMap.set(f.path.replace(/^\.\//, "").toLowerCase(), f);
  }

  const entryDir = entryFile.includes("/") ? entryFile.slice(0, entryFile.lastIndexOf("/") + 1) : "";
  const resolveRel = (rawRef: string): UploadedItem | undefined => {
    const clean = rawRef.split("?")[0].split("#")[0].replace(/^\.\//, "");
    return fileMap.get(`${entryDir}${clean}`.toLowerCase()) || fileMap.get(clean.toLowerCase());
  };

  let html = entry.content;

  // Inline local <link rel="stylesheet" href="...">
  html = html.replace(
    /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
    (full, href: string) => {
      if (/^https?:|^\/\//i.test(href)) return full;
      const target = resolveRel(href);
      return target && target.encoding !== "base64" ? `<style>\n${target.content}\n</style>` : full;
    }
  );
  html = html.replace(
    /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']stylesheet["'][^>]*\/?>/gi,
    (full, href: string) => {
      if (/^https?:|^\/\//i.test(href)) return full;
      const target = resolveRel(href);
      return target && target.encoding !== "base64" ? `<style>\n${target.content}\n</style>` : full;
    }
  );

  // Inline local <script src="..."></script>
  html = html.replace(
    /<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/gi,
    (full, pre: string, src: string, post: string) => {
      if (/^https?:|^\/\//i.test(src)) return full;
      const target = resolveRel(src);
      if (!target || target.encoding === "base64") return full;
      const safeJs = target.content.replace(/<\/script>/gi, "<\\/script>");
      return `<script${pre}${post}>\n${safeJs}\n</script>`;
    }
  );

  // Inline local image data URIs when small/uploaded
  html = html.replace(/(<img\b[^>]*src=["'])([^"']+)(["'])/gi, (full, before, src: string, after) => {
    if (/^https?:|^data:|^\/\//i.test(src)) return full;
    const target = resolveRel(src);
    if (!target) return full;
    if (target.encoding === "base64") {
      const ext = target.path.split(".").pop()?.toLowerCase() || "png";
      const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
      return `${before}data:${mime};base64,${target.content}${after}`;
    }
    if (target.path.toLowerCase().endsWith(".svg")) {
      return `${before}data:image/svg+xml;charset=utf-8,${encodeURIComponent(target.content)}${after}`;
    }
    return full;
  });

  return html;
}

// Recursively read dropped folders & files using FileSystemEntry when available
interface WebkitEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  fullPath: string;
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (cb: (entries: WebkitEntry[]) => void, err?: (e: unknown) => void) => void;
  };
}

async function collectFilesFromDataTransfer(dt: DataTransfer): Promise<Array<{ file: File; relativePath: string }>> {
  const results: Array<{ file: File; relativePath: string }> = [];

  async function walkEntry(entry: WebkitEntry, prefix = "") {
    if (entry.isFile && entry.file) {
      const file = await new Promise<File>((resolve, reject) => entry.file!(resolve, reject));
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      results.push({ file, relativePath: rel });
    } else if (entry.isDirectory && entry.createReader) {
      if (["node_modules", ".git", ".next", "__pycache__", ".venv"].includes(entry.name)) return;
      const reader = entry.createReader();
      const readBatch = (): Promise<WebkitEntry[]> =>
        new Promise((resolve, reject) => reader.readEntries(resolve, reject));
      let batch = await readBatch();
      while (batch.length > 0) {
        const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
        for (const child of batch) {
          await walkEntry(child, nextPrefix);
        }
        batch = await readBatch();
      }
    }
  }

  const items = Array.from(dt.items || []);
  const hasEntries = items.some((it) => typeof (it as DataTransferItem & { webkitGetAsEntry?: () => WebkitEntry | null }).webkitGetAsEntry === "function");

  if (hasEntries) {
    for (const item of items) {
      const getEntry = (item as DataTransferItem & { webkitGetAsEntry?: () => WebkitEntry | null }).webkitGetAsEntry;
      const entry = getEntry ? getEntry.call(item) : null;
      if (entry) {
        await walkEntry(entry, "");
      }
    }
    if (results.length > 0) return results;
  }

  for (const file of Array.from(dt.files || [])) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    results.push({ file, relativePath: rel });
  }
  return results;
}

export function PublishForm({
  user,
  projects,
  existingArtifact,
}: {
  user: SessionUser | null;
  projects: ProjectSummary[];
  existingArtifact: ArtifactDetail | null;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const suggested = useMemo(
    () => suggestNextVersions(existingArtifact?.latestVersion ?? null),
    [existingArtifact?.latestVersion]
  );

  const isEditorOnly = existingArtifact?.myRole === "editor";

  const [files, setFiles] = useState<UploadedItem[]>([]);
  const [entryFile, setEntryFile] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [activeView, setActiveView] = useState<"files" | "preview">("files");

  const [title, setTitle] = useState(existingArtifact?.title || "");
  const [description, setDescription] = useState(existingArtifact?.description || "");
  const [slug, setSlug] = useState(existingArtifact?.slug || "");
  const [projectSlug, setProjectSlug] = useState(existingArtifact?.projectSlug || "");
  const [accessMode, setAccessMode] = useState<ArtifactAccessMode>(
    existingArtifact?.accessMode || "unlisted"
  );
  const [labels, setLabels] = useState(existingArtifact?.labels.join(", ") || "");
  const [version, setVersion] = useState(suggested.patch);
  const [initialStatus, setInitialStatus] = useState<VersionStatus>("draft");
  const [changelog, setChangelog] = useState(
    existingArtifact ? `Atualização v${suggested.patch}` : "Versão inicial"
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublishArtifactResult | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const detectedType = useMemo<ArtifactType | null>(() => {
    if (files.length === 0) return existingArtifact?.type ?? null;
    return detectArtifactType(files, entryFile);
  }, [files, entryFile, existingArtifact?.type]);

  const totalBytes = useMemo(() => files.reduce((sum, f) => sum + f.sizeBytes, 0), [files]);

  const entryItem = useMemo(
    () => files.find((f) => f.path === entryFile) || files[0],
    [files, entryFile]
  );

  const previewSections = useMemo(
    () => (detectedType ? extractPreviewSections(entryItem, detectedType) : []),
    [entryItem, detectedType]
  );

  const htmlPreviewDoc = useMemo(() => {
    if (detectedType !== "html" || files.length === 0) return "";
    return buildHtmlPreviewDoc(files, entryFile || files[0].path);
  }, [detectedType, files, entryFile]);

  async function processIncomingFiles(incoming: Array<{ file: File; relativePath: string }>) {
    if (incoming.length === 0) return;
    setError(null);

    const loaded: UploadedItem[] = [];
    for (const { file, relativePath } of incoming) {
      const cleanRel = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
      const fileName = cleanRel.split("/").pop() || cleanRel;
      if (
        IGNORED_FILE_NAMES.has(fileName) ||
        fileName.startsWith(".env.") ||
        IGNORED_PATH_PARTS.some((part) => cleanRel.includes(part))
      ) {
        continue;
      }

      const ext = cleanRel.includes(".") ? `.${cleanRel.split(".").pop()?.toLowerCase()}` : "";
      if (BINARY_EXTS.has(ext)) {
        const b64 = await readFileAsBase64(file);
        loaded.push({
          path: cleanRel,
          content: b64,
          encoding: "base64",
          sizeBytes: file.size,
        });
      } else {
        const text = await file.text();
        loaded.push({
          path: cleanRel,
          content: text,
          encoding: "utf-8",
          sizeBytes: file.size,
        });
      }
    }

    if (loaded.length === 0) {
      setError("Nenhum arquivo publicável encontrado na seleção.");
      return;
    }

    // Strip common root folder prefix when an entire folder is uploaded (e.g. "dashboard/index.html" -> "index.html")
    const firstSegments = new Set(
      loaded.map((f) => (f.path.includes("/") ? f.path.split("/")[0] : ""))
    );
    const singleRootFolder =
      firstSegments.size === 1 &&
      [...firstSegments][0] !== "" &&
      ![...firstSegments][0].includes(".");

    const normalized = singleRootFolder
      ? loaded.map((f) => ({
          ...f,
          path: f.path.slice([...firstSegments][0].length + 1),
        }))
      : loaded;

    setFiles((prev) => {
      const byPath = new Map(prev.map((f) => [f.path, f]));
      for (const f of normalized) byPath.set(f.path, f);
      const merged = Array.from(byPath.values()).sort((a, b) => a.path.localeCompare(b.path));

      const nextEntry =
        entryFile && merged.some((f) => f.path === entryFile)
          ? entryFile
          : pickDefaultEntryFile(merged);
      setEntryFile(nextEntry);

      if (!title.trim()) {
        const inferred = inferTitleFromFiles(merged, nextEntry);
        if (inferred) setTitle(inferred);
      }

      return merged;
    });
  }

  async function handleFileList(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const mapped = Array.from(fileList).map((file) => ({
      file,
      relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
    }));
    await processIncomingFiles(mapped);
  }

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const collected = await collectFilesFromDataTransfer(e.dataTransfer);
    await processIncomingFiles(collected);
  }

  function removeFile(pathToRemove: string) {
    setFiles((prev) => {
      const next = prev.filter((f) => f.path !== pathToRemove);
      if (entryFile === pathToRemove) {
        setEntryFile(pickDefaultEntryFile(next));
      }
      if (next.length === 0) {
        setActiveView("files");
      }
      return next;
    });
  }

  function clearFiles() {
    setFiles([]);
    setEntryFile("");
    setActiveView("files");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (files.length === 0) {
      setError("Envie pelo menos um arquivo (.html, .md ou pacote HTML/CSS/JS) para publicar.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || undefined,
        slug: slug.trim() || undefined,
        projectSlug: projectSlug || undefined,
        type: detectedType || undefined,
        accessMode,
        labels: labels
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        version: version.trim() || undefined,
        status: isEditorOnly ? "draft" : initialStatus,
        changelog: changelog.trim() || undefined,
        entryFile: entryFile || undefined,
        files: files.map(({ path, content, encoding, mimeType }) => ({
          path,
          content,
          encoding,
          mimeType,
        })),
        allowUpdate: true,
      };

      const res = await fetch("/api/artifacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as PublishArtifactResult & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível salvar a versão.");
        return;
      }
      setResult(data);
    } catch {
      setError("Erro de conexão ao enviar o artefato.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyResultUrl() {
    if (!result) return;
    const shareUrl = `${window.location.origin}/a/${result.artifact.slug}?v=${result.version.version}`;
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-4 py-14 flex justify-center">
        <OtpGate
          title="Entrar para publicar"
          subtitle="Informe seu e-mail para receber um código OTP de 6 dígitos e enviar seus artefatos ou gerar novas versões SemVer."
          standalone={false}
          showAdminKeyOption
        />
      </main>
    );
  }

  const entryCandidates = files.filter((f) => /\.(html|htm|md|markdown)$/i.test(f.path));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 minerva-blueprint-subtle flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
            {existingArtifact
              ? `Nova Versão SemVer · atual v${existingArtifact.latestVersion}`
              : "Envio de Artefato · Upload Direto"}
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-[-0.04em] text-[var(--fg)]">
            {existingArtifact ? `Atualizar "${existingArtifact.title}"` : "Enviar novo artefato"}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--fg-muted)]">
            Arraste seu arquivo <strong>Markdown (.md)</strong>, página <strong>HTML</strong> ou uma{" "}
            <strong>pasta completa HTML/CSS/JS</strong> com assets — detectamos tipo, título e seções automaticamente.
          </p>
        </div>

        {files.length > 0 && (
          <div className="inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView("files")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                activeView === "files"
                  ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-[var(--accent)]" />
              Arquivos ({files.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView("preview")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                activeView === "preview"
                  ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-[var(--accent)]" />
              Pré-visualização
            </button>
          </div>
        )}
      </div>

      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".html,.htm,.css,.js,.mjs,.md,.markdown,.json,.csv,.svg,.png,.jpg,.jpeg,.gif,.webp,.ico,.woff,.woff2,.ttf,.txt"
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={(el) => {
          folderInputRef.current = el;
          if (el) {
            el.setAttribute("webkitdirectory", "");
            el.setAttribute("directory", "");
          }
        }}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Published Success Banner */}
      {result && (
        <div className="mt-6 rounded-2xl border border-[var(--success)]/40 bg-[var(--success-soft)] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--success)]">
                Versão v{result.version.version} salva como{" "}
                {result.version.status === "published" ? "PUBLICADO" : "RASCUNHO (pronto para curadoria)"}!
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--fg)]">
                {result.version.fileCount} {result.version.fileCount === 1 ? "arquivo" : "arquivos"} ·{" "}
                {result.version.sections.length} seções detectadas ·{" "}
                {typeof window !== "undefined"
                  ? `${window.location.origin}/a/${result.artifact.slug}?v=${result.version.version}`
                  : result.versionUrl}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={copyResultUrl}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--fg)] cursor-pointer"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUrl ? "Copiado!" : "Copiar link"}
              </button>
              <Link
                href={`/a/${result.artifact.slug}?v=${encodeURIComponent(result.version.version)}`}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                {result.version.status === "draft" ? "Revisar & Aprovar" : "Abrir artefato"}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left: Upload Dropzone, Bundle Inspector & Live Preview */}
        <div className="space-y-4">
          {activeView === "files" && (
            <>
              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed transition-all text-center ${
                  files.length === 0 ? "p-10 sm:p-14" : "p-6"
                } ${
                  isDragging
                    ? "border-[var(--mcp)] bg-[var(--mcp-soft)]"
                    : "border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--accent)]"
                }`}
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Upload className="h-6 w-6" />
                </div>

                <h2 className="mt-3 text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                  {files.length === 0
                    ? "Arraste seu artefato aqui"
                    : "Adicionar ou substituir arquivos"}
                </h2>

                <p className="mt-1.5 text-xs sm:text-sm text-[var(--fg-muted)] max-w-md mx-auto">
                  Envie um arquivo <strong>.md</strong>, um <strong>.html</strong> avulso, múltiplos arquivos{" "}
                  <strong>HTML + CSS + JS</strong> ou arraste uma <strong>pasta inteira</strong>.
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                  >
                    <FileUp className="h-4 w-4" />
                    Selecionar arquivo(s)
                  </button>
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-xs sm:text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                  >
                    <FolderUp className="h-4 w-4 text-[var(--accent)]" />
                    Selecionar pasta (HTML/CSS/JS)
                  </button>
                </div>

                {files.length === 0 && (
                  <div className="mt-6 flex flex-wrap justify-center gap-2 text-[11px] text-[var(--fg-subtle)]">
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-mono">.html / .htm</span>
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-mono">.css + .js</span>
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-mono">.md / .markdown</span>
                    <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-mono">.svg / .png / .json</span>
                  </div>
                )}
              </div>

              {/* Uploaded Package Summary + File List */}
              {files.length > 0 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent)]">
                        {detectedType === "markdown" ? (
                          <FileText className="h-3.5 w-3.5" />
                        ) : (
                          <Code2 className="h-3.5 w-3.5" />
                        )}
                        {detectedType === "markdown" ? "Markdown" : "HTML / CSS / JS"}
                      </span>
                      <span className="text-xs font-mono text-[var(--fg-muted)]">
                        {files.length} {files.length === 1 ? "arquivo" : "arquivos"} · {formatBytes(totalBytes)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {entryCandidates.length > 1 && (
                        <select
                          aria-label="Arquivo principal de entrada"
                          value={entryFile}
                          onChange={(e) => setEntryFile(e.target.value)}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-xs text-[var(--fg)]"
                        >
                          {entryCandidates.map((f) => (
                            <option key={f.path} value={f.path}>
                              Entrada: {f.path}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveView("preview")}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5 text-[var(--accent)]" />
                        Pré-visualizar
                      </button>
                      <button
                        type="button"
                        onClick={clearFiles}
                        className="rounded-lg px-2 py-1 text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                      >
                        Limpar
                      </button>
                    </div>
                  </div>

                  {/* Detected Sections Preview */}
                  {previewSections.length > 0 && (
                    <div className="border-b border-[var(--border)] bg-[var(--bg)]/60 px-4 py-2.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--fg-muted)] mr-1">
                        <ListTree className="h-3.5 w-3.5 text-[var(--mcp)]" />
                        {previewSections.length} seções detectadas:
                      </span>
                      {previewSections.slice(0, 6).map((sec, idx) => (
                        <span
                          key={`${sec}-${idx}`}
                          className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--fg)]"
                        >
                          {sec}
                        </span>
                      ))}
                      {previewSections.length > 6 && (
                        <span className="text-[11px] text-[var(--fg-subtle)]">
                          +{previewSections.length - 6} mais
                        </span>
                      )}
                    </div>
                  )}

                  {/* File Rows */}
                  <ul className="max-h-72 overflow-y-auto divide-y divide-[var(--border)] text-xs font-mono">
                    {files.map((f) => {
                      const isEntry = f.path === entryFile;
                      return (
                        <li
                          key={f.path}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--bg-subtle)]/50"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileCode2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                            <span className="truncate text-[var(--fg)]">{f.path}</span>
                            {isEntry && (
                              <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[var(--accent)] shrink-0">
                                principal
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[11px] text-[var(--fg-subtle)]">
                              {formatBytes(f.sizeBytes)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFile(f.path)}
                              title="Remover arquivo"
                              className="text-[var(--fg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="border-t border-[var(--border)] bg-[var(--bg)]/40 px-4 py-2 flex items-center justify-between text-[11px] text-[var(--fg-subtle)]">
                    <span>Limite máximo: 25 MB por pacote (10 MB por arquivo)</span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 font-sans font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Adicionar mais arquivos
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Live Preview Panel */}
          {activeView === "preview" && files.length > 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs">
                <span className="font-mono text-[var(--fg-muted)]">
                  Pré-visualização · {entryFile} ({detectedType === "markdown" ? "Markdown" : "Sandbox HTML"})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveView("files")}
                  className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Voltar aos arquivos
                </button>
              </div>

              {detectedType === "markdown" ? (
                <div className="p-6 sm:p-8 max-h-[640px] overflow-y-auto">
                  <MarkdownRenderer
                    content={entryItem && entryItem.encoding !== "base64" ? entryItem.content : ""}
                    showToc={false}
                  />
                </div>
              ) : (
                <iframe
                  srcDoc={htmlPreviewDoc}
                  title="Prévia isolada do artefato"
                  sandbox="allow-scripts allow-forms allow-modals"
                  className="h-[580px] w-full border-0 bg-white"
                />
              )}
            </div>
          )}
        </div>

        {/* Right: SemVer, Curation, Project, Access & Labels */}
        <aside className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 h-fit">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
            Metadados, SemVer &amp; Curadoria
          </h2>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Título *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Preenchido automaticamente ao enviar o arquivo"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Descrição (card Open Graph do WhatsApp)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo objetivo exibido ao compartilhar"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {/* SemVer Selector */}
          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Versão SemVer *
            </label>
            <input
              type="text"
              required
              pattern="^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
            {existingArtifact && (
              <div className="mt-1.5 flex gap-1.5 text-[11px]">
                {(
                  [
                    { label: `Patch ${suggested.patch}`, val: suggested.patch },
                    { label: `Minor ${suggested.minor}`, val: suggested.minor },
                    { label: `Major ${suggested.major}`, val: suggested.major },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      setVersion(opt.val);
                      setChangelog(`Atualização v${opt.val}`);
                    }}
                    className={`rounded-md border px-2 py-0.5 font-mono cursor-pointer ${
                      version === opt.val
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Nota da versão (changelog)
            </label>
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="O que mudou nesta versão?"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {!isEditorOnly && (
            <>
              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Slug (opcional)
                </label>
                <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3">
                  <span className="font-mono text-xs text-[var(--fg-subtle)]">/a/</span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) =>
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                    placeholder="auto-gerado"
                    className="w-full bg-transparent py-2 pl-1 font-mono text-xs text-[var(--fg)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Projeto / Coleção
                </label>
                <select
                  value={projectSlug}
                  onChange={(e) => setProjectSlug(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="">Sem projeto</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Controle de acesso
                </label>
                <select
                  value={accessMode}
                  onChange={(e) => setAccessMode(e.target.value as ArtifactAccessMode)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="unlisted">Não-listado (quem tem o link)</option>
                  <option value="public">Público (galeria)</option>
                  <option value="restricted">Restrito por E-mail / Domínio (OTP)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Estado inicial (Curadoria)
                </label>
                <select
                  value={initialStatus}
                  onChange={(e) => setInitialStatus(e.target.value as VersionStatus)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="draft">Rascunho (revisar antes de aprovar)</option>
                  <option value="published">Publicado imediatamente</option>
                </select>
              </div>
            </>
          )}

          {isEditorOnly && (
            <p className="rounded-xl bg-[var(--draft-soft)] px-3 py-2 text-xs text-[var(--draft)]">
              Como <strong>Editor</strong>, a versão v{version} entra em <strong>Rascunho</strong> — você poderá revisá-la e aprovar a publicação em seguida.
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Labels (separadas por vírgula)
            </label>
            <input
              type="text"
              value={labels}
              onChange={(e) => setLabels(e.target.value)}
              placeholder="proposta, dashboard, analise"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2.5 text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || files.length === 0}
            className="w-full rounded-[10px] bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting
              ? "Enviando artefato..."
              : files.length === 0
                ? "Envie um arquivo para publicar"
                : `Publicar versão v${version}`}
          </button>
        </aside>
      </form>
    </main>
  );
}
