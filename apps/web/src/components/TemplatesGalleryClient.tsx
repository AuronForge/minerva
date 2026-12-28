"use client";

import type { ArtifactTemplateCategory, ArtifactTemplateKit } from "@minerva/shared";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FileText,
  LayoutTemplate,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

const CATEGORY_LABELS: Record<"all" | ArtifactTemplateCategory, string> = {
  all: "Todos",
  comercial: "Comercial",
  executivo: "Executivo",
  analise: "Análise",
  engenharia: "Engenharia",
};

type KitModalTab = "prompt" | "context" | "example";

export function TemplatesGalleryClient({ kits }: { kits: ArtifactTemplateKit[] }) {
  const [category, setCategory] = useState<"all" | ArtifactTemplateCategory>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Kit Preview & Customizer Modal
  const [selectedKit, setSelectedKit] = useState<ArtifactTemplateKit | null>(null);
  const [modalTab, setModalTab] = useState<KitModalTab>("prompt");
  const [customClient, setCustomClient] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const [copiedModalKey, setCopiedModalKey] = useState<string | null>(null);

  const filtered =
    category === "all" ? kits : kits.filter((k) => k.template.category === category);

  const personalizedPrompt = useMemo(() => {
    if (!selectedKit) return "";
    let out = selectedKit.promptText;
    if (customClient.trim()) {
      out = out
        .replace("[NOME DO CLIENTE / EMPRESA]", customClient.trim())
        .replace("[NOME DO CLIENTE / ÁREA]", customClient.trim())
        .replace("[NOME DA ORGANIZAÇÃO / ÁREA]", customClient.trim())
        .replace("[SISTEMA / TIME / PRODUTO]", customClient.trim());
    }
    if (customTopic.trim()) {
      out = out
        .replace("[OBJETIVO DO PROJETO / SOLUÇÃO PROPOSTA]", customTopic.trim())
        .replace("[TEMA DO DASHBOARD · EX.: PERFORMANCE COMERCIAL Q1–Q3]", customTopic.trim())
        .replace("[TEMA DO DIAGNÓSTICO / PROBLEMA ANALISADO]", customTopic.trim())
        .replace("[DECISÃO ARQUITETURAL OU FEATURE TÉCNICA]", customTopic.trim());
    }
    return out;
  }, [selectedKit, customClient, customTopic]);

  async function copyQuickPrompt(kit: ArtifactTemplateKit) {
    await navigator.clipboard.writeText(kit.promptText).catch(() => {});
    setCopiedId(kit.template.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function copyModalText(key: string, text: string) {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedModalKey(key);
    setTimeout(() => setCopiedModalKey(null), 1800);
  }

  function openKitModal(kit: ArtifactTemplateKit, initialTab: KitModalTab = "prompt") {
    setSelectedKit(kit);
    setModalTab(initialTab);
    setCustomClient("");
    setCustomTopic("");
    setCopiedModalKey(null);
  }

  function buildDownloadUrl(templateId: string, kind: "example" | "context" | "prompt") {
    const params = new URLSearchParams({ kind });
    if (selectedKit && selectedKit.template.id === templateId) {
      if (customClient.trim()) params.set("clientName", customClient.trim());
      if (customTopic.trim()) params.set("topic", customTopic.trim());
    }
    return `/api/templates/${encodeURIComponent(templateId)}/download?${params.toString()}`;
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {/* Hero Banner */}
      <section className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 minerva-blueprint-subtle">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
              <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
              Kits de Autoria IA · AuronForge
            </p>
            <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-[-0.04em] text-[var(--fg)]">
              Templates, Contextos &amp; Prompts
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[var(--fg-muted)]">
              Cada template oferece o <strong className="text-[var(--fg)]">arquivo de exemplo</strong> para download, o{" "}
              <strong className="text-[var(--fg)]">contexto técnico (`.md`)</strong> para anexar na sua IA (Claude, ChatGPT, Gemini ou Antigravity) e o{" "}
              <strong className="text-[var(--fg)]">prompt pronto</strong> para gerar o artefato com seus dados reais.
            </p>
          </div>

          <Link
            href="/publish"
            className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            Já gerou o arquivo? Publicar agora
          </Link>
        </div>

        {/* 3-Step Flow Hint */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/80 px-3.5 py-2.5">
            <span className="font-mono font-bold text-[var(--accent)]">01 ·</span>{" "}
            <strong className="text-[var(--fg)]">Baixe o Exemplo</strong> para inspecionar o resultado final esperado.
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/80 px-3.5 py-2.5">
            <span className="font-mono font-bold text-[var(--accent)]">02 ·</span>{" "}
            <strong className="text-[var(--fg)]">Anexe o Contexto (.md)</strong> na sua IA para travar padrão visual e seções.
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/80 px-3.5 py-2.5">
            <span className="font-mono font-bold text-[var(--accent)]">03 ·</span>{" "}
            <strong className="text-[var(--fg)]">Copie o Prompt</strong>, insira seus dados reais e publique no Minerva.
          </div>
        </div>

        {/* Category Filters */}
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

      {/* Templates Grid */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((kit) => {
          const tpl = kit.template;
          const isPromptCopied = copiedId === tpl.id;
          const exampleExt = tpl.type === "html" ? ".html" : ".md";

          return (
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

              {/* 3 Kit Deliverables */}
              <div className="mt-5 space-y-2.5 border-t border-[var(--border)] pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <a
                    href={`/api/templates/${encodeURIComponent(tpl.id)}/download?kind=example`}
                    download={kit.exampleFilename}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold text-[var(--fg)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>Exemplo ({exampleExt})</span>
                  </a>

                  <a
                    href={`/api/templates/${encodeURIComponent(tpl.id)}/download?kind=context`}
                    download={kit.contextFilename}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs font-semibold text-[var(--fg)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <span>Contexto (.md)</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => copyQuickPrompt(kit)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                  >
                    {isPromptCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>Prompt Copiado</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>Copiar Prompt</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openKitModal(kit, "prompt")}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border-strong)] py-1.5 text-[11px] font-medium text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Visualizar Kit completo &amp; personalizar Prompt
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Kit Inspector & Prompt Customizer Modal */}
      {selectedKit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
          onClick={() => setSelectedKit(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] px-6 py-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent)]">
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Kit de Autoria IA · {selectedKit.template.type === "html" ? "HTML Interativo" : "Markdown"}
                </p>
                <h2 className="mt-0.5 text-lg font-bold tracking-[-0.03em] text-[var(--fg)]">
                  {selectedKit.template.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedKit(null)}
                className="rounded-lg p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="flex items-center gap-1 border-b border-[var(--border)] bg-[var(--bg)] px-6 py-2 overflow-x-auto">
              {(
                [
                  { id: "prompt", label: "1. Prompt de Geração", icon: Sparkles },
                  { id: "context", label: `2. Contexto IA (${selectedKit.contextFilename})`, icon: BookOpen },
                  { id: "example", label: `3. Exemplo (${selectedKit.exampleFilename})`, icon: FileCode2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = modalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setModalTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {modalTab === "prompt" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--fg-muted)] mb-1">
                        Cliente / Organização (opcional — preenche o prompt)
                      </label>
                      <input
                        type="text"
                        value={customClient}
                        onChange={(e) => setCustomClient(e.target.value)}
                        placeholder="Ex.: Acme Corp"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[var(--fg-muted)] mb-1">
                        Tema / Projeto (opcional — preenche o prompt)
                      </label>
                      <input
                        type="text"
                        value={customTopic}
                        onChange={(e) => setCustomTopic(e.target.value)}
                        placeholder="Ex.: Expansão Comercial Q3"
                        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--code-bg)] overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs">
                      <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                        {selectedKit.promptFilename}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={buildDownloadUrl(selectedKit.template.id, "prompt")}
                          download={selectedKit.promptFilename}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--fg)] hover:border-[var(--accent)]"
                        >
                          <Download className="h-3 w-3" />
                          Baixar .md
                        </a>
                        <button
                          type="button"
                          onClick={() => copyModalText("prompt", personalizedPrompt)}
                          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)] cursor-pointer"
                        >
                          {copiedModalKey === "prompt" ? (
                            <>
                              <Check className="h-3 w-3" /> Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copiar Prompt
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <pre className="p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap text-[var(--fg)]">
                      {personalizedPrompt}
                    </pre>
                  </div>
                </>
              )}

              {modalTab === "context" && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--code-bg)] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs">
                    <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                      Anexe este arquivo na sua IA · {selectedKit.contextFilename}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyModalText("context", selectedKit.contextMarkdown)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        {copiedModalKey === "context" ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--success)]" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copiar
                          </>
                        )}
                      </button>
                      <a
                        href={buildDownloadUrl(selectedKit.template.id, "context")}
                        download={selectedKit.contextFilename}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)]"
                      >
                        <Download className="h-3 w-3" />
                        Baixar Contexto (.md)
                      </a>
                    </div>
                  </div>
                  <pre className="p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap text-[var(--fg)]">
                    {selectedKit.contextMarkdown}
                  </pre>
                </div>
              )}

              {modalTab === "example" && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--code-bg)] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs">
                    <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                      Arquivo de exemplo · {selectedKit.exampleFilename}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyModalText("example", selectedKit.exampleContent)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
                      >
                        {copiedModalKey === "example" ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--success)]" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copiar
                          </>
                        )}
                      </button>
                      <a
                        href={buildDownloadUrl(selectedKit.template.id, "example")}
                        download={selectedKit.exampleFilename}
                        className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)]"
                      >
                        <Download className="h-3 w-3" />
                        Baixar Exemplo
                      </a>
                    </div>
                  </div>
                  <pre className="p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap text-[var(--fg)]">
                    {selectedKit.exampleContent}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
