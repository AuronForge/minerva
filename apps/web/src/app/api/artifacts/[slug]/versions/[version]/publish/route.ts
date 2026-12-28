import { NextResponse } from "next/server";
import { approveAndPublishVersion } from "@/lib/artifacts";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { getConfig } from "@/lib/config";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.MINERVA_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return host ? `${proto}://${host}` : getConfig().baseUrl;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string; version: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });

  try {
    const { slug, version } = await context.params;
    const result = await approveAndPublishVersion(slug, version, user, resolveBaseUrl(req));
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao publicar versão.";
    const status = msg.includes("Apenas") ? 403 : msg.includes("não encontrad") ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
