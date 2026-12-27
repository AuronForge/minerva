"use client";

import { Check, Code2, Copy, Download, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useState } from "react";

export function MermaidCanvasViewer({
  source,
  title = "diagram",
}: {
  source: string;
  title?: string;
}) {
  const reactId = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const readTheme = () =>
      document.documentElement.classList.contains("dark") ? "dark" : "light";
    setTheme(readTheme());
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<"light" | "dark">).detail;
      setTheme(detail || readTheme());
    };
    window.addEventListener("minerva-theme-change", handler);
    return () => window.removeEventListener("minerva-theme-change", handler);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "neutral",
          fontFamily: "Inter, system-ui, sans-serif",
        });
        const id = `minerva-mmd-${reactId}-${Date.now()}`;
        const { svg: rendered } = await mermaid.render(id, source.trim());
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erro ao renderizar diagrama Mermaid.");
          setSvg(null);
        }
      }
    }
    render();
    return () => {
      cancelled = true;
    };
  }, [source, theme, reactId]);

  async function copySource() {
    await navigator.clipboard.writeText(source).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function downloadSvg() {
    if (!svg) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9-]+/g, "-") || "diagrama"}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
            title="Diminuir zoom"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-12 text-center font-mono text-xs text-[var(--fg-muted)]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            title="Aumentar zoom"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] hover:border-[var(--accent)] cursor-pointer"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            title="Resetar zoom"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            100%
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 cursor-pointer ${
              showSource
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Código
          </button>
          <button
            type="button"
            onClick={copySource}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copiado" : "Copiar .mmd"}
          </button>
          <button
            type="button"
            disabled={!svg}
            onClick={downloadSvg}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Baixar SVG
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] minerva-blueprint-subtle overflow-auto min-h-[420px] p-6 sm:p-10 flex items-center justify-center">
        {error ? (
          <div className="max-w-lg rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-4 text-xs text-[var(--danger)]">
            <p className="font-semibold">Erro ao renderizar diagrama Mermaid:</p>
            <p className="mt-1 font-mono">{error}</p>
          </div>
        ) : !svg ? (
          <p className="text-xs text-[var(--fg-muted)]">Renderizando diagrama Mermaid...</p>
        ) : (
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
            className="transition-transform"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
      </div>

      {showSource && (
        <pre className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--code-bg)] p-4 font-mono text-xs text-[var(--fg)]">
          <code>{source}</code>
        </pre>
      )}
    </div>
  );
}
