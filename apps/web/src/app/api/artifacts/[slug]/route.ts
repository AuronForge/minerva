import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  deleteArtifactBySlug,
  getArtifactDetailForUser,
  getArtifactRecord,
  updateArtifactMetadata,
} from "@/lib/artifacts";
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
    const exists = await getArtifactRecord(slug);
    if (exists) {
      return NextResponse.json(
        { error: "Acesso restrito. Faça login com um e-mail autorizado via código OTP.", restricted: true },
        { status: user ? 403 : 401 }
      );
    }
    return NextResponse.json({ error: "Artefato não encontrado." }, { status: 404 });
  }
  return NextResponse.json(res.detail);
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
    const updated = await updateArtifactMetadata(slug, body, user, resolveBaseUrl(req));
    if (!updated) return NextResponse.json({ error: "Artefato não encontrado." }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Dados inválidos", details: err.flatten() }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "Erro ao atualizar artefato.";
    return NextResponse.json({ error: msg }, { status: msg.includes("permissão") || msg.includes("dono") ? 403 : 400 });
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
    const deleted = await deleteArtifactBySlug(slug, user);
    if (!deleted) return NextResponse.json({ error: "Artefato não encontrado." }, { status: 404 });
    return NextResponse.json({ deleted: true, slug });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sem permissão para excluir." },
      { status: 403 }
    );
  }
}
