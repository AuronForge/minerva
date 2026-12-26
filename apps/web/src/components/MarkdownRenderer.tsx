"use client";

import type { ArtifactSection } from "@minerva/shared";
import { Check, Copy, Link2, ListTree } from "lucide-react";
import React, { useEffect, useId, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

function extractText(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

function MermaidDiagram({ chart }: { chart: string }) {
  const reactId = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
    async function renderChart() {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "neutral",
          fontFamily: "var(--font-sans), sans-serif",
        });
        const uniqueId = `minerva-mermaid-${reactId}-${Date.now()}`;
        const { svg: rendered } = await mermaid.render(uniqueId, chart.trim());
        if (!cancelled) {
          setSvg(rendered);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erro ao renderizar diagrama Mermaid");
          setSvg(null);
        }
      }
    }
    renderChart();
    return () => {
      cancelled = true;
    };
  }, [chart, theme, reactId]);

  if (error) {
    return (
      <div className="my-5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-4 text-xs">
        <p className="font-semibold text-[var(--danger)] mb-2">Diagrama Mermaid inválido: {error}</p>
        <pre className="overflow-x-auto font-mono text-[var(--fg-muted)]">{chart}</pre>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="my-5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-6 text-center text-xs text-[var(--fg-muted)]">
        Renderizando diagrama Mermaid...
      </div>
    );
  }

  return (
    <div
      className="my-6 flex justify-center overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const langMatch = /language-([\w-]+)/.exec(className || "");
  const lang = langMatch?.[1] || "";
  const rawText = extractText(children).replace(/\n$/, "");

  if (lang.toLowerCase() === "mermaid") {
    return <MermaidDiagram chart={rawText} />;
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--code-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs text-[var(--fg-muted)]">
        <span className="font-mono uppercase tracking-wider text-[11px]">{lang || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] hover:bg-[var(--surface)] hover:text-[var(--fg)] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
              <span>Copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copiar</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13.5px] leading-relaxed font-mono">
        <code className={className}>{children}</code>
      </pre>
    </div>
  );
}

function HeadingWithAnchor({
  level,
  id,
  children,
  onCopySection,
}: {
  level: 1 | 2 | 3;
  id?: string;
  children: React.ReactNode;
  onCopySection?: (sectionId: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleAnchorCopy(e: React.MouseEvent) {
    e.preventDefault();
    if (!id) return;
    if (onCopySection) {
      onCopySection(id);
    } else if (typeof window !== "undefined") {
      const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${id}`;
      await navigator.clipboard.writeText(url).catch(() => {});
      window.history.replaceState(null, "", `#${id}`);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  const Tag = `h${level}` as const;

  return (
    <Tag id={id} className="group flex items-baseline gap-2">
      <span className="flex-1">{children}</span>
      {id && (
        <button
          type="button"
          onClick={handleAnchorCopy}
          title="Copiar link direto desta seção (para WhatsApp)"
          aria-label="Copiar link direto desta seção"
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-transparent px-1.5 py-0.5 font-sans text-xs text-[var(--fg-subtle)] opacity-60 sm:opacity-0 group-hover:opacity-100 hover:border-[var(--border)] hover:bg-[var(--surface)] hover:text-[var(--accent)] transition-all cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[var(--success)]" />
              <span className="text-[11px] text-[var(--success)]">Copiado</span>
            </>
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </Tag>
  );
}

function extractFallbackHeadings(markdown: string): ArtifactSection[] {
  const headings: ArtifactSection[] = [];
  const lines = markdown.split(/\r?\n/);
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (m) {
      const level = m[1].length;
      const title = m[2].replace(/[`*_~]/g, "").trim();
      const id = title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/\s+/g, "-");
      headings.push({ level, title, id });
    }
  }
  return headings;
}

export function MarkdownRenderer({
  content,
  sections,
  activeSectionId,
  showToc = true,
  onSelectSection,
  onCopySection,
}: {
  content: string;
  sections?: ArtifactSection[];
  activeSectionId?: string | null;
  showToc?: boolean;
  onSelectSection?: (sectionId: string) => void;
  onCopySection?: (sectionId: string) => void;
}) {
  const headings = useMemo(
    () => (sections && sections.length > 0 ? sections : extractFallbackHeadings(content)),
    [content, sections]
  );
  const hasToc = showToc && headings.length >= 2;

  return (
    <div
      className={`mx-auto w-full ${
        hasToc ? "max-w-6xl lg:grid lg:grid-cols-[1fr_250px] lg:gap-10" : "max-w-3xl"
      }`}
    >
      <article className="minerva-prose min-w-0">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeSlug, [rehypeHighlight, { ignoreMissing: true }]]}
          components={{
            h1({ id, children }) {
              return (
                <HeadingWithAnchor level={1} id={id} onCopySection={onCopySection}>
                  {children}
                </HeadingWithAnchor>
              );
            },
            h2({ id, children }) {
              return (
                <HeadingWithAnchor level={2} id={id} onCopySection={onCopySection}>
                  {children}
                </HeadingWithAnchor>
              );
            },
            h3({ id, children }) {
              return (
                <HeadingWithAnchor level={3} id={id} onCopySection={onCopySection}>
                  {children}
                </HeadingWithAnchor>
              );
            },
            pre({ children }) {
              if (React.isValidElement<{ className?: string; children?: React.ReactNode }>(children)) {
                return (
                  <CodeBlock className={children.props.className}>
                    {children.props.children}
                  </CodeBlock>
                );
              }
              return <pre>{children}</pre>;
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </article>

      {hasToc && (
        <aside className="hidden lg:block">
          <div className="sticky top-20 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
              <ListTree className="h-3.5 w-3.5 text-[var(--accent)]" />
              Seções ({headings.length})
            </div>
            <nav className="space-y-1 text-xs">
              {headings.map((h, idx) => {
                const isActive = activeSectionId === h.id;
                return (
                  <div
                    key={`${h.id}-${idx}`}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2 py-1 transition-colors ${
                      isActive
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                        : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
                    } ${h.level === 2 ? "pl-3" : h.level === 3 ? "pl-5" : ""}`}
                  >
                    <a
                      href={`#${h.id}`}
                      onClick={(e) => {
                        if (onSelectSection) {
                          e.preventDefault();
                          onSelectSection(h.id);
                        }
                      }}
                      className="truncate flex-1"
                    >
                      {h.title}
                    </a>
                    <button
                      type="button"
                      onClick={() => onCopySection?.(h.id)}
                      title="Copiar link desta seção"
                      className="opacity-0 group-hover:opacity-100 text-[var(--fg-subtle)] hover:text-[var(--accent)] cursor-pointer"
                    >
                      <Link2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </nav>
          </div>
        </aside>
      )}
    </div>
  );
}
