import { NextResponse } from "next/server";
import { getArtifactFileBuffer, getArtifactRecord, resolveArtifactRole } from "@/lib/artifacts";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { verifyRawAccessToken } from "@/lib/auth";
import { injectHtmlSectionBridge } from "@/lib/sections";

/**
 * Serves raw artifact files with opaque-origin sandbox CSP and safe postMessage section bridge.
 *
 * URL patterns:
 * - /api/raw/<slug>/t/<signedToken>/<...filePath>  (iframe-safe even for restricted artifacts)
 * - /api/raw/<slug>/v/<semver>/<...filePath>       (direct version download/access)
 * - /api/raw/<slug>/<...filePath>                  (published or latest version)
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string; path?: string[] }> }
) {
  const { slug, path: segments = [] } = await context.params;
  const record = await getArtifactRecord(slug);
  if (!record) {
    return NextResponse.json({ error: "Artefato não encontrado." }, { status: 404 });
  }

  let versionStr = record.publishedVersion || record.latestVersion;
  let fileSegments = segments;
  let authorizedByToken = false;

  if (segments[0] === "t" && segments.length >= 2) {
    const token = segments[1];
    const verified = verifyRawAccessToken(token, slug);
    if (!verified) {
      return NextResponse.json({ error: "Token de acesso expirado ou inválido." }, { status: 403 });
    }
    versionStr = verified.version;
    fileSegments = segments.slice(2);
    authorizedByToken = true;
  } else if (segments[0] === "v" && segments.length >= 2) {
    versionStr = segments[1];
    fileSegments = segments.slice(2);
  }

  if (!authorizedByToken) {
    const user = await resolveSessionUserFromRequest(req);
    const role = await resolveArtifactRole(record, user);
    if (!role) {
      return NextResponse.json({ error: "Acesso restrito a e-mails autorizados." }, { status: 403 });
    }
    if (role === "viewer" && (!record.publishedVersion || record.publishedVersion !== versionStr)) {
      return NextResponse.json({ error: "Esta versão ainda está em rascunho." }, { status: 403 });
    }
  }

  const relativePath = fileSegments.join("/");
  const file = await getArtifactFileBuffer(slug, versionStr, relativePath);
  if (!file) {
    return NextResponse.json({ error: "Arquivo não encontrado neste artefato." }, { status: 404 });
  }

  let payload: Uint8Array = new Uint8Array(file.buffer);
  const url = new URL(req.url);
  const skipBridge = url.searchParams.get("raw") === "1";

  if (!skipBridge && file.mimeType.startsWith("text/html")) {
    const bridged = injectHtmlSectionBridge(file.buffer.toString("utf-8"));
    payload = new Uint8Array(Buffer.from(bridged, "utf-8"));
  }

  const headers = new Headers();
  headers.set("Content-Type", file.mimeType);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Cache-Control", authorizedByToken ? "private, max-age=300" : "public, max-age=60");

  if (file.mimeType.startsWith("text/html") || file.mimeType.startsWith("image/svg+xml")) {
    headers.set(
      "Content-Security-Policy",
      "sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads; frame-ancestors 'self'; object-src 'none'; base-uri 'self'"
    );
  }

  return new NextResponse(payload as BodyInit, {
    status: 200,
    headers,
  });
}
