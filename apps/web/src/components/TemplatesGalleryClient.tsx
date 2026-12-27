"use client";

import type {
  ArtifactAccessMode,
  ArtifactTemplateCategory,
  ArtifactTemplateSummary,
  ProjectSummary,
  PublishArtifactResult,
  SessionUser,
} from "@minerva/shared";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Code2,
  FileText,
  Globe,
  LayoutTemplate,
  Link2,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OtpGate } from "./OtpGate";

const CATEGORY_LABELS: Record<"all" | ArtifactTemplateCategory, string> = {
  all: "Todos",
  comercial: "Comercial",
  executivo: "Executivo",
  analise: "Análise",
  engenharia: "Engenharia",
};

export function TemplatesGalleryClient({
  templates,
  projects,
  user,
}: {
  templates: ArtifactTemplateSummary[];
  projects: ProjectSummary[];
  user: SessionUser | null;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<"all" | ArtifactTemplateCategory>("all");
  const [selected, setSelected] = useState<ArtifactTemplateSummary | null>(null);

  // Modal fields (5 standard metadata fields + clientName placeholder)
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectSlug, setProjectSlug] = useState("");
  const [accessMode, setAccessMode] = useState<ArtifactAccessMode>("unlisted");
  const [labelsInput, setLabelsInput] = useState("");
  const [clientName, setClientName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered =
    category === "all" ? templates : templates.filter((t) => t.category === category);

  function openTemplateModal(tpl: ArtifactTemplateSummary) {
    setSelected(tpl);
    setTitle(tpl.name);
    setDescription(tpl.description);
    setProjectSlug("");
    setAccessMode("unlisted");
    setLabelsInput(tpl.defaultLabels.join(", "));
    setClientName("");
    setError(null);
  }

  async function handleInstantiate(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    setError(null);

    try {
      const labels = labelsInput
        .split(",")
        .map((l) => l.trim().toLowerCase())
        .filter(Boolean);

      const res = await fetch(`/api/templates/${encodeURIComponent(selected.id)}/instantiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || undefined,
          projectSlug: projectSlug || undefined,
          accessMode,
          labels,
          clientName: clientName.trim() || undefined,
          status: "draft",
        }),
      });
      const data = (await res.json()) as PublishArtifactResult & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível criar artefato a partir do template.");
        return;
      }
      router.push(`/a/${data.artifact.slug}?v=${encodeURIComponent(data.version.version)}`);
    } catch {
      setError("Erro de conexão ao criar artefato.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 minerva-blueprint-subtle">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
          <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
          Galeria Oficial AuronForge
        </p>
        <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-[-0.04em] text-[var(--fg)]">
          Templates prontos para reunião
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--fg-muted)]">
          Comece em 1 clique com modelos já padronizados para links diretos de seção, Modo Apresentação,
          Exportação PDF e Quality Gate. Cada template cria um <strong className="text-[var(--fg)]">Rascunho v1.0.0</strong> pronto para curadoria.
        </p>

        <div className="mt-5 flex flex-wrap gap-1.5">
          {(Object.keys(CATEGORY_LABELS) as Array<"all" | ArtifactTemplateCategory>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                category === cat
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </section>

      {!user && (
        <div className="mt-8 flex justify-center">
          <OtpGate
            title="Entrar para usar Templates AuronForge"
            subtitle="Faça login com seu e-mail ou API Key para instanciar um template em Rascunho."
            standalone={false}
            showAdminKeyOption
          />
        </div>
      )}

      {/* Templates Grid */}
      <section className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((tpl) => (
          <article
            key={tpl.id}
            className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 hover:border-[var(--accent)]/60 transition-colors"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent)]">
                  {tpl.type === "html" ? (
                    <Code2 className="h-3.5 w-3.5" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                  {tpl.type === "html" ? "HTML Interativo" : "Markdown Editorial"}
                </span>
                <div className="flex items-center gap-2 text-[11px] text-[var(--fg-subtle)]">
                  <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--fg-muted)]">
                    {CATEGORY_LABELS[tpl.category]}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {tpl.estimatedReadMinutes} min
                  </span>
                </div>
              </div>

              <h2 className="mt-3.5 text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                {tpl.name}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-muted)]">
                {tpl.description}
              </p>

              <p className="mt-3 text-[11px] text-[var(--fg-subtle)]">
                <strong className="text-[var(--fg-muted)]">Público:</strong> {tpl.audience}
              </p>

              <ul className="mt-3 space-y-1.5 text-xs text-[var(--fg-muted)]">
                {tpl.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)] shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {tpl.sectionPreview.map((sec) => (
                  <span
                    key={sec}
                    className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[10px] font-mono text-[var(--fg-muted)]"
                  >
                    #{sec}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap gap-1">
                {tpl.defaultLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--fg-muted)]"
                  >
                    #{lbl}
                  </span>
                ))}
              </div>

              <button
                type="button"
                disabled={!user}
                onClick={() => openTemplateModal(tpl)}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Usar Template
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* Instantiate Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => setSelected(null)}
        >
          <form
            onSubmit={handleInstantiate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent)]">
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Template AuronForge
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-[-0.03em] text-[var(--fg)]">
                  {selected.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Descrição
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                    Cliente / Contexto (opcional)
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ex.: Acme Corp"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                    Projeto (opcional)
                  </label>
                  <select
                    value={projectSlug}
                    onChange={(e) => setProjectSlug(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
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

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1.5">
                  Controle de Acesso (opcional)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "unlisted", label: "Não-listado", icon: Link2 },
                      { id: "public", label: "Público", icon: Globe },
                      { id: "restricted", label: "Restrito", icon: Lock },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAccessMode(opt.id)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium cursor-pointer ${
                          accessMode === opt.id
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Labels (opcional, separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={labelsInput}
                  onChange={(e) => setLabelsInput(e.target.value)}
                  placeholder="proposta, comercial, q4"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                />
              </div>
            </div>

            {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

            <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-3">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs text-[var(--fg-muted)] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Criando Rascunho..." : "Criar Rascunho v1.0.0"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
