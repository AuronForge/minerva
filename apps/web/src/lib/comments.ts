import crypto from "node:crypto";
import {
  createCommentSchema,
  updateCommentSchema,
  type ArtifactComment,
  type CommentStatus,
  type CreateCommentInput,
  type SessionUser,
  type UpdateCommentInput,
} from "@minerva/shared";
import { getArtifactRecord, resolveArtifactRole } from "./artifacts";
import { getDb } from "./db";

export async function listCommentsForUser(
  slug: string,
  user: SessionUser | null,
  filter?: { version?: string; status?: CommentStatus; sectionId?: string }
): Promise<ArtifactComment[]> {
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) throw new Error("Artefato não encontrado.");

  const role = await resolveArtifactRole(artifact, user);
  if (!role) throw new Error("Sem permissão para visualizar comentários deste artefato.");

  return db.listComments(artifact.id, filter);
}

export async function createCommentForArtifact(
  slug: string,
  rawInput: CreateCommentInput,
  user: SessionUser | null
): Promise<ArtifactComment> {
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) throw new Error("Artefato não encontrado.");

  const role = await resolveArtifactRole(artifact, user);
  if (!role) throw new Error("Sem permissão para comentar neste artefato.");

  const input = createCommentSchema.parse(rawInput);
  const authorName =
    user?.name?.trim() ||
    input.authorName?.trim() ||
    (user?.email ? user.email.split("@")[0] : "");

  if (!authorName) {
    throw new Error("Informe seu nome para publicar o comentário.");
  }

  const authorEmail = user?.email || (input.authorEmail ? input.authorEmail.toLowerCase() : null);
  const version = input.version || artifact.publishedVersion || artifact.latestVersion;

  let sectionTitle = input.sectionTitle?.trim() || null;
  if (input.sectionId && !sectionTitle) {
    const ver = await db.getVersion(artifact.id, version);
    sectionTitle = ver?.sections.find((s) => s.id === input.sectionId)?.title || input.sectionId;
  }

  const comment: ArtifactComment = {
    id: crypto.randomUUID(),
    artifactId: artifact.id,
    version,
    sectionId: input.sectionId?.trim() || null,
    sectionTitle,
    authorEmail,
    authorName,
    body: input.body,
    status: "open",
    resolvedByEmail: null,
    resolvedAt: null,
    createdAt: new Date().toISOString(),
  };

  return db.createComment(comment);
}

export async function updateCommentStatusForUser(
  slug: string,
  commentId: string,
  rawInput: UpdateCommentInput,
  user: SessionUser | null
): Promise<ArtifactComment> {
  if (!user) throw new Error("Autenticação necessária para resolver/reabrir comentários.");
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) throw new Error("Artefato não encontrado.");

  const existing = await db.getCommentById(commentId);
  if (!existing || existing.artifactId !== artifact.id) {
    throw new Error("Comentário não encontrado.");
  }

  const role = await resolveArtifactRole(artifact, user);
  const isAuthor =
    existing.authorEmail && existing.authorEmail.toLowerCase() === user.email.toLowerCase();
  if (role !== "owner" && role !== "editor" && !isAuthor) {
    throw new Error("Apenas o autor, Editor ou Owner podem alterar o status deste comentário.");
  }

  const input = updateCommentSchema.parse(rawInput);
  const now = new Date().toISOString();
  const updated = await db.updateCommentStatus(
    commentId,
    input.status,
    input.status === "resolved" ? user.email : null,
    input.status === "resolved" ? now : null
  );
  if (!updated) throw new Error("Falha ao atualizar comentário.");
  return updated;
}

export async function deleteCommentForUser(
  slug: string,
  commentId: string,
  user: SessionUser | null
): Promise<boolean> {
  if (!user) throw new Error("Autenticação necessária.");
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) throw new Error("Artefato não encontrado.");

  const existing = await db.getCommentById(commentId);
  if (!existing || existing.artifactId !== artifact.id) return false;

  const role = await resolveArtifactRole(artifact, user);
  const isAuthor =
    existing.authorEmail && existing.authorEmail.toLowerCase() === user.email.toLowerCase();
  if (role !== "owner" && !isAuthor) {
    throw new Error("Apenas o autor ou o Owner podem excluir este comentário.");
  }
  return db.deleteComment(commentId);
}

/**
 * Strictly opt-in comment reader for MCP (US-21).
 * Blocks unless `allowMcpRead === true` on the artifact.
 */
export async function readArtifactCommentsForMcp(
  slug: string,
  actor: SessionUser,
  filter?: { version?: string; status?: CommentStatus }
): Promise<{
  slug: string;
  title: string;
  total: number;
  openCount: number;
  comments: ArtifactComment[];
}> {
  const db = await getDb();
  const artifact = await getArtifactRecord(slug);
  if (!artifact) throw new Error(`Artefato "${slug}" não encontrado.`);

  const role = await resolveArtifactRole(artifact, actor);
  if (!role) throw new Error(`Sem permissão para acessar "${slug}".`);

  if (!artifact.allowMcpRead) {
    throw new Error(
      `Leitura via MCP não está habilitada para "${slug}". Ative "Permitir leitura via MCP" nas configurações deste artefato para ler comentários.`
    );
  }

  const comments = await db.listComments(artifact.id, filter);
  return {
    slug: artifact.slug,
    title: artifact.title,
    total: comments.length,
    openCount: comments.filter((c) => c.status === "open").length,
    comments,
  };
}
