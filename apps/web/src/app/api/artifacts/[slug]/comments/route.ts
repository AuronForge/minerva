import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { CommentStatus } from "@minerva/shared";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import {
  createCommentForArtifact,
  listCommentsForUser,
  readArtifactCommentsForMcp,
} from "@/lib/comments";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  const url = new URL(req.url);
  const version = url.searchParams.get("version") || undefined;
  const status = (url.searchParams.get("status") as CommentStatus | null) || undefined;
  const sectionId = url.searchParams.get("sectionId") || undefined;
  const isMcp = url.searchParams.get("mcp") === "1";

  try {
    if (isMcp) {
      if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
      const data = await readArtifactCommentsForMcp(slug, user, { version, status });
      return NextResponse.json(data);
    }

    const comments = await listCommentsForUser(slug, user, { version, status, sectionId });
    return NextResponse.json({
      items: comments,
      total: comments.length,
      openCount: comments.filter((c) => c.status === "open").length,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao listar comentários.";
    const code = msg.includes("não está habilitada") || msg.includes("permissão")
      ? 403
      : msg.includes("não encontrado")
        ? 404
        : 400;
    return NextResponse.json({ error: msg }, { status: code });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  try {
    const body = await req.json();
    const comment = await createCommentForArtifact(slug, body, user);
    return NextResponse.json(comment, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Comentário inválido.", details: err.flatten() }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "Erro ao criar comentário.";
    const code = msg.includes("permissão") ? 403 : msg.includes("não encontrado") ? 404 : 400;
    return NextResponse.json({ error: msg }, { status: code });
  }
}
