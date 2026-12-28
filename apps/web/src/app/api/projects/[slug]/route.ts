import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { getConfig } from "@/lib/config";
import { deleteProjectBySlug, getProjectDetailForUser, updateProjectBySlug } from "@/lib/projects";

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
  const res = await getProjectDetailForUser(slug, user, resolveBaseUrl(req));
  if (!res) {
    return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ ...res.detail, myRole: res.role });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const updated = await updateProjectBySlug(slug, body, user, resolveBaseUrl(req));
    if (!updated) return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Dados inválidos", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao atualizar projeto." },
      { status: 403 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  try {
    const { slug } = await context.params;
    const deleted = await deleteProjectBySlug(slug, user);
    if (!deleted) return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });
    return NextResponse.json({ deleted: true, slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao excluir projeto." },
      { status: 403 }
    );
  }
}
