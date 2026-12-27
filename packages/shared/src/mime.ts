const MIME_BY_EXT: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".cjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".markdown": "text/markdown; charset=utf-8",
  ".mmd": "text/vnd.mermaid; charset=utf-8",
  ".mermaid": "text/vnd.mermaid; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".tsv": "text/tab-separated-values; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".wasm": "application/wasm",
  ".map": "application/json; charset=utf-8",
};

export const BINARY_EXTENSIONS = new Set([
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

export function getExtension(filePath: string): string {
  const clean = filePath.split("?")[0].split("#")[0];
  const lastDot = clean.lastIndexOf(".");
  if (lastDot === -1) return "";
  return clean.slice(lastDot).toLowerCase();
}

export function guessMimeType(filePath: string): string {
  const ext = getExtension(filePath);
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function isBinaryExtension(filePath: string): boolean {
  return BINARY_EXTENSIONS.has(getExtension(filePath));
}

/**
 * Sanitizes a relative file path inside an artifact bundle.
 * Rejects path traversal (".."), absolute paths, drive letters, and null bytes.
 */
export function sanitizeArtifactPath(rawPath: string): string {
  if (!rawPath || rawPath.includes("\0")) {
    throw new Error(`Invalid file path: ${rawPath}`);
  }
  const normalized = rawPath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/^\.\//, "");

  if (!normalized || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error(`Invalid relative file path: ${rawPath}`);
  }

  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0) {
    throw new Error(`Empty file path: ${rawPath}`);
  }

  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal is not allowed: ${rawPath}`);
    }
  }

  return segments.join("/");
}

/**
 * Normalizes a custom slug into URL-safe lowercase kebab-case.
 */
export function normalizeSlug(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
