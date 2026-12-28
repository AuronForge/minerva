import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getArtifactDetailForUser, publishArtifact } from "@/lib/artifacts";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { getConfig } from "@/lib/config";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.MINERVA_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return host ? `${proto}://${host}` : getConfig().baseUrl;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  const res = await getArtifactDetailForUser(slug, user, resolveBaseUrl(req));
  if (!res) {
    return NextResponse.json({ error: "Artefato não encontrado ou sem permissão." }, { status: 404 });
  }
  return NextResponse.json({ versions: res.detail.versions });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });

  try {
    const { slug } = await context.params;
    const existing = await getArtifactDetailForUser(slug, user);
    if (!existing) {
      return NextResponse.json({ error: "Artefato não encontrado ou sem permissão." }, { status: 404 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const result = await publishArtifact(
      {
        title: typeof body.title === "string" ? body.title : existing.detail.title,
        description:
          typeof body.description === "string"
            ? body.description
            : existing.detail.description ?? undefined,
        slug,
        type: (body.type as "html" | "markdown" | "mermaid" | "data" | undefined) ?? existing.detail.type,
        accessMode: existing.detail.accessMode,
        labels: Array.isArray(body.labels) ? (body.labels as string[]) : existing.detail.labels,
        version: typeof body.version === "string" ? body.version : undefined,
        bump: (body.bump as "patch" | "minor" | "major" | undefined) ?? "patch",
        status: "draft",
        changelog: typeof body.changelog === "string" ? body.changelog : undefined,
        entryFile: typeof body.entryFile === "string" ? body.entryFile : undefined,
        content: typeof body.content === "string" ? body.content : undefined,
        css: typeof body.css === "string" ? body.css : undefined,
        js: typeof body.js === "string" ? body.js : undefined,
        files: Array.isArray(body.files) ? (body.files as never) : undefined,
        allowUpdate: true,
      },
      user,
      { baseUrl: resolveBaseUrl(req), forceDraft: true }
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Dados inválidos", details: err.flatten() }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "Erro ao gerar nova versão.";
    return NextResponse.json({ error: msg }, { status: msg.includes("permissão") ? 403 : 400 });
  }
}
