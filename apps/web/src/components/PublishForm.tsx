"use client";

import {
  suggestNextVersions,
  type ArtifactAccessMode,
  type ArtifactDetail,
  type ArtifactFileInput,
  type ProjectSummary,
  type PublishArtifactResult,
  type SessionUser,
  type VersionStatus,
} from "@minerva/shared";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  FolderUp,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { OtpGate } from "./OtpGate";

type Mode = "markdown" | "html" | "bundle";

const STARTER_MARKDOWN = `# Proposta Executiva — AuronForge

> Documento Markdown com **Links Diretos por Seção**, **Modo Apresentação** e diagramas **Mermaid**.

## Resumo Executivo

Transforme artefatos de IA em entregas prontas para reunião no desktop, tablet e celular.

## Arquitetura & Fluxo

\`\`\`mermaid
flowchart LR
  IA["Claude / Gemini / Antigravity / ChatGPT"] -->|MCP| Draft["Rascunho v1.0.0"]
  Draft -->|Curadoria| Pub["Publicado v1.0.0"]
  Pub --> Zap["WhatsApp / Reunião (#secao)"]
\`\`\`

## Próximos Passos

- [x] Revisar escopo na prévia de rascunho
- [ ] Aprovar versão para clientes e parceiros
`;

const STARTER_HTML = `<main class="page">
  <section id="resumo-executivo" data-minerva-section="Resumo Executivo" class="card">
    <span class="badge">AuronForge · Minerva</span>
    <h1>Simulador de Retorno &amp; Metas</h1>
    <p>Cada bloco usa <code>data-minerva-section</code> para habilitar Links Diretos no WhatsApp e navegação no Modo Apresentação.</p>
  </section>

  <section id="simulacao-interativa" data-minerva-section="Simulação Interativa" class="card">
    <h2>Ajuste de Parâmetros</h2>
    <label for="rate">Taxa de conversão estimada: <strong id="rateVal">18%</strong></label>
    <input id="rate" type="range" min="1" max="50" value="18" />
    <div class="metrics">
      <div><span>Visitantes / mês</span><strong id="visits">12.500</strong></div>
      <div><span>Conversões / mês</span><strong id="conversions">2.250</strong></div>
    </div>
  </section>

  <section id="proximos-passos" data-minerva-section="Próximos Passos" class="card">
    <h2>Decisão na Reunião</h2>
    <p>Compartilhe <code>#simulacao-interativa</code> diretamente no WhatsApp para ir direto ao simulador.</p>
  </section>
</main>`;

const STARTER_CSS = `* { box-sizing: border-box; }
body {
  margin: 0; font-family: "Inter", "Segoe UI", system-ui, sans-serif;
  background: #f5f6f8; color: #101419; padding: 24px 16px;
}
.page { max-width: 720px; margin: 0 auto; display: grid; gap: 20px; }
.card {
  background: #ffffff; border: 1px solid #d8dee6; border-radius: 14px;
  padding: 28px; box-shadow: 0 8px 24px rgba(16,20,25,0.06);
}
.badge {
  display: inline-block; font-size: 12px; font-weight: 600; color: #006b95;
  background: #eaf8ff; padding: 4px 12px; border-radius: 999px;
}
h1, h2 { font-family: "Inter", system-ui, sans-serif; font-weight: 700; letter-spacing: -0.03em; margin: 12px 0 8px; }
p { color: #4b586a; line-height: 1.6; }
input[type=range] { width: 100%; margin: 12px 0 20px; accent-color: #006b95; }
.metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
.metrics > div { background: #f5f6f8; border: 1px solid #d8dee6; border-radius: 10px; padding: 16px; }
.metrics span { display: block; font-size: 12px; color: #4b586a; margin-bottom: 6px; }
.metrics strong { font-size: 26px; color: #0b3a50; font-variant-numeric: tabular-nums; }`;

const STARTER_JS = `const slider = document.getElementById("rate");
const rateVal = document.getElementById("rateVal");
const conversions = document.getElementById("conversions");
function update() {
  const pct = Number(slider.value);
  rateVal.textContent = pct + "%";
  conversions.textContent = Math.round(12500 * (pct / 100)).toLocaleString("pt-BR");
}
slider.addEventListener("input", update);
update();`;

