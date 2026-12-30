"use client";

import type { AccessRole, ArtifactVersion, PublicArtifactSummary, SessionUser } from "@minerva/shared";
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderKanban,
  GitCompareArrows,
  Globe,
  Link2,
  ListTree,
  Lock,
  MessageSquare,
  MonitorPlay,
  Network,
  Plus,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnalyticsDrawer } from "./AnalyticsDrawer";
import { CommentsDrawer } from "./CommentsDrawer";
import { DataTableViewer } from "./DataTableViewer";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { MermaidCanvasViewer } from "./MermaidCanvasViewer";
import { MinervaLogo } from "./Navbar";
import { ThemeToggle } from "./ThemeToggle";
import { VersionDiffModal } from "./VersionDiffModal";

interface ArtifactViewerClientProps {
  artifact: PublicArtifactSummary;
  versions: ArtifactVersion[];
  activeVersion: ArtifactVersion;
  user: SessionUser | null;
  role: AccessRole;
  canPublish: boolean;
  iframeSrc?: string;
  markdownContent?: string;
  textContent?: string;
  rawDownloadUrl: string;
}

export function ArtifactViewerClient({
  artifact,
  versions,
  activeVersion,
  user,
  role,
  canPublish,
  iframeSrc,
  markdownContent,
  textContent,
  rawDownloadUrl,
}: ArtifactViewerClientProps) {
  const router = useRouter();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const sections = activeVersion.sections || [];
  const quality = activeVersion.quality ?? null;

  // Detect Markdown Slide Deck when separated by horizontal rule "---"
  const markdownSlides = useMemo(() => {
    if (artifact.type !== "markdown" || !markdownContent) return [];
    const parts = markdownContent
      .split(/\r?\n---\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length >= 2 ? parts : [];
  }, [artifact.type, markdownContent]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSectionId, setCopiedSectionId] = useState<string | null>(null);
  const [presentationMode, setPresentationMode] = useState(false);
  const [slideDeckActive, setSlideDeckActive] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentTargetSection, setCommentTargetSection] = useState<string | null>(null);
  const [openCommentsCount, setOpenCommentsCount] = useState<number>(0);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(sections[0]?.id ?? null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const lastTrackedSectionRef = useRef<{ id: string; startedAt: number } | null>(null);
  const fingerprintRef = useRef<string | null>(null);

  const sendTelemetry = useCallback(
    (payload: {
      eventType: "view" | "section_view" | "presentation_start" | "pdf_export";
      sectionId?: string | null;
      sectionTitle?: string | null;
      durationMs?: number;
    }) => {
      if (typeof window === "undefined") return;
      if (!fingerprintRef.current) {
        try {
          const existing = window.localStorage.getItem("minerva_reader_fp");
          if (existing) {
            fingerprintRef.current = existing;
          } else {
            const fp = `r_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
            window.localStorage.setItem("minerva_reader_fp", fp);
            fingerprintRef.current = fp;
          }
        } catch {
          fingerprintRef.current = "anon";
        }
      }
      const w = window.innerWidth;
      const deviceType = w < 640 ? "mobile" : w < 1024 ? "tablet" : "desktop";
      const body = JSON.stringify({
        ...payload,
        version: activeVersion.version,
        deviceType,
        fingerprint: fingerprintRef.current,
      });
      const url = `/api/artifacts/${encodeURIComponent(artifact.slug)}/analytics`;
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    },
    [artifact.slug, activeVersion.version]
  );

  // Record initial view once per artifact+version mount
  useEffect(() => {
    sendTelemetry({ eventType: "view" });
  }, [sendTelemetry]);

  // Record section engagement with dwell time
  useEffect(() => {
    if (!activeSectionId) return;
    const now = Date.now();
    const prev = lastTrackedSectionRef.current;
    if (prev && prev.id === activeSectionId) return;
    const dwellMs = prev ? Math.min(300_000, Math.max(0, now - prev.startedAt)) : 0;
    const secObj = sections.find((s) => s.id === activeSectionId);
    lastTrackedSectionRef.current = { id: activeSectionId, startedAt: now };
    sendTelemetry({
      eventType: "section_view",
      sectionId: activeSectionId,
      sectionTitle: secObj?.title ?? activeSectionId,
      durationMs: dwellMs,
    });
  }, [activeSectionId, sections, sendTelemetry]);

  useEffect(() => {
    fetch(`/api/artifacts/${encodeURIComponent(artifact.slug)}/comments?status=open`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { openCount?: number } | null) => {
        if (data && typeof data.openCount === "number") setOpenCommentsCount(data.openCount);
      })
      .catch(() => {});
  }, [artifact.slug]);

  function handleExportPdf() {
    sendTelemetry({ eventType: "pdf_export" });
    if (artifact.type === "html") {
      iframeRef.current?.contentWindow?.postMessage({ type: "minerva:print" }, "*");
    } else {
      window.print();
    }
  }

  const navigateToSection = useCallback(
    (sectionId: string) => {
      setActiveSectionId(sectionId);
      setSectionsOpen(false);
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${encodeURIComponent(sectionId)}`);
      }
      if (artifact.type === "html") {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "minerva:scrollTo", sectionId },
          "*"
        );
      } else {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    },
    [artifact.type]
  );

  const copySectionLink = useCallback(async (sectionId: string) => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}${window.location.pathname}${window.location.search}#${encodeURIComponent(sectionId)}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedSectionId(sectionId);
    setTimeout(() => setCopiedSectionId(null), 1800);
  }, []);

  // Listen for activeSection messages coming from sandboxed HTML iframe
  useEffect(() => {
    function onMessage(ev: MessageEvent) {
      if (ev.data && typeof ev.data === "object" && ev.data.type === "minerva:activeSection") {
        if (typeof ev.data.sectionId === "string") {
          setActiveSectionId(ev.data.sectionId);
        }
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // Honor initial #hash on load (Markdown)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const initialHash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!initialHash) return;
    setActiveSectionId(initialHash);
    if (artifact.type === "markdown") {
      setTimeout(() => {
        document.getElementById(initialHash)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    }
  }, [artifact.type]);

  // Keyboard shortcuts for Presentation Mode (F, Esc, Left/Right arrows)
  useEffect(() => {
    function onKeyDown(ev: KeyboardEvent) {
      const target = ev.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (ev.key === "Escape" && presentationMode) {
        setPresentationMode(false);
        return;
      }
      if ((ev.key === "f" || ev.key === "F") && !ev.ctrlKey && !ev.metaKey) {
        ev.preventDefault();
        setPresentationMode((v) => {
          const next = !v;
          if (next && markdownSlides.length >= 2) {
            setSlideDeckActive(true);
            setSlideIndex(0);
          }
          return next;
        });
        return;
      }
      if (presentationMode && slideDeckActive && markdownSlides.length >= 2) {
        if (ev.key === "ArrowRight" || ev.key === "PageDown" || ev.key === " ") {
          ev.preventDefault();
          setSlideIndex((i) => Math.min(markdownSlides.length - 1, i + 1));
          return;
        } else if (ev.key === "ArrowLeft" || ev.key === "PageUp") {
          ev.preventDefault();
          setSlideIndex((i) => Math.max(0, i - 1));
          return;
        }
      }
      if (presentationMode && sections.length > 0) {
        const idx = Math.max(0, sections.findIndex((s) => s.id === activeSectionId));
        if (ev.key === "ArrowRight" || ev.key === "PageDown") {
          ev.preventDefault();
          const next = sections[Math.min(sections.length - 1, idx + 1)];
          if (next) navigateToSection(next.id);
        } else if (ev.key === "ArrowLeft" || ev.key === "PageUp") {
          ev.preventDefault();
          const prev = sections[Math.max(0, idx - 1)];
          if (prev) navigateToSection(prev.id);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [presentationMode, slideDeckActive, markdownSlides.length, sections, activeSectionId, navigateToSection]);

  async function copyShareLink() {
    await navigator.clipboard.writeText(window.location.href).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  }

  async function handleApprovePublish() {
    setPublishing(true);
    setPublishError(null);
    try {
      const res = await fetch(
        `/api/artifacts/${encodeURIComponent(artifact.slug)}/versions/${encodeURIComponent(activeVersion.version)}/publish`,
        { method: "POST" }
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPublishError(data.error || "Não foi possível aprovar e publicar.");
        return;
      }
      router.refresh();
    } catch {
      setPublishError("Erro de conexão ao publicar.");
    } finally {
      setPublishing(false);
    }
  }

  const currentSectionIdx = Math.max(0, sections.findIndex((s) => s.id === activeSectionId));
  const currentSection = sections[currentSectionIdx];

  const accessBadge =
    artifact.accessMode === "public" ? (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--fg-muted)]">
        <Globe className="h-3 w-3 text-[var(--success)]" /> Público
      </span>
    ) : artifact.accessMode === "restricted" ? (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--restricted-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--restricted)]">
        <Lock className="h-3 w-3" /> Restrito
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--fg-muted)]">
        <Link2 className="h-3 w-3" /> Não-listado
      </span>
    );

  const isHtmlIframe = artifact.type === "html" && Boolean(iframeSrc);

  return (
    <div
      className={
        isHtmlIframe
          ? "h-screen overflow-hidden flex flex-col bg-[var(--bg)]"
          : "min-h-screen flex flex-col bg-[var(--bg)]"
      }
    >
      {/* Co-branding Accent Stripe (US-22) */}
      {!presentationMode && artifact.projectBrandColor && (
        <div className="no-print h-1 w-full shrink-0" style={{ backgroundColor: artifact.projectBrandColor }} />
      )}

      {/* Curation Draft Banner */}
      {!presentationMode && activeVersion.status === "draft" && (
        <div className="no-print shrink-0 border-b border-[var(--draft)]/35 bg-[var(--draft-soft)] px-4 py-2.5">
          <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--fg)]">
              <span className="rounded-md bg-[var(--draft)] px-2 py-0.5 font-mono font-semibold text-[#101419]">
                RASCUNHO · v{activeVersion.version}
              </span>
              <span>
                Criado por <strong>{activeVersion.createdByEmail}</strong>. Visualizadores continuam vendo{" "}
                {artifact.publishedVersion ? `v${artifact.publishedVersion}` : "nada até a aprovação"}.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {quality && (
                <button
                  type="button"
                  onClick={() => setQualityOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    quality.status === "error"
                      ? "border-[var(--danger)]/50 bg-[var(--danger-soft)] text-[var(--danger)]"
                      : quality.status === "warn"
                        ? "border-[var(--draft)]/50 bg-[var(--surface)] text-[var(--draft)]"
                        : "border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]"
                  }`}
                >
                  {quality.status === "error" ? (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  ) : quality.status === "warn" ? (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  Quality Gate: {quality.score}/100
                </button>
              )}

              {versions.length >= 2 && (role === "owner" || role === "editor") && (
                <button
                  type="button"
                  onClick={() => setDiffOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg)] hover:border-[var(--mcp)] cursor-pointer"
                >
                  <GitCompareArrows className="h-3.5 w-3.5 text-[var(--mcp)]" />
                  Comparar Diff
                </button>
              )}

              {canPublish && (
                <button
                  type="button"
                  onClick={handleApprovePublish}
                  disabled={publishing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--success)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {publishing ? "Publicando..." : `Aprovar e Publicar v${activeVersion.version}`}
                </button>
              )}
            </div>
          </div>
          {qualityOpen && quality && (
            <div className="mx-auto mt-3 max-w-7xl rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {quality.checks.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-lg border p-2.5 ${
                    c.severity === "error"
                      ? "border-[var(--danger)]/40 bg-[var(--danger-soft)]"
                      : c.severity === "warn"
                        ? "border-[var(--draft)]/40 bg-[var(--draft-soft)]"
                        : "border-[var(--border)] bg-[var(--bg)]"
                  }`}
                >
                  <div className="font-semibold text-[var(--fg)] flex items-center gap-1.5">
                    {c.severity === "error" ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[var(--danger)] shrink-0" />
                    ) : c.severity === "warn" ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-[var(--draft)] shrink-0" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                    )}
                    <span>{c.label}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--fg-muted)] leading-relaxed">{c.detail}</p>
                </div>
              ))}
            </div>
          )}
          {publishError && (
            <p className="mx-auto mt-1 max-w-7xl text-xs font-medium text-[var(--danger)]">{publishError}</p>
          )}
        </div>
      )}

      {/* Slim Viewer Header (hidden in Presentation Mode) */}
      {!presentationMode && (
        <header className="sticky top-0 z-30 shrink-0 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 w-full max-w-[1680px] items-center justify-between gap-3 px-3 sm:px-5">
            <div className="flex flex-1 items-center gap-2 min-w-0 overflow-hidden">
              <Link
                href="/"
                title="Voltar para Minerva by AuronForge"
                className="flex items-center gap-2 shrink-0 hover:opacity-80"
              >
                <MinervaLogo size={26} />
                <span className="hidden sm:inline font-sans text-base font-bold tracking-[-0.04em] text-[var(--fg)]">
                  Minerva
                </span>
              </Link>

              {(artifact.projectClientLogoUrl || artifact.projectClientName) && (
                <div
                  title={artifact.projectClientName || "Cliente"}
                  className="hidden 2xl:inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--fg)] shrink-0 max-w-[130px]"
                >
                  {artifact.projectClientLogoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={artifact.projectClientLogoUrl}
                      alt={artifact.projectClientName || "Cliente"}
                      className="h-4 w-4 rounded-xs object-contain shrink-0"
                    />
                  )}
                  <span className="truncate">{artifact.projectClientName}</span>
                </div>
              )}

              {artifact.projectSlug && (
                <>
                  <span className="hidden xl:inline text-[var(--border-strong)] shrink-0">/</span>
                  <Link
                    href={`/projects/${artifact.projectSlug}`}
                    title={artifact.projectName || artifact.projectSlug}
                    className="hidden xl:inline-flex items-center gap-1 text-xs text-[var(--fg-muted)] hover:text-[var(--accent)] min-w-0 max-w-[170px]"
                  >
                    <FolderKanban className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{artifact.projectName}</span>
                  </Link>
                </>
              )}

              <span className="text-[var(--border-strong)] shrink-0">/</span>

              <div className="flex flex-1 items-center gap-2 min-w-0 overflow-hidden">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-subtle)] text-[var(--accent)]">
                  {artifact.type === "html" ? (
                    <Code2 className="h-3.5 w-3.5" />
                  ) : artifact.type === "mermaid" ? (
                    <Network className="h-3.5 w-3.5" />
                  ) : artifact.type === "data" ? (
                    <Table2 className="h-3.5 w-3.5" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" />
                  )}
                </span>
                <h1
                  title={artifact.title}
                  className="min-w-0 truncate text-xs sm:text-sm font-semibold text-[var(--fg)]"
                >
                  {artifact.title}
                </h1>
                <div className="hidden 2xl:inline-flex shrink-0 whitespace-nowrap">{accessBadge}</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Sections Drawer Button (Priority #1) */}
              {sections.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSectionsOpen((v) => !v)}
                  title="Navegar e copiar links diretos das seções"
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    sectionsOpen
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] hover:border-[var(--accent)]"
                  }`}
                >
                  <ListTree className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="hidden lg:inline">Seções</span>
                  <span className="font-mono text-[11px] text-[var(--fg-muted)]">({sections.length})</span>
                </button>
              )}

              {/* Diff button in header when >= 2 versions */}
              {versions.length >= 2 && (role === "owner" || role === "editor") && (
                <button
                  type="button"
                  onClick={() => setDiffOpen(true)}
                  title="Comparar diferenças entre versões SemVer"
                  className="hidden sm:inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--fg)] hover:border-[var(--mcp)] cursor-pointer"
                >
                  <GitCompareArrows className="h-3.5 w-3.5 text-[var(--mcp)] shrink-0" />
                  <span className="hidden 2xl:inline">Diff</span>
                </button>
              )}

              {/* Analytics Button (Owner & Editor — US-26) */}
              {(role === "owner" || role === "editor") && (
                <button
                  type="button"
                  onClick={() => setAnalyticsOpen(true)}
                  title="Analytics de leitura e engajamento por seção"
                  className={`hidden sm:inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    analyticsOpen
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] hover:border-[var(--accent)]"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="hidden 2xl:inline">Analytics</span>
                </button>
              )}

              {/* Comments Drawer Button (Priority #3 — US-19) */}
              <button
                type="button"
                onClick={() => {
                  setCommentTargetSection(null);
                  setCommentsOpen(true);
                }}
                title="Comentários e anotações para reunião"
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  commentsOpen
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] hover:border-[var(--accent)]"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="hidden xl:inline">Comentários</span>
                {openCommentsCount > 0 && (
                  <span className="rounded-full bg-[var(--draft-soft)] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[var(--draft)]">
                    {openCommentsCount}
                  </span>
                )}
              </button>

              {/* Executive PDF Export Button (Priority #4 — US-20) */}
              <button
                type="button"
                onClick={handleExportPdf}
                title="Exportar para PDF / Imprimir limpo"
                className="hidden sm:inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-[var(--fg-muted)] shrink-0" />
                <span className="hidden 2xl:inline">PDF</span>
              </button>

              {/* Presentation Mode Button (Priority #2) */}
              <button
                type="button"
                onClick={() => {
                  sendTelemetry({ eventType: "presentation_start" });
                  setPresentationMode(true);
                  if (markdownSlides.length >= 2) {
                    setSlideDeckActive(true);
                    setSlideIndex(0);
                  }
                }}
                title="Modo Apresentação (atalho: F)"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer"
              >
                <MonitorPlay className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="hidden xl:inline">
                  {markdownSlides.length >= 2 ? `Slides (${markdownSlides.length})` : "Apresentar"}
                </span>
              </button>

              {/* SemVer Version Switcher */}
              {versions.length > 0 && (
                <select
                  aria-label="Selecionar versão SemVer"
                  value={activeVersion.version}
                  onChange={(e) => router.push(`/artifacts/${artifact.id}?v=${encodeURIComponent(e.target.value)}`)}
                  className="h-8 shrink-0 max-w-[145px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-mono text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.version}>
                      v{v.version}
                      {v.status === "draft"
                        ? " (Rascunho)"
                        : v.version === artifact.publishedVersion
                          ? " (Publicado)"
                          : ""}
                    </option>
                  ))}
                </select>
              )}

              {/* New SemVer version button for Owner & Editor */}
              {(role === "owner" || role === "editor") && (
                <Link
                  href={`/publish?slug=${encodeURIComponent(artifact.slug)}`}
                  title="Gerar nova versão SemVer"
                  className="hidden sm:inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="hidden 2xl:inline">Nova versão</span>
                </Link>
              )}

              <button
                type="button"
                onClick={copyShareLink}
                title="Copiar link"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{copiedLink ? "Copiado" : "Link"}</span>
              </button>

              <a
                href={rawDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={artifact.type === "html" ? "Abrir arquivo isolado" : "Ver Markdown bruto"}
                className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                {artifact.type === "html" ? (
                  <ExternalLink className="h-3.5 w-3.5" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
              </a>

              <ThemeToggle compact />
            </div>
          </div>
        </header>
      )}

      {/* Slide-over Sections Drawer (Desktop & Mobile — Priority #1) */}
      {sectionsOpen && !presentationMode && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1px]" onClick={() => setSectionsOpen(false)}>
          <div
            className="w-full max-w-sm bg-[var(--surface)] border-l border-[var(--border)] h-full flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--fg)]">Seções do artefato</h2>
                <p className="text-[11px] text-[var(--fg-muted)]">
                  Clique para navegar ou copie o link direto para enviar no WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSectionsOpen(false)}
                className="rounded-lg p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {sections.map((s) => {
                const isAct = activeSectionId === s.id;
                const isCopied = copiedSectionId === s.id;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                      isAct
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                        : "hover:bg-[var(--bg-subtle)] text-[var(--fg)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => navigateToSection(s.id)}
                      className="flex-1 text-left truncate cursor-pointer"
                      style={{ paddingLeft: `${Math.max(0, s.level - 1) * 10}px` }}
                    >
                      {s.title}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSectionsOpen(false);
                        setCommentTargetSection(s.id);
                        setCommentsOpen(true);
                      }}
                      title={`Comentar na seção "${s.title}"`}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                    >
                      <MessageSquare className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copySectionLink(s.id)}
                      title={`Copiar /artifacts/${artifact.id}#${s.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-normal text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3 w-3 text-[var(--success)]" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3 w-3" />
                          <span>#link</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Presentation Mode Floating Controls (Priority #2 + Slides Deck) */}
      {presentationMode && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/95 px-3 py-1.5 shadow-xl backdrop-blur-md max-w-[95vw]">
          {slideDeckActive && markdownSlides.length >= 2 ? (
            <>
              <button
                type="button"
                disabled={slideIndex <= 0}
                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                title="Slide anterior (←)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--fg)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="px-2.5 text-xs font-mono font-semibold text-[var(--fg)]">
                Slide {slideIndex + 1} / {markdownSlides.length}
              </div>
              <button
                type="button"
                disabled={slideIndex >= markdownSlides.length - 1}
                onClick={() => setSlideIndex((i) => Math.min(markdownSlides.length - 1, i + 1))}
                title="Próximo slide (→)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--fg)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideDeckActive(false)}
                className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                Rolagem
              </button>
            </>
          ) : sections.length > 0 ? (
            <>
              <button
                type="button"
                disabled={currentSectionIdx <= 0}
                onClick={() => {
                  const prev = sections[currentSectionIdx - 1];
                  if (prev) navigateToSection(prev.id);
                }}
                title="Seção anterior (←)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--fg)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="px-2 text-xs text-center min-w-0 max-w-[200px] sm:max-w-[300px]">
                <div className="truncate font-medium text-[var(--fg)]">
                  {currentSection?.title || artifact.title}
                </div>
                <div className="text-[10px] font-mono text-[var(--fg-subtle)]">
                  {currentSectionIdx + 1} / {sections.length}
                </div>
              </div>

              <button
                type="button"
                disabled={currentSectionIdx >= sections.length - 1}
                onClick={() => {
                  const next = sections[currentSectionIdx + 1];
                  if (next) navigateToSection(next.id);
                }}
                title="Próxima seção (→)"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--fg)] hover:bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              {markdownSlides.length >= 2 && (
                <button
                  type="button"
                  onClick={() => setSlideDeckActive(true)}
                  className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[11px] text-[var(--accent)] cursor-pointer"
                >
                  Deck
                </button>
              )}

              <div className="h-4 w-px bg-[var(--border)] mx-0.5" />

              {currentSection && (
                <button
                  type="button"
                  onClick={() => copySectionLink(currentSection.id)}
                  title="Copiar link desta seção"
                  className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--accent)] cursor-pointer"
                >
                  {copiedSectionId === currentSection.id ? (
                    <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setPresentationMode(false);
              setSlideDeckActive(false);
            }}
            title="Sair do Modo Apresentação (Esc)"
            className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Sair</span>
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {isHtmlIframe && iframeSrc ? (
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <iframe
            ref={iframeRef}
            src={iframeSrc}
            title={artifact.title}
            sandbox="allow-scripts allow-forms allow-popups allow-modals allow-downloads"
            onLoad={() => {
              const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
              if (hash) {
                setTimeout(() => {
                  iframeRef.current?.contentWindow?.postMessage(
                    { type: "minerva:scrollTo", sectionId: hash },
                    "*"
                  );
                }, 120);
              }
            }}
            className="w-full h-full flex-1 border-0 bg-white"
          />
        </div>
      ) : (
        <>
          <main
            className={`flex-1 w-full px-4 sm:px-8 ${
              presentationMode ? "py-12 sm:py-16 pb-24" : "py-8 sm:py-12"
            }`}
          >
            {/* Print-Only Executive Header (US-20 & US-22) */}
            <div className="print-only mb-6 pb-4 border-b border-[#d8dee6]">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "10pt", color: "#4b586a" }}>
                <span>
                  <strong>Minerva</strong> by AuronForge
                  {artifact.projectClientName ? ` × ${artifact.projectClientName}` : ""}
                </span>
                <span>
                  v{activeVersion.version} · {activeVersion.createdAt.slice(0, 10).split("-").reverse().join("/")}
                </span>
              </div>
              <div style={{ fontSize: "20pt", fontWeight: 700, marginTop: "6px", color: "#101419" }}>
                {artifact.title}
              </div>
              {artifact.description && (
                <div style={{ fontSize: "10.5pt", color: "#4b586a", marginTop: "4px" }}>
                  {artifact.description}
                </div>
              )}
            </div>
            {artifact.description && !presentationMode && (
              <div
                className={`mx-auto mb-8 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3.5 text-sm text-[var(--fg-muted)] ${
                  sections.length >= 2 ? "max-w-6xl" : "max-w-3xl"
                }`}
              >
                {artifact.description}
              </div>
            )}

            {artifact.type === "mermaid" ? (
              <MermaidCanvasViewer source={textContent ?? ""} title={artifact.title} />
            ) : artifact.type === "data" ? (
              <DataTableViewer content={textContent ?? ""} fileName={activeVersion.entryFile} />
            ) : presentationMode && slideDeckActive && markdownSlides.length >= 2 ? (
              <div className="mx-auto flex min-h-[75vh] max-w-4xl items-center justify-center">
                <div className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 sm:p-14 shadow-lg">
                  <MarkdownRenderer
                    content={markdownSlides[slideIndex] || ""}
                    showToc={false}
                  />
                </div>
              </div>
            ) : (
              <MarkdownRenderer
                content={markdownContent ?? ""}
                sections={sections}
                activeSectionId={activeSectionId}
                showToc={!presentationMode}
                onSelectSection={navigateToSection}
                onCopySection={copySectionLink}
              />
            )}
          </main>

          {!presentationMode && (
            <footer className="w-full border-t border-[var(--border)] bg-[var(--surface)]/60">
              <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-[var(--fg-subtle)] sm:px-6">
                <span>
                  <strong className="text-[var(--fg-muted)]">Minerva</strong>{" "}
                  <span className="text-[var(--fg-subtle)]">by AuronForge</span> · v
                  {activeVersion.version} (
                  {activeVersion.status === "published" ? "Publicado" : "Rascunho"}) ·{" "}
                  {activeVersion.createdAt.slice(0, 10).split("-").reverse().join("/")}
                </span>
                {artifact.labels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {artifact.labels.map((label) => (
                      <span
                        key={label}
                        className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--fg-muted)]"
                      >
                        #{label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </footer>
          )}
        </>
      )}

      {diffOpen && versions.length >= 2 && (
        <VersionDiffModal
          slug={artifact.id}
          versions={versions}
          initialFrom={
            artifact.publishedVersion && artifact.publishedVersion !== activeVersion.version
              ? artifact.publishedVersion
              : versions.find((v) => v.version !== activeVersion.version)?.version || versions[1].version
          }
          initialTo={activeVersion.version}
          onClose={() => setDiffOpen(false)}
        />
      )}

      {commentsOpen && (
        <CommentsDrawer
          slug={artifact.slug}
          activeVersion={activeVersion.version}
          sections={sections}
          initialSectionId={commentTargetSection}
          user={user}
          role={role}
          onSelectSection={(secId) => {
            setCommentsOpen(false);
            navigateToSection(secId);
          }}
          onOpenCountChange={setOpenCommentsCount}
          onClose={() => setCommentsOpen(false)}
        />
      )}

      {analyticsOpen && (role === "owner" || role === "editor") && (
        <AnalyticsDrawer
          slug={artifact.slug}
          open={analyticsOpen}
          onClose={() => setAnalyticsOpen(false)}
          onNavigateSection={(secId) => navigateToSection(secId)}
        />
      )}
    </div>
  );
}
