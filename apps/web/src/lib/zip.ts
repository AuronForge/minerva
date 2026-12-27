/**
 * Zero-dependency ZIP unpacker using the browser's native DecompressionStream('deflate-raw').
 * Handles STORE (0) and DEFLATE (8) entries with zip-bomb protection.
 */

const MAX_ZIP_FILES = 200;
const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;
const IGNORED_PARTS = ["__MACOSX/", "node_modules/", ".git/", ".next/", "__pycache__/", ".venv/"];
const IGNORED_NAMES = new Set([".DS_Store", "Thumbs.db", ".env", ".env.local"]);

export interface UnpackedZipEntry {
  path: string;
  bytes: Uint8Array;
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Seu navegador não suporta descompactação ZIP nativa (DecompressionStream).");
  }
  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  writer.write(copy);
  writer.close();

  const chunks: Uint8Array[] = [];
  const reader = stream.readable.getReader();
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > MAX_UNCOMPRESSED_BYTES) {
        throw new Error("Arquivo dentro do ZIP excede o limite de 25 MB.");
      }
      chunks.push(value);
    }
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export async function unpackZipFile(file: File): Promise<UnpackedZipEntry[]> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder("utf-8");

  // Locate End of Central Directory (EOCD signature 0x06054b50)
  const minPos = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error(`Arquivo "${file.name}" não é um ZIP válido.`);
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  const entries: UnpackedZipEntry[] = [];
  let ptr = cdOffset;
  let totalUncompressed = 0;

  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > bytes.length || view.getUint32(ptr, true) !== 0x02014b50) {
      break;
    }

    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const uncompressedSize = view.getUint32(ptr + 24, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const rawName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const cleanPath = rawName.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!cleanPath || cleanPath.endsWith("/")) continue;
    if (cleanPath.includes("..")) continue;

    const fileName = cleanPath.split("/").pop() || cleanPath;
    if (
      IGNORED_NAMES.has(fileName) ||
      fileName.startsWith(".env.") ||
      IGNORED_PARTS.some((p) => cleanPath.includes(p))
    ) {
      continue;
    }

    if (entries.length >= MAX_ZIP_FILES) {
      throw new Error(`O ZIP excede o limite de ${MAX_ZIP_FILES} arquivos.`);
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("O conteúdo descompactado do ZIP excede o limite de 25 MB.");
    }

    // Read local header to locate exact payload start
    if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      continue;
    }
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + compressedSize);

    let extracted: Uint8Array;
    if (method === 0) {
      extracted = new Uint8Array(slice);
    } else if (method === 8) {
      extracted = await inflateRaw(slice);
    } else {
      throw new Error(`Método de compressão ZIP não suportado (${method}) no arquivo "${cleanPath}".`);
    }

    entries.push({ path: cleanPath, bytes: extracted });
  }

  return entries;
}
