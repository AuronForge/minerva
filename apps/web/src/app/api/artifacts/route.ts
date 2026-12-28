import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { listArtifactsForUser, publishArtifact } from "@/lib/artifacts";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { getConfig } from "@/lib/config";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.MINERVA_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return host ? `${proto}://${host}` : getConfig().baseUrl;
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const user = await resolveSessionUserFromRequest(req);
    const result = await listArtifactsForUser(
      {
        search: url.searchParams.get("search") || undefined,
        type: (url.searchParams.get("type") as "html" | "markdown" | "mermaid" | "data" | null) || undefined,
        accessMode:
          (url.searchParams.get("accessMode") as "public" | "unlisted" | "restricted" | null) ||
          undefined,
        status: (url.searchParams.get("status") as "draft" | "published" | null) || undefined,
        projectSlug: url.searchParams.get("projectSlug") || undefined,
        label: url.searchParams.get("label") || undefined,
        limit: url.searchParams.get("limit") ? Number(url.searchParams.get("limit")) : 50,
        offset: url.searchParams.get("offset") ? Number(url.searchParams.get("offset")) : 0,
      },
      user,
      { baseUrl: resolveBaseUrl(req) }
    );

    return NextResponse.json({ ...result, user });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Parâmetros inválidos", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao listar artefatos." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json(
      { error: "Autenticação necessária. Faça login via OTP por e-mail ou envie Authorization: Bearer <MINERVA_API_KEY>." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const forceDraft = new URL(req.url).searchParams.get("source") === "mcp";
    const result = await publishArtifact(body, user, {
      baseUrl: resolveBaseUrl(req),
      forceDraft,
    });
    return NextResponse.json(result, { status: result.isNewVersion ? 200 : 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Dados de publicação inválidos", details: err.flatten() }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Erro ao publicar artefato.";
    const status = message.includes("permissão") ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