const BINARY_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico",
  ".woff", ".woff2", ".ttf", ".otf", ".mp3", ".wav", ".ogg", ".mp4", ".webm", ".wasm",
]);

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function PublishForm({
  user,
  projects,
  existingArtifact,
}: {
  user: SessionUser | null;
  projects: ProjectSummary[];
  existingArtifact: ArtifactDetail | null;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const suggested = useMemo(
    () => suggestNextVersions(existingArtifact?.latestVersion ?? null),
    [existingArtifact?.latestVersion]
  );

  const isEditorOnly = existingArtifact?.myRole === "editor";

  const [mode, setMode] = useState<Mode>(
    existingArtifact ? (existingArtifact.type === "markdown" ? "markdown" : "html") : "markdown"
  );
  const [title, setTitle] = useState(existingArtifact?.title || "");
  const [description, setDescription] = useState(existingArtifact?.description || "");
  const [slug, setSlug] = useState(existingArtifact?.slug || "");
  const [projectSlug, setProjectSlug] = useState(existingArtifact?.projectSlug || "");
  const [accessMode, setAccessMode] = useState<ArtifactAccessMode>(
    existingArtifact?.accessMode || "unlisted"
  );
  const [labels, setLabels] = useState(existingArtifact?.labels.join(", ") || "");
  const [version, setVersion] = useState(suggested.patch);
  const [initialStatus, setInitialStatus] = useState<VersionStatus>("draft");
  const [changelog, setChangelog] = useState(
    existingArtifact ? `Atualização v${suggested.patch}` : "Versão inicial"
  );

  const [mdContent, setMdContent] = useState("");
  const [htmlTab, setHtmlTab] = useState<"html" | "css" | "js">("html");
  const [htmlContent, setHtmlContent] = useState("");
  const [cssContent, setCssContent] = useState("");
  const [jsContent, setJsContent] = useState("");
  const [bundleFiles, setBundleFiles] = useState<ArtifactFileInput[]>([]);
  const [entryFile, setEntryFile] = useState("");

  const [showPreview, setShowPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublishArtifactResult | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const htmlPreviewSrcDoc = useMemo(() => {
    const cssTag = cssContent.trim() ? `<style>${cssContent}</style>` : "";
    const jsTag = jsContent.trim() ? `<script>${jsContent}<\/script>` : "";
    if (/<html[\s>]/i.test(htmlContent) || /<!doctype/i.test(htmlContent)) {
      return `${htmlContent}${cssTag}${jsTag}`;
    }
    return `<!DOCTYPE html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />${cssTag}</head><body>${htmlContent}${jsTag}</body></html>`;
  }, [htmlContent, cssContent, jsContent]);

  async function ingestFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const loaded: ArtifactFileInput[] = [];
    for (const file of Array.from(fileList)) {
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const cleanRel = rel.replace(/\\/g, "/");
      if (cleanRel.includes("node_modules/") || cleanRel.includes(".git/") || cleanRel.endsWith(".DS_Store")) {
        continue;
      }
      const ext = cleanRel.includes(".") ? `.${cleanRel.split(".").pop()?.toLowerCase()}` : "";
      if (BINARY_EXTS.has(ext)) {
        loaded.push({ path: cleanRel, content: await readFileAsBase64(file), encoding: "base64" });
      } else {
        loaded.push({ path: cleanRel, content: await file.text(), encoding: "utf-8" });
      }
    }

    const firstSegments = new Set(loaded.map((f) => (f.path.includes("/") ? f.path.split("/")[0] : "")));
    const normalized =
      firstSegments.size === 1 && ![...firstSegments][0].includes(".") && [...firstSegments][0] !== ""
        ? loaded.map((f) => ({ ...f, path: f.path.slice([...firstSegments][0].length + 1) }))
        : loaded;

    setBundleFiles((prev) => {
      const byPath = new Map(prev.map((f) => [f.path, f]));
      for (const f of normalized) byPath.set(f.path, f);
      const next = Array.from(byPath.values());
      if (!entryFile && next.length > 0) {
        const auto =
          next.find((f) => f.path.toLowerCase() === "index.html")?.path ||
          next.find((f) => f.path.toLowerCase().endsWith(".html"))?.path ||
          next.find((f) => f.path.toLowerCase() === "readme.md")?.path ||
          next.find((f) => f.path.toLowerCase().endsWith(".md"))?.path ||
          next[0].path;
        setEntryFile(auto);
      }
      return next;
    });

    if (!title && normalized.length > 0) {
      const baseName = normalized[0].path.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
      setTitle(baseName.charAt(0).toUpperCase() + baseName.slice(1));
    }
  }

  function loadTemplate() {
    if (mode === "markdown") {
      setMdContent(STARTER_MARKDOWN);
      if (!title) setTitle("Proposta Executiva — AuronForge");
    } else if (mode === "html") {
      setHtmlContent(STARTER_HTML);
      setCssContent(STARTER_CSS);
      setJsContent(STARTER_JS);
      if (!title) setTitle("Simulador de Retorno & Metas");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim() || undefined,
        slug: slug.trim() || undefined,
        projectSlug: projectSlug || undefined,
        accessMode,
        labels: labels
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        version: version.trim() || undefined,
        status: isEditorOnly ? "draft" : initialStatus,
        changelog: changelog.trim() || undefined,
        allowUpdate: true,
      };

      if (mode === "markdown") {
        payload.type = "markdown";
        payload.content = mdContent;
      } else if (mode === "html") {
        payload.type = "html";
        payload.content = htmlContent;
        if (cssContent.trim()) payload.css = cssContent;
        if (jsContent.trim()) payload.js = jsContent;
      } else {
        if (bundleFiles.length === 0) {
          setError("Adicione pelo menos um arquivo antes de publicar.");
          setSubmitting(false);
          return;
        }
        payload.files = bundleFiles;
        if (entryFile) payload.entryFile = entryFile;
      }

      const res = await fetch("/api/artifacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as PublishArtifactResult & { error?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível salvar a versão.");
        return;
      }
      setResult(data);
    } catch {
      setError("Erro de conexão ao salvar o artefato.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyResultUrl() {
    if (!result) return;
    const shareUrl = `${window.location.origin}/a/${result.artifact.slug}?v=${result.version.version}`;
    await navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-lg px-4 py-14 flex justify-center">
        <OtpGate
          title="Entrar para publicar"
          subtitle="Informe seu e-mail para receber um código OTP de 6 dígitos e publicar ou gerar novas versões SemVer."
          standalone={false}
          showAdminKeyOption
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 minerva-blueprint-subtle flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent)]">
            <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
            {existingArtifact
              ? `Nova Versão SemVer · atual v${existingArtifact.latestVersion}`
              : "Publicador Web · SemVer & Curadoria"}
          </p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-[-0.04em] text-[var(--fg)]">
            {existingArtifact ? `Iterar "${existingArtifact.title}"` : "Publicar novo artefato"}
          </h1>
        </div>

        {mode !== "bundle" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
              Carregar exemplo AuronForge
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                showPreview
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              {showPreview ? "Ocultar prévia" : "Pré-visualizar"}
            </button>
          </div>
        )}
      </div>

      {/* Success Banner */}
      {result && (
        <div className="mt-6 rounded-2xl border border-[var(--success)]/40 bg-[var(--success-soft)] p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--success)]">
                Versão v{result.version.version} salva como{" "}
                {result.version.status === "published" ? "PUBLICADO" : "RASCUNHO (pronto para curadoria)"}!
              </p>
              <p className="mt-1 font-mono text-xs text-[var(--fg)]">
                {result.version.sections.length} seções detectadas ·{" "}
                {typeof window !== "undefined"
                  ? `${window.location.origin}/a/${result.artifact.slug}?v=${result.version.version}`
                  : result.versionUrl}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={copyResultUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--fg)] cursor-pointer"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUrl ? "Copiado!" : "Copiar link"}
              </button>
              <Link
                href={`/a/${result.artifact.slug}?v=${encodeURIComponent(result.version.version)}`}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                {result.version.status === "draft" ? "Revisar & Aprovar" : "Abrir artefato"}
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left: Content Editors */}
        <div className="space-y-4">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            {[
              { id: "markdown" as const, label: "Markdown (.md)", icon: FileText },
              { id: "html" as const, label: "HTML / CSS / JS", icon: Code2 },
              { id: "bundle" as const, label: "Multi-arquivo / Pasta", icon: FolderUp },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer ${
                    mode === tab.id
                      ? "bg-[var(--surface)] text-[var(--fg)] shadow-xs"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {mode === "markdown" && (
            <div className={`grid gap-4 ${showPreview ? "lg:grid-cols-2" : "grid-cols-1"}`}>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-mono text-[var(--fg-muted)]">
                  index.md — Headings (# / ## / ###) geram links diretos automaticamente
                </div>
                <textarea
                  required
                  rows={20}
                  value={mdContent}
                  onChange={(e) => setMdContent(e.target.value)}
                  placeholder="# Título principal&#10;&#10;## Resumo Executivo&#10;..."
                  className="w-full resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-[var(--fg)] focus:outline-none"
                />
              </div>
              {showPreview && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 overflow-y-auto max-h-[540px]">
                  <MarkdownRenderer content={mdContent || "*Prévia vazia...*"} showToc={false} />
                </div>
              )}
            </div>
          )}

          {mode === "html" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="flex items-center gap-1 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-3 pt-2">
                  {(
                    [
                      { id: "html", label: "index.html" },
                      { id: "css", label: "styles.css" },
                      { id: "js", label: "script.js" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setHtmlTab(t.id)}
                      className={`rounded-t-lg px-3.5 py-2 font-mono text-xs cursor-pointer ${
                        htmlTab === t.id
                          ? "bg-[var(--surface)] text-[var(--accent)] font-semibold border-t border-x border-[var(--border)] -mb-px"
                          : "text-[var(--fg-muted)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                {htmlTab === "html" && (
                  <textarea
                    required
                    rows={18}
                    value={htmlContent}
                    onChange={(e) => setHtmlContent(e.target.value)}
                    placeholder='<section id="resumo" data-minerva-section="Resumo Executivo">...</section>'
                    className="w-full resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-[var(--fg)] focus:outline-none"
                  />
                )}
                {htmlTab === "css" && (
                  <textarea
                    rows={18}
                    value={cssContent}
                    onChange={(e) => setCssContent(e.target.value)}
                    placeholder="/* CSS opcional */"
                    className="w-full resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-[var(--fg)] focus:outline-none"
                  />
                )}
                {htmlTab === "js" && (
                  <textarea
                    rows={18}
                    value={jsContent}
                    onChange={(e) => setJsContent(e.target.value)}
                    placeholder="// JavaScript opcional"
                    className="w-full resize-y bg-transparent p-4 font-mono text-sm leading-relaxed text-[var(--fg)] focus:outline-none"
                  />
                )}
              </div>

              {showPreview && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                  <div className="border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs text-[var(--fg-muted)]">
                    Prévia isolada em sandbox
                  </div>
                  <iframe
                    srcDoc={htmlPreviewSrcDoc}
                    title="Prévia HTML"
                    sandbox="allow-scripts allow-forms allow-modals"
                    className="h-[420px] w-full border-0 bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {mode === "bundle" && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  ingestFiles(e.dataTransfer.files);
                }}
                className="rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center hover:border-[var(--accent)]"
              >
                <Upload className="mx-auto h-10 w-10 text-[var(--accent)]" />
                <p className="mt-3 text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                  Arraste arquivos ou selecione uma pasta
                </p>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">
                  Suporta projetos HTML/CSS/JS completos, JSON, imagens, fontes e Markdown.
                </p>
                <div className="mt-5 flex justify-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => ingestFiles(e.target.files)}
                  />
                  <input
                    ref={(el) => {
                      folderInputRef.current = el;
                      if (el) {
                        el.setAttribute("webkitdirectory", "");
                        el.setAttribute("directory", "");
                      }
                    }}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => ingestFiles(e.target.files)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-[10px] bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] cursor-pointer"
                  >
                    Selecionar arquivos
                  </button>
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-medium text-[var(--fg)] cursor-pointer"
                  >
                    Selecionar pasta
                  </button>
                </div>
              </div>

              {bundleFiles.length > 0 && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--fg)]">
                      {bundleFiles.length} arquivos carregados
                    </span>
                    <select
                      value={entryFile}
                      onChange={(e) => setEntryFile(e.target.value)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 font-mono text-xs text-[var(--fg)]"
                    >
                      {bundleFiles.map((f) => (
                        <option key={f.path} value={f.path}>
                          Entrada: {f.path}
                        </option>
                      ))}
                    </select>
                  </div>
                  <ul className="max-h-56 overflow-y-auto divide-y divide-[var(--border)] text-xs font-mono">
                    {bundleFiles.map((f) => (
                      <li key={f.path} className="flex items-center justify-between py-2">
                        <span className="inline-flex items-center gap-2 truncate text-[var(--fg)]">
                          <FileCode2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                          {f.path}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setBundleFiles((prev) => prev.filter((item) => item.path !== f.path))
                          }
                          className="text-[var(--fg-subtle)] hover:text-[var(--danger)] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: SemVer, Curation, Project, Access & Labels */}
        <aside className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 h-fit">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
            Metadados, SemVer &amp; Curadoria
          </h2>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">Título *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Proposta Comercial Acme"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Descrição (card Open Graph do WhatsApp)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo objetivo exibido ao compartilhar"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)]"
            />
          </div>

          {/* SemVer Selector */}
          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Versão SemVer *
            </label>
            <input
              type="text"
              required
              pattern="^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm text-[var(--fg)]"
            />
            {existingArtifact && (
              <div className="mt-1.5 flex gap-1.5 text-[11px]">
                {(
                  [
                    { label: `Patch ${suggested.patch}`, val: suggested.patch },
                    { label: `Minor ${suggested.minor}`, val: suggested.minor },
                    { label: `Major ${suggested.major}`, val: suggested.major },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      setVersion(opt.val);
                      setChangelog(`Atualização v${opt.val}`);
                    }}
                    className={`rounded-md border px-2 py-0.5 font-mono cursor-pointer ${
                      version === opt.val
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] text-[var(--fg-muted)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Nota da versão (changelog)
            </label>
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="O que mudou nesta versão?"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
            />
          </div>

          {!isEditorOnly && (
            <>
              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Slug (opcional)
                </label>
                <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3">
                  <span className="font-mono text-xs text-[var(--fg-subtle)]">/a/</span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) =>
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                    placeholder="auto-gerado"
                    className="w-full bg-transparent py-2 pl-1 font-mono text-xs text-[var(--fg)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Projeto / Coleção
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

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Controle de acesso
                </label>
                <select
                  value={accessMode}
                  onChange={(e) => setAccessMode(e.target.value as ArtifactAccessMode)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="unlisted">Não-listado (quem tem o link)</option>
                  <option value="public">Público (galeria)</option>
                  <option value="restricted">Restrito por E-mail / Domínio (OTP)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
                  Estado inicial (Curadoria)
                </label>
                <select
                  value={initialStatus}
                  onChange={(e) => setInitialStatus(e.target.value as VersionStatus)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="draft">Rascunho (revisar antes de aprovar)</option>
                  <option value="published">Publicado imediatamente</option>
                </select>
              </div>
            </>
          )}

          {isEditorOnly && (
            <p className="rounded-xl bg-[var(--draft-soft)] px-3 py-2 text-xs text-[var(--draft)]">
              Como <strong>Editor</strong>, a versão v{version} entra em <strong>Rascunho</strong> — você poderá revisá-la e aprovar a publicação em seguida.
            </p>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--fg-muted)] mb-1">
              Labels (separadas por vírgula)
            </label>
            <input
              type="text"
              value={labels}
              onChange={(e) => setLabels(e.target.value)}
              placeholder="proposta, dashboard, analise"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2.5 text-xs font-medium text-[var(--danger)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-[10px] bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Salvando..." : `Salvar versão v${version}`}
          </button>
        </aside>
      </form>
    </main>
  );
}
