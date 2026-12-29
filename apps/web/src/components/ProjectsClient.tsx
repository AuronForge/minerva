"use client";

import type { PermissionRole, ProjectDetail, ProjectSummary, SessionUser } from "@minerva/shared";
import {
  Check,
  Copy,
  ExternalLink,
  FolderKanban,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { OtpGate } from "./OtpGate";

export function ProjectsClient({
  initialProjects,
  user,
}: {
  initialProjects: ProjectSummary[];
  user: SessionUser | null;
}) {
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientLogoUrl, setClientLogoUrl] = useState("");
  const [brandColor, setBrandColor] = useState("#006B95");
  const [customDomain, setCustomDomain] = useState("");
  const [description, setDescription] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Manage Project Permissions Modal
  const [selected, setSelected] = useState<ProjectDetail | null>(null);
  const [permEmail, setPermEmail] = useState("");
  const [permRole, setPermRole] = useState<PermissionRole>("viewer");
  const [permError, setPermError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          clientName: clientName.trim() || undefined,
          clientLogoUrl: clientLogoUrl.trim() || undefined,
          brandColor: brandColor.trim() || undefined,
          customDomain: customDomain.trim().toLowerCase() || undefined,
          description: description.trim() || undefined,
        }),
      });
      const data = (await res.json()) as ProjectSummary & { error?: string };
      if (!res.ok) {
        setCreateError(data.error || "Erro ao criar projeto.");
        return;
      }
      setProjects((prev) => [data, ...prev]);
      setName("");
      setClientName("");
      setClientLogoUrl("");
      setBrandColor("#006B95");
      setCustomDomain("");
      setDescription("");
      setShowCreate(false);
    } catch {
      setCreateError("Erro de conexão.");
    } finally {
      setCreating(false);
    }
  }

  async function openPermissionsModal(slug: string) {
    setPermError(null);
    const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`);
    if (!res.ok) return;
    const detail = (await res.json()) as ProjectDetail;
    setSelected(detail);
  }

  async function grantPerm(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setPermError(null);
    const res = await fetch(`/api/projects/${encodeURIComponent(selected.slug)}/permissions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailOrDomain: permEmail.trim(), role: permRole }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setPermError(data.error || "Erro ao conceder permissão.");
      return;
    }
    setPermEmail("");
    await openPermissionsModal(selected.slug);
  }

  async function revokePerm(emailOrDomain: string) {
    if (!selected) return;
    await fetch(
      `/api/projects/${encodeURIComponent(selected.slug)}/permissions?emailOrDomain=${encodeURIComponent(emailOrDomain)}`,
      { method: "DELETE" }
    );
    await openPermissionsModal(selected.slug);
  }

  async function deleteProj(slug: string, projName: string) {
    if (!window.confirm(`Excluir o projeto "${projName}"? Os artefatos vinculados não serão excluídos.`)) {
      return;
    }
    const res = await fetch(`/api/projects/${encodeURIComponent(slug)}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.slug !== slug));
    }
  }

  async function copyUrl(slug: string) {
    const url = `${window.location.origin}/projects/${slug}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 1800);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 minerva-blueprint-subtle flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
            Coleções &amp; Portais
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-[-0.04em] text-[var(--fg)]">Projetos</h1>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Agrupe propostas, dashboards e documentações por cliente ou iniciativa — com herança de permissões por e-mail/domínio.
          </p>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4" />
            Novo Projeto
          </button>
        )}
      </div>

      {!user && (
        <div className="mt-8 flex justify-center">
          <OtpGate title="Entrar para gerenciar Projetos" standalone={false} showAdminKeyOption />
        </div>
      )}

      {showCreate && user && (
        <form
          onSubmit={handleCreate}
          className="mt-6 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-5 space-y-4"
        >
          <h2 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">Criar novo Projeto</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                Nome do projeto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Diagnóstico Comercial 2026"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                Cliente / Parceiro (opcional)
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex.: Acme Corp"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                Logo do cliente — Co-branding (URL opcional)
              </label>
              <input
                type="url"
                value={clientLogoUrl}
                onChange={(e) => setClientLogoUrl(e.target.value)}
                placeholder="https://cliente.com/logo.png"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                Cor de destaque (Co-branding)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={/^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : "#006B95"}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-12 rounded-lg border border-[var(--border)] bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  placeholder="#006B95"
                  className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--fg)]"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Subdomínio / Domínio customizado (opcional)
            </label>
            <input
              type="text"
              value={customDomain}
              onChange={(e) => setCustomDomain(e.target.value)}
              placeholder="Ex.: acme.minerva.auronforge.com ou portal.acme.com"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Descrição</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo das entregas agrupadas nesta coleção..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
            />
          </div>
          {createError && <p className="text-xs text-[var(--danger)]">{createError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs text-[var(--fg-muted)] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {creating ? "Criando..." : "Criar Projeto"}
            </button>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <section className="mt-10 rounded-2xl border border-dashed border-[var(--border-strong)] p-12 text-center">
          <FolderKanban className="mx-auto h-10 w-10 text-[var(--accent)]" />
          <h3 className="mt-3 text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">Nenhum projeto criado</h3>
          <p className="mt-1 text-sm text-[var(--fg-muted)]">
            Crie um projeto para reunir proposta + dashboard + documentação sob um único link e conjunto de permissões.
          </p>
        </section>
      ) : (
        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const isOwner = user && (user.isAdmin || user.email === p.ownerEmail);
            return (
              <article
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent)]">
                      <FolderKanban className="h-3 w-3" />
                      {p.clientName || "Coleção"}
                    </span>
                    <span className="font-mono text-[var(--fg-subtle)]">
                      {p.artifactCount} {p.artifactCount === 1 ? "artefato" : "artefatos"}
                    </span>
                  </div>
                  <Link href={`/projects/${p.slug}`} className="mt-3 block">
                    <h3 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)] hover:text-[var(--accent)]">
                      {p.name}
                    </h3>
                  </Link>
                  <p className="mt-1 font-mono text-[11px] text-[var(--fg-subtle)]">/projects/{p.slug}</p>
                  {p.subdomainUrl && (
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--accent)] truncate" title={p.subdomainUrl}>
                      {p.subdomainUrl}
                    </p>
                  )}
                  {p.description && (
                    <p className="mt-2 text-xs text-[var(--fg-muted)] line-clamp-2">{p.description}</p>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-1.5 border-t border-[var(--border)] pt-3.5">
                  <Link
                    href={`/projects/${p.slug}`}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors"
                  >
                    Abrir Portal
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => copyUrl(p.slug)}
                    title="Copiar link do portal"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  >
                    {copiedSlug === p.slug ? (
                      <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  {isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => openPermissionsModal(p.slug)}
                        title="Permissões herdadas por e-mail/domínio"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--accent)] cursor-pointer"
                      >
                        <Shield className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProj(p.slug, p.name)}
                        title="Excluir projeto"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Permissions Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">Permissões · {selected.name}</h2>
                <p className="text-xs text-[var(--fg-muted)]">
                  E-mails e domínios aqui são herdados por todos os artefatos deste projeto.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={grantPerm} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={permEmail}
                onChange={(e) => setPermEmail(e.target.value)}
                placeholder="joao@cliente.com ou @cliente.com"
                className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
              />
              <select
                value={permRole}
                onChange={(e) => setPermRole(e.target.value as PermissionRole)}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
              >
                <option value="viewer">Visualizador</option>
                <option value="editor">Editor</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-[10px] bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            </form>

            {permError && <p className="text-xs text-[var(--danger)]">{permError}</p>}

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {selected.permissions.length === 0 ? (
                <p className="text-xs text-[var(--fg-subtle)]">Nenhuma permissão configurada.</p>
              ) : (
                selected.permissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[var(--fg)]">{perm.emailOrDomain}</span>
                      <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                        {perm.role === "editor" ? "Editor" : "Visualizador"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokePerm(perm.emailOrDomain)}
                      className="text-xs text-[var(--danger)] hover:underline cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
