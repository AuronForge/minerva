"use client";

import type {
  AccessRole,
  ArtifactComment,
  ArtifactSection,
  CommentStatus,
  SessionUser,
} from "@minerva/shared";
import {
  CheckCircle2,
  CircleDot,
  Hash,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface CommentsDrawerProps {
  slug: string;
  activeVersion: string;
  sections: ArtifactSection[];
  initialSectionId?: string | null;
  user: SessionUser | null;
  role: AccessRole;
  onSelectSection: (sectionId: string) => void;
  onOpenCountChange: (count: number) => void;
  onClose: () => void;
}

export function CommentsDrawer({
  slug,
  activeVersion,
  sections,
  initialSectionId = null,
  user,
  role,
  onSelectSection,
  onOpenCountChange,
  onClose,
}: CommentsDrawerProps) {
  const [comments, setComments] = useState<ArtifactComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | CommentStatus>("open");
  const [selectedSectionId, setSelectedSectionId] = useState<string>(initialSectionId || "");
  const [guestName, setGuestName] = useState("");
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSectionId) setSelectedSectionId(initialSectionId);
  }, [initialSectionId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/artifacts/${encodeURIComponent(slug)}/comments`);
        if (!res.ok) return;
        const data = (await res.json()) as { items: ArtifactComment[]; openCount: number };
        if (!cancelled) {
          setComments(data.items);
          onOpenCountChange(data.openCount);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, onOpenCountChange]);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return comments;
    return comments.filter((c) => c.status === statusFilter);
  }, [comments, statusFilter]);

  const openCount = useMemo(
    () => comments.filter((c) => c.status === "open").length,
    [comments]
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const secObj = sections.find((s) => s.id === selectedSectionId);
      const res = await fetch(`/api/artifacts/${encodeURIComponent(slug)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: activeVersion,
          sectionId: secObj?.id || null,
          sectionTitle: secObj?.title || null,
          authorName: !user ? guestName.trim() : undefined,
          body: body.trim(),
        }),
      });
      const data = (await res.json()) as ArtifactComment & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível publicar o comentário.");
        return;
      }
      const next = [data, ...comments];
      setComments(next);
      onOpenCountChange(next.filter((c) => c.status === "open").length);
      setBody("");
    } catch {
      setError("Erro de conexão ao enviar comentário.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleStatus(comment: ArtifactComment) {
    const nextStatus: CommentStatus = comment.status === "open" ? "resolved" : "open";
    const res = await fetch(
      `/api/artifacts/${encodeURIComponent(slug)}/comments/${encodeURIComponent(comment.id)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      }
    );
    if (!res.ok) return;
    const updated = (await res.json()) as ArtifactComment;
    const next = comments.map((c) => (c.id === updated.id ? updated : c));
    setComments(next);
    onOpenCountChange(next.filter((c) => c.status === "open").length);
  }

  async function handleDelete(comment: ArtifactComment) {
    const res = await fetch(
      `/api/artifacts/${encodeURIComponent(slug)}/comments/${encodeURIComponent(comment.id)}`,
      { method: "DELETE" }
    );
    if (!res.ok) return;
    const next = comments.filter((c) => c.id !== comment.id);
    setComments(next);
    onOpenCountChange(next.filter((c) => c.status === "open").length);
  }

  return (
    <div
      className="no-print fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--surface)] border-l border-[var(--border)] h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
          <div>
            <h2 className="text-sm font-bold tracking-[-0.02em] text-[var(--fg)] flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-[var(--accent)]" />
              Comentários &amp; Anotações
            </h2>
            <p className="text-[11px] text-[var(--fg-muted)]">
              {openCount} {openCount === 1 ? "ponto aberto" : "pontos abertos"} para discussão em reunião
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 border-b border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs">
          {(
            [
              { id: "open", label: `Abertos (${openCount})` },
              { id: "resolved", label: `Resolvidos (${comments.length - openCount})` },
              { id: "all", label: `Todos (${comments.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-lg px-2.5 py-1 font-medium cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <p className="text-center text-xs text-[var(--fg-muted)] py-8">Carregando comentários...</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--fg-muted)]">
              Nenhum comentário {statusFilter === "open" ? "aberto" : statusFilter === "resolved" ? "resolvido" : ""} ainda.
            </div>
          ) : (
            filtered.map((c) => {
              const isAuthor =
                user && c.authorEmail && c.authorEmail.toLowerCase() === user.email.toLowerCase();
              const canResolve = Boolean(user && (role === "owner" || role === "editor" || isAuthor));
              const canDelete = Boolean(user && (role === "owner" || isAuthor));

              return (
                <article
                  key={c.id}
                  className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                    c.status === "resolved"
                      ? "border-[var(--border)] bg-[var(--bg)]/60 opacity-80"
                      : "border-[var(--border)] bg-[var(--bg)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[var(--fg)]">{c.authorName}</span>
                      <span className="ml-1.5 font-mono text-[10px] text-[var(--fg-subtle)]">
                        v{c.version} · {c.createdAt.slice(0, 10).split("-").reverse().join("/")}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        c.status === "resolved"
                          ? "bg-[var(--success-soft)] text-[var(--success)]"
                          : "bg-[var(--draft-soft)] text-[var(--draft)]"
                      }`}
                    >
                      {c.status === "resolved" ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <CircleDot className="h-3 w-3" />
                      )}
                      {c.status === "resolved" ? "Resolvido" : "Aberto"}
                    </span>
                  </div>

                  {c.sectionId && (
                    <button
                      type="button"
                      onClick={() => onSelectSection(c.sectionId!)}
                      className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Hash className="h-3 w-3" />
                      {c.sectionTitle || c.sectionId}
                    </button>
                  )}

                  <p className="text-[var(--fg)] leading-relaxed whitespace-pre-wrap">{c.body}</p>

                  {(canResolve || canDelete) && (
                    <div className="flex items-center justify-end gap-2 pt-1 border-t border-[var(--border)]/70">
                      {canResolve && (
                        <button
                          type="button"
                          onClick={() => toggleStatus(c)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fg-muted)] hover:text-[var(--accent)] cursor-pointer"
                        >
                          {c.status === "open" ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 text-[var(--success)]" />
                              Resolver
                            </>
                          ) : (
                            <>
                              <RotateCcw className="h-3 w-3" />
                              Reabrir
                            </>
                          )}
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--fg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* New Comment Composer */}
        <form
          onSubmit={handleCreate}
          className="border-t border-[var(--border)] bg-[var(--bg-subtle)] p-4 space-y-2.5"
        >
          {!user && (
            <input
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Seu nome *"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          )}

          {sections.length > 0 && (
            <select
              aria-label="Vincular comentário a uma seção"
              value={selectedSectionId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--fg)]"
            >
              <option value="">Geral (artefato inteiro)</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  Seção: #{s.title}
                </option>
              ))}
            </select>
          )}

          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Registre uma dúvida, decisão ou sugestão para a reunião..."
            className="w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
          />

          {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

          <button
            type="submit"
            disabled={submitting || !body.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent)] py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            {submitting ? "Publicando..." : "Adicionar comentário"}
          </button>
        </form>
      </div>
    </div>
  );
}
