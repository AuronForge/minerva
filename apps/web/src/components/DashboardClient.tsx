"use client";

import type {
  ArtifactAccessMode,
  ArtifactDetail,
  PermissionRole,
  ProjectSummary,
  PublicArtifactSummary,
  SessionUser,
} from "@minerva/shared";
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Eye,
  FileText,
  FolderKanban,
  Globe,
  History,
  Link2,
  Lock,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { OtpGate } from "./OtpGate";

interface DashboardClientProps {
  initialItems: PublicArtifactSummary[];
  projects: ProjectSummary[];
  user: SessionUser | null;
}

export function DashboardClient({ initialItems, projects, user }: DashboardClientProps) {
  const router = useRouter();
  const [items, setItems] = useState<PublicArtifactSummary[]>(initialItems);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "html" | "markdown" | "mermaid" | "data">("all");
  const [accessFilter, setAccessFilter] = useState<"all" | ArtifactAccessMode>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [labelFilter, setLabelFilter] = useState<string>("all");
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Manage Artifact Modal (Metadata, Permissions, Curation, Opt-in MCP)
  const [editingDetail, setEditingDetail] = useState<ArtifactDetail | null>(null);
  const [modalTab, setModalTab] = useState<"general" | "permissions" | "versions">("general");
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editProjectSlug, setEditProjectSlug] = useState("");
  const [editAccessMode, setEditAccessMode] = useState<ArtifactAccessMode>("unlisted");
  const [editLabels, setEditLabels] = useState("");
  const [editAllowMcpRead, setEditAllowMcpRead] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Permissions form inside modal
  const [permEmail, setPermEmail] = useState("");
  const [permRole, setPermRole] = useState<PermissionRole>("viewer");
  const [permError, setPermError] = useState<string | null>(null);
  const [permSaving, setPermSaving] = useState(false);

  const allLabels = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      for (const l of it.labels) set.add(l);
    }
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (accessFilter !== "all" && item.accessMode !== accessFilter) return false;
      if (statusFilter === "published" && !item.publishedVersion) return false;
      if (statusFilter === "draft" && !item.hasDraftPending) return false;
      if (projectFilter !== "all" && item.projectSlug !== projectFilter) return false;
      if (labelFilter !== "all" && !item.labels.includes(labelFilter)) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.projectName || "").toLowerCase().includes(q) ||
        item.labels.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, search, typeFilter, accessFilter, statusFilter, projectFilter, labelFilter]);

  async function refreshItemDetail(slug: string) {
    const res = await fetch(`/api/artifacts/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    const detail = (await res.json()) as ArtifactDetail;
    setEditingDetail(detail);
    setItems((prev) =>
      prev.map((it) =>
        it.slug === detail.slug
          ? {
              ...it,
              title: detail.title,
              description: detail.description,
              projectId: detail.projectId,
              projectSlug: detail.projectSlug,
              projectName: detail.projectName,
              accessMode: detail.accessMode,
              labels: detail.labels,
              publishedVersion: detail.publishedVersion,
              latestVersion: detail.latestVersion,
              hasDraftPending: detail.hasDraftPending,
              allowMcpRead: detail.allowMcpRead,
            }
          : it
      )
    );
    return detail;
  }

  async function openManageModal(item: PublicArtifactSummary) {
    setEditError(null);
    setPermError(null);
    setModalTab("general");
    const detail = await refreshItemDetail(item.slug);
    if (!detail) return;
    setEditTitle(detail.title);
    setEditDesc(detail.description || "");
    setEditProjectSlug(detail.projectSlug || "");
    setEditAccessMode(detail.accessMode);
    setEditLabels(detail.labels.join(", "));
    setEditAllowMcpRead(detail.allowMcpRead);
  }

  async function saveGeneral(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDetail) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const payload: Record<string, unknown> = {
        title: editTitle.trim(),
        description: editDesc.trim() || null,
        labels: editLabels
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      };
      if (editingDetail.myRole === "owner") {
        payload.accessMode = editAccessMode;
        payload.projectSlug = editProjectSlug || null;
        payload.allowMcpRead = editAllowMcpRead;
      }
      const res = await fetch(`/api/artifacts/${encodeURIComponent(editingDetail.slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as PublicArtifactSummary & { error?: string };
      if (!res.ok) {
        setEditError(data.error || "Erro ao salvar alterações.");
        return;
      }
      await refreshItemDetail(editingDetail.slug);
      setEditingDetail(null);
    } catch {
      setEditError("Falha de conexão.");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleGrantPermission(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDetail) return;
    setPermSaving(true);
    setPermError(null);
    try {
      const res = await fetch(
        `/api/artifacts/${encodeURIComponent(editingDetail.slug)}/permissions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emailOrDomain: permEmail.trim(), role: permRole }),
        }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPermError(data.error || "Não foi possível conceder acesso.");
        return;
      }
      setPermEmail("");
      await refreshItemDetail(editingDetail.slug);
    } catch {
      setPermError("Falha de conexão.");
    } finally {
      setPermSaving(false);
    }
  }

  async function handleRevokePermission(emailOrDomain: string) {
    if (!editingDetail) return;
    await fetch(
      `/api/artifacts/${encodeURIComponent(editingDetail.slug)}/permissions?emailOrDomain=${encodeURIComponent(emailOrDomain)}`,
      { method: "DELETE" }
    );
    await refreshItemDetail(editingDetail.slug);
  }

  async function handlePublishVersion(version: string) {
    if (!editingDetail) return;
    const res = await fetch(
      `/api/artifacts/${encodeURIComponent(editingDetail.slug)}/versions/${encodeURIComponent(version)}/publish`,
      { method: "POST" }
    );
    if (res.ok) {
      await refreshItemDetail(editingDetail.slug);
      router.refresh();
    }
  }

  async function copyLink(item: PublicArtifactSummary) {
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}/artifacts/${item.id}` : item.url;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopiedSlug(item.slug);
    setTimeout(() => setCopiedSlug(null), 1800);
  }

  async function handleDelete(item: PublicArtifactSummary) {
    const ok = window.confirm(
      `Excluir "${item.title}" e todas as suas versões SemVer? Esta ação não pode ser desfeita.`
    );
    if (!ok) return;
    const res = await fetch(`/api/artifacts/${encodeURIComponent(item.slug)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((it) => it.slug !== item.slug));
    }
  }

  const stats = useMemo(() => {
    const publishedCount = items.filter((i) => Boolean(i.publishedVersion)).length;
    const draftPending = items.filter((i) => i.hasDraftPending).length;
    const totalViews = items.reduce((sum, i) => sum + i.viewCount, 0);
    return { total: items.length, publishedCount, draftPending, totalViews };
  }, [items]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Hero Header */}
      <section className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 minerva-blueprint-subtle flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
            Minerva by AuronForge · AI Hub
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-[-0.045em] text-[var(--fg)]">
            Entregas de IA prontas para decisão.
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-[var(--fg-muted)]">
            Dashboards interativos, análises, propostas comerciais e documentações com links diretos por seção, Modo Apresentação, curadoria SemVer e acesso por e-mail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/publish"
            className="inline-flex items-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Publicar artefato
          </Link>
          <Link
            href="/projects"
            className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors"
          >
            <FolderKanban className="h-4 w-4 text-[var(--accent)]" />
            Projetos ({projects.length})
          </Link>
          <Link
            href="/mcp"
            className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:border-[var(--mcp)] transition-colors"
          >
            <Cpu className="h-4 w-4 text-[var(--mcp)]" />
            MCP
          </Link>
        </div>
      </section>

      {/* Login Prompt (OTP 6 digits or Admin API Key) */}
      {!user && (
        <section className="mt-8 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-6 items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                Acesse seus artefatos e entregas compartilhadas
              </h2>
              <p className="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed">
                Entre com seu e-mail via <strong>código OTP de 6 dígitos</strong> (sem senha) para ver artefatos restritos, fazer curadoria de rascunhos vindos do MCP ou publicar novas versões SemVer. Sem login, apenas artefatos públicos aparecem abaixo.
              </p>
            </div>
            <OtpGate
              title="Entrar no Minerva"
              standalone={false}
              showAdminKeyOption
            />
          </div>
        </section>
      )}

      {/* KPIs */}
      <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Artefatos", value: stats.total },
          { label: "Publicados", value: stats.publishedCount },
          { label: "Rascunhos pendentes", value: stats.draftPending },
          { label: "Visualizações", value: stats.totalViews },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5"
          >
            <div className="text-xs text-[var(--fg-muted)]">{m.label}</div>
            <div className="mt-1 text-2xl font-bold tabular-nums tracking-[-0.03em] text-[var(--fg)]">{m.value}</div>
          </div>
        ))}
      </section>

      {/* Search & Multi-filters */}
      <section className="mt-8 space-y-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-subtle)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, slug, projeto ou label..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-10 pr-4 py-2 text-sm text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar por projeto"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
            >
              <option value="all">Todos projetos</option>
              {projects.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrar por tipo"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | "html" | "markdown" | "mermaid" | "data")}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] cursor-pointer"
            >
              <option value="all">Todos os formatos</option>
              <option value="html">HTML / Dashboards</option>
              <option value="markdown">Markdown / Slides</option>
              <option value="mermaid">Diagramas Mermaid</option>
              <option value="data">Dados (CSV / JSON)</option>
            </select>

            {user && (
              <>
                <select
                  aria-label="Filtrar por curadoria"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | "published" | "draft")}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] cursor-pointer"
                >
                  <option value="all">Todos status</option>
                  <option value="published">Publicados</option>
                  <option value="draft">Com Rascunho pendente</option>
                </select>

                <select
                  aria-label="Filtrar por acesso"
                  value={accessFilter}
                  onChange={(e) => setAccessFilter(e.target.value as "all" | ArtifactAccessMode)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg-muted)] cursor-pointer"
                >
                  <option value="all">Todos acessos</option>
                  <option value="public">Públicos</option>
                  <option value="unlisted">Não-listados</option>
                  <option value="restricted">Restritos por e-mail</option>
                </select>
              </>
            )}
          </div>
        </div>

        {/* Labels bar */}
        {allLabels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLabelFilter("all")}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                labelFilter === "all"
                  ? "bg-[var(--fg)] text-[var(--bg)]"
                  : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              Todas labels
            </button>
            {allLabels.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setLabelFilter(labelFilter === lbl ? "all" : lbl)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  labelFilter === lbl
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "bg-[var(--bg-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                #{lbl}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Artifacts Grid */}
      {filtered.length === 0 ? (
        <section className="mt-10 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 p-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--accent)]">
            <Upload className="h-6 w-6" />
          </div>
          <h3 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">Nenhum artefato encontrado</h3>
          <p className="mt-1.5 text-sm text-[var(--fg-muted)] max-w-md mx-auto">
            Publique dashboards, propostas ou análises pela interface web ou diretamente pela sua IA via MCP.
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            <Link
              href="/publish"
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" /> Publicar agora
            </Link>
            <Link
              href="/mcp"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-medium text-[var(--fg)]"
            >
              Conectar MCP
            </Link>
          </div>
        </section>
      ) : (
        <section className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const canEdit = item.myRole === "owner" || item.myRole === "editor";
            const isOwner = item.myRole === "owner";
            return (
              <article
                key={item.id}
                className="group flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 hover:border-[var(--border-strong)] transition-all"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.type === "html"
                            ? "bg-[var(--indigo-soft)] text-[var(--indigo)]"
                            : "bg-[var(--accent-soft)] text-[var(--accent)]"
                        }`}
                      >
                        {item.type === "html" ? (
                          <Code2 className="h-3 w-3" />
                        ) : (
                          <FileText className="h-3 w-3" />
                        )}
                        {item.type === "html"
                          ? "HTML"
                          : item.type === "mermaid"
                            ? "Mermaid"
                            : item.type === "data"
                              ? "Dados"
                              : "MD"}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] text-[var(--fg-muted)]">
                        {item.accessMode === "public" ? (
                          <Globe className="h-3 w-3 text-[var(--success)]" />
                        ) : item.accessMode === "restricted" ? (
                          <Lock className="h-3 w-3 text-[var(--accent)]" />
                        ) : (
                          <Link2 className="h-3 w-3" />
                        )}
                        {item.accessMode === "public"
                          ? "Público"
                          : item.accessMode === "restricted"
                            ? "E-mail"
                            : "Link"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px]">
                      {item.publishedVersion ? (
                        <span className="font-mono rounded-md bg-[var(--success-soft)] px-1.5 py-0.5 text-[var(--success)] font-semibold">
                          v{item.publishedVersion}
                        </span>
                      ) : (
                        <span className="font-mono rounded-md bg-[var(--draft-soft)] px-1.5 py-0.5 text-[var(--draft)] font-semibold">
                          Rascunho v{item.latestVersion}
                        </span>
                      )}
                      {item.publishedVersion && item.hasDraftPending && canEdit && (
                        <span
                          title={`Nova versão v${item.latestVersion} em rascunho aguardando curadoria`}
                          className="font-mono rounded-md bg-[var(--draft-soft)] px-1.5 py-0.5 text-[var(--draft)]"
                        >
                          +{item.latestVersion}
                        </span>
                      )}
                    </div>
                  </div>

                  {item.projectSlug && (
                    <Link
                      href={`/projects/${item.projectSlug}`}
                      className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                    >
                      <FolderKanban className="h-3 w-3" />
                      {item.projectName}
                    </Link>
                  )}

                  <Link href={`/artifacts/${item.id}`} className="mt-2 block">
                    <h3 className="text-xl font-bold leading-snug tracking-[-0.03em] text-[var(--fg)] group-hover:text-[var(--accent)] transition-colors line-clamp-2">
                      {item.title}
                    </h3>
                  </Link>

                  <p className="mt-1 font-mono text-[11px] text-[var(--fg-subtle)] truncate" title={`/artifacts/${item.id}`}>
                    /artifacts/{item.id}
                  </p>

                  {item.description && (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--fg-muted)] line-clamp-2">
                      {item.description}
                    </p>
                  )}

                  {item.labels.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.labels.slice(0, 4).map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--fg-muted)]"
                        >
                          #{lbl}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 border-t border-[var(--border)] pt-3.5">
                  <div className="mb-3 flex items-center justify-between text-[11px] text-[var(--fg-subtle)]">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3" />
                      {item.viewCount} {item.viewCount === 1 ? "acesso" : "acessos"}
                    </span>
                    <span className="uppercase tracking-wider text-[10px]">
                      {item.myRole === "owner" ? "Owner" : item.myRole === "editor" ? "Editor" : "Leitor"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/artifacts/${item.id}`}
                      className="flex-1 inline-flex items-center justify-center rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors"
                    >
                      Abrir
                    </Link>
                    <button
                      type="button"
                      onClick={() => copyLink(item)}
                      title="Copiar link"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
                    >
                      {copiedSlug === item.slug ? (
                        <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    {canEdit && (
                      <>
                        <Link
                          href={`/publish?slug=${encodeURIComponent(item.slug)}`}
                          title="Gerar nova versão SemVer"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)]"
                        >
                          <Upload className="h-3.5 w-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openManageModal(item)}
                          title="Gerenciar curadoria, permissões e versões"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        title="Excluir artefato"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Manage Artifact Modal (General + Email Permissions + SemVer Curation) */}
      {editingDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">{editingDetail.title}</h2>
                <p className="font-mono text-xs text-[var(--fg-muted)]">/artifacts/{editingDetail.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDetail(null)}
                className="rounded-lg p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="mt-4 flex gap-1 border-b border-[var(--border)]">
              {[
                { id: "general" as const, label: "Geral & MCP", icon: Pencil },
                ...(editingDetail.myRole === "owner"
                  ? [{ id: "permissions" as const, label: "Permissões por E-mail", icon: Shield }]
                  : []),
                { id: "versions" as const, label: `Curadoria & SemVer (${editingDetail.versions.length})`, icon: History },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setModalTab(t.id)}
                    className={`inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium cursor-pointer ${
                      modalTab === t.id
                        ? "border-[var(--accent)] text-[var(--accent)]"
                        : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: General & Opt-in MCP */}
            {modalTab === "general" && (
              <form onSubmit={saveGeneral} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Título</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                    Descrição (usada no card do WhatsApp)
                  </label>
                  <textarea
                    rows={2}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                  />
                </div>

                {editingDetail.myRole === "owner" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                        Modo de acesso
                      </label>
                      <select
                        value={editAccessMode}
                        onChange={(e) => setEditAccessMode(e.target.value as ArtifactAccessMode)}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                      >
                        <option value="unlisted">Não-listado (quem tem o link)</option>
                        <option value="public">Público (galeria)</option>
                        <option value="restricted">Restrito por E-mail / Domínio (OTP)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                        Projeto / Coleção
                      </label>
                      <select
                        value={editProjectSlug}
                        onChange={(e) => setEditProjectSlug(e.target.value)}
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                      >
                        <option value="">Sem projeto</option>
                        {projects.map((p) => (
                          <option key={p.id} value={p.slug}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                    Labels (separadas por vírgula)
                  </label>
                  <input
                    type="text"
                    value={editLabels}
                    onChange={(e) => setEditLabels(e.target.value)}
                    placeholder="proposta, dashboard, q4"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                  />
                </div>

                {editingDetail.myRole === "owner" && (
                  <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editAllowMcpRead}
                      onChange={(e) => setEditAllowMcpRead(e.target.checked)}
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-[var(--fg)]">
                        Permitir leitura de conteúdo via MCP (opt-in)
                      </div>
                      <p className="mt-0.5 text-[var(--fg-muted)]">
                        Quando ativado, Claude, Gemini, Antigravity e ChatGPT podem usar{" "}
                        <code className="font-mono">minerva_read_artifact_content</code> para ler este artefato e gerar novas versões.
                      </p>
                    </div>
                  </label>
                )}

                {editError && (
                  <p className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                    {editError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingDetail(null)}
                    className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--fg-muted)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
                  >
                    {editSaving ? "Salvando..." : "Salvar alterações"}
                  </button>
                </div>
              </form>
            )}

            {/* Tab 2: Email / Domain Permissions */}
            {modalTab === "permissions" && editingDetail.myRole === "owner" && (
              <div className="mt-5 space-y-5">
                <form onSubmit={handleGrantPermission} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    value={permEmail}
                    onChange={(e) => setPermEmail(e.target.value)}
                    placeholder="joao@empresa.com ou @cliente.com"
                    className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                  />
                  <select
                    value={permRole}
                    onChange={(e) => setPermRole(e.target.value as PermissionRole)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                  >
                    <option value="viewer">Visualizador</option>
                    <option value="editor">Editor (gera versões SemVer)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={permSaving}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Adicionar
                  </button>
                </form>

                {permError && (
                  <p className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">
                    {permError}
                  </p>
                )}

                <div className="space-y-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                    Permissões diretas neste artefato
                  </h4>
                  {(editingDetail.permissions || []).length === 0 ? (
                    <p className="text-xs text-[var(--fg-subtle)]">
                      Nenhum e-mail ou domínio adicionado diretamente.
                    </p>
                  ) : (
                    (editingDetail.permissions || []).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[var(--fg)]">{p.emailOrDomain}</span>
                          <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)]">
                            {p.role === "editor" ? "Editor" : "Visualizador"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRevokePermission(p.emailOrDomain)}
                          className="text-xs text-[var(--danger)] hover:underline cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {(editingDetail.inheritedPermissions || []).length > 0 && (
                  <div className="space-y-2 border-t border-[var(--border)] pt-4">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                      Herdadas do Projeto ({editingDetail.projectName})
                    </h4>
                    {(editingDetail.inheritedPermissions || []).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs"
                      >
                        <span className="font-mono text-[var(--fg-muted)]">{p.emailOrDomain}</span>
                        <span className="text-[11px] text-[var(--fg-muted)]">
                          {p.role === "editor" ? "Editor (herdado)" : "Visualizador (herdado)"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: SemVer History & Curation */}
            {modalTab === "versions" && (
              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[var(--fg-muted)]">
                    Versão publicada ativa:{" "}
                    <strong className="font-mono text-[var(--fg)]">
                      {editingDetail.publishedVersion ? `v${editingDetail.publishedVersion}` : "Nenhuma (em rascunho)"}
                    </strong>
                  </p>
                  <Link
                    href={`/publish?slug=${encodeURIComponent(editingDetail.slug)}`}
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    + Nova versão SemVer
                  </Link>
                </div>

                <div className="space-y-2">
                  {editingDetail.versions.map((ver) => {
                    const isPublishedActive = editingDetail.publishedVersion === ver.version;
                    const canApprove =
                      editingDetail.myRole === "owner" ||
                      (user && ver.createdByEmail.toLowerCase() === user.email.toLowerCase());
                    return (
                      <div
                        key={ver.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-[var(--fg)]">
                              v{ver.version}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                ver.status === "published"
                                  ? "bg-[var(--success-soft)] text-[var(--success)]"
                                  : "bg-[var(--draft-soft)] text-[var(--draft)]"
                              }`}
                            >
                              {ver.status === "published"
                                ? isPublishedActive
                                  ? "Publicado (Ativo)"
                                  : "Publicado"
                                : "Rascunho"}
                            </span>
                            <span className="text-[var(--fg-muted)]">{ver.changelog}</span>
                          </div>
                          <div className="mt-1 text-[11px] text-[var(--fg-subtle)]">
                            Por {ver.createdByEmail} · {ver.fileCount}{" "}
                            {ver.fileCount === 1 ? "arquivo" : "arquivos"} ·{" "}
                            {ver.sections.length} seções ·{" "}
                            {new Date(ver.createdAt).toLocaleString("pt-BR")}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canApprove && !isPublishedActive && (
                            <button
                              type="button"
                              onClick={() => handlePublishVersion(ver.version)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[var(--success)] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Publicar
                            </button>
                          )}
                          <Link
                            href={`/artifacts/${editingDetail.id}?v=${encodeURIComponent(ver.version)}`}
                            target="_blank"
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--fg)] hover:border-[var(--accent)]"
                          >
                            Abrir
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
