import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  guessMimeType,
  sanitizeArtifactPath,
  type StorageDriverKind,
  type StoredArtifactFile,
} from "@minerva/shared";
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

function buildS3ObjectKey(artifactId: string, version: string, safePath: string): string {
  const cfg = getConfig();
  const safeVersion = version.replace(/[^0-9a-zA-Z.-]/g, "_");
  const prefix = cfg.s3Prefix ? `${cfg.s3Prefix}/` : "";
  return `${prefix}${artifactId}/v${safeVersion}/${safePath}`;
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function encodeRfc3986(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodeS3Path(key: string): string {
  return key
    .split("/")
    .map((seg) => encodeRfc3986(seg))
    .join("/");
}

/**
 * Dependency-free AWS Signature V4 signed request for S3 / Cloudflare R2 / MinIO.
 */
async function signedS3Request(options: {
  method: "GET" | "PUT" | "DELETE";
  key?: string;
  query?: Record<string, string>;
  body?: Buffer;
  contentType?: string;
}): Promise<Response> {
  const cfg = getConfig();
  if (!cfg.s3Bucket || !cfg.s3AccessKeyId || !cfg.s3SecretAccessKey) {
    throw new Error("S3/R2 storage não configurado completamente.");
  }

  const endpointBase = (
    cfg.s3Endpoint || `https://s3.${cfg.s3Region}.amazonaws.com`
  ).replace(/\/+$/, "");
  const parsedEndpoint = new URL(endpointBase);
  const pathStyle = cfg.s3ForcePathStyle || Boolean(cfg.s3Endpoint);

  let host = parsedEndpoint.host;
  let canonicalUri = "/";
  if (pathStyle) {
    canonicalUri = options.key
      ? `/${encodeRfc3986(cfg.s3Bucket)}/${encodeS3Path(options.key)}`
      : `/${encodeRfc3986(cfg.s3Bucket)}`;
  } else {
    host = `${cfg.s3Bucket}.${parsedEndpoint.host}`;
    canonicalUri = options.key ? `/${encodeS3Path(options.key)}` : "/";
  }

  const queryEntries = Object.entries(options.query || {}).sort(([a], [b]) => a.localeCompare(b));
  const canonicalQuery = queryEntries
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join("&");

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(options.body ?? Buffer.alloc(0));

  const headerMap: Record<string, string> = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (options.contentType) {
    headerMap["content-type"] = options.contentType;
  }

  const sortedHeaderKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headerMap[k]}\n`).join("");
  const signedHeaders = sortedHeaderKeys.join(";");

  const canonicalRequest = [
    options.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${cfg.s3Region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmacSha256(`AWS4${cfg.s3SecretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, cfg.s3Region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.s3AccessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const url = `${parsedEndpoint.protocol}//${host}${canonicalUri}${canonicalQuery ? `?${canonicalQuery}` : ""}`;
  const reqHeaders: Record<string, string> = {
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    Authorization: authorization,
  };
  if (options.contentType) {
    reqHeaders["Content-Type"] = options.contentType;
  }

  return fetch(url, {
    method: options.method,
    headers: reqHeaders,
    body: options.body ? new Uint8Array(options.body) : undefined,
  });
}

export function getStorageInfo(): {
  driver: StorageDriverKind;
  s3Configured: boolean;
  bucket: string | null;
  endpoint: string | null;
} {
  const cfg = getConfig();
  return {
    driver: cfg.storageDriver,
    s3Configured: Boolean(cfg.s3Bucket && cfg.s3AccessKeyId && cfg.s3SecretAccessKey),
    bucket: cfg.s3Bucket,
    endpoint: cfg.s3Endpoint,
  };
}

export async function saveVersionFiles(
  artifactId: string,
  version: string,
  files: PreparedFile[]
): Promise<{ storedFiles: StoredArtifactFile[]; totalBytes: number }> {
  const cfg = getConfig();
  const storedFiles: StoredArtifactFile[] = [];
  let totalBytes = 0;

  if (cfg.storageDriver === "s3") {
    for (const file of files) {
      const safePath = sanitizeArtifactPath(file.path);
      const mimeType = file.mimeType || guessMimeType(safePath);
      const key = buildS3ObjectKey(artifactId, version, safePath);
      const res = await signedS3Request({
        method: "PUT",
        key,
        body: file.buffer,
        contentType: mimeType,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Falha ao gravar "${safePath}" no S3/R2 (${res.status}): ${errText.slice(0, 200)}`);
      }
      const sha256 = sha256Hex(file.buffer);
      const sizeBytes = file.buffer.byteLength;
      totalBytes += sizeBytes;
      storedFiles.push({ path: safePath, mimeType, sizeBytes, sha256 });
    }
    return { storedFiles, totalBytes };
  }

  const versionDir = getArtifactVersionDir(artifactId, version);
  await fs.mkdir(versionDir, { recursive: true });

  for (const file of files) {
    const safePath = sanitizeArtifactPath(file.path);
    const fullPath = path.resolve(versionDir, safePath);
    if (!fullPath.startsWith(versionDir + path.sep)) {
      throw new Error(`Path traversal rejected: ${file.path}`);
    }

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, file.buffer);

    const sha256 = sha256Hex(file.buffer);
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
  const cfg = getConfig();

  if (cfg.storageDriver === "s3") {
    try {
      const key = buildS3ObjectKey(artifactId, version, safePath);
      const res = await signedS3Request({ method: "GET", key });
      if (res.ok) {
        const arr = await res.arrayBuffer();
        return {
          buffer: Buffer.from(arr),
          mimeType: res.headers.get("content-type") || guessMimeType(safePath),
          safePath,
        };
      }
    } catch {
      // fallback to local FS below in case of mixed migration
    }
  }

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
  const cfg = getConfig();

  if (cfg.storageDriver === "s3") {
    try {
      const prefix = `${cfg.s3Prefix ? `${cfg.s3Prefix}/` : ""}${artifactId}/`;
      const listRes = await signedS3Request({
        method: "GET",
        query: { "list-type": "2", prefix },
      });
      if (listRes.ok) {
        const xml = await listRes.text();
        const keys = Array.from(xml.matchAll(/<Key>([^<]+)<\/Key>/g)).map((m) => m[1]);
        await Promise.all(
          keys.map((key) => signedS3Request({ method: "DELETE", key }).catch(() => null))
        );
      }
    } catch {
      // non-fatal cleanup error
    }
  }

  const root = path.resolve(getConfig().dataDir, "artifacts");
  const artifactDir = path.resolve(root, artifactId);
  if (!artifactDir.startsWith(root + path.sep)) {
    return;
  }
  await fs.rm(artifactDir, { recursive: true, force: true });
}
