import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { deleteCommentForUser, updateCommentStatusForUser } from "@/lib/comments";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ slug: string; id: string }> }
) {
  const { slug, id } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  try {
    const body = await req.json();
    const updated = await updateCommentStatusForUser(slug, id, body, user);
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Status inválido.", details: err.flatten() }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "Erro ao atualizar comentário.";
    const code = msg.includes("Autenticação")
      ? 401
      : msg.includes("Apenas")
        ? 403
        : msg.includes("não encontrado")
          ? 404
          : 400;
    return NextResponse.json({ error: msg }, { status: code });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ slug: string; id: string }> }
) {
  const { slug, id } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  try {
    const deleted = await deleteCommentForUser(slug, id, user);
    if (!deleted) return NextResponse.json({ error: "Comentário não encontrado." }, { status: 404 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao excluir comentário.";
    const code = msg.includes("Autenticação") ? 401 : 403;
    return NextResponse.json({ error: msg }, { status: code });
  }
}
