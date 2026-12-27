"use client";

import type { HubManifest, SessionUser } from "@minerva/shared";
import {
  BookOpen,
  Cpu,
  ExternalLink,
  FolderKanban,
  LayoutGrid,
  LayoutTemplate,
  LogOut,
  Plus,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Official Minerva Aperture Crest Mark (Prisma Editorial Tech)
 * Bilateral faceted wings in Petrol & Electric Cyan + AuronForge Gold central diamond (#FFC400).
 */
export function MinervaLogo({ size = 30 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Minerva Aperture Crest"
    >
      {/* Left Half */}
      <path d="M 16 18 L 44 38 L 44 55 L 16 35 Z" fill="var(--minerva-petrol-800)" />
      <path d="M 44 38 L 60 49 L 44 60 Z" fill="var(--minerva-petrol-900)" />
      <path d="M 16 43 L 44 63 L 44 80 L 16 60 Z" fill="#00A6E2" />
      <path d="M 44 69 L 60 85 L 60 109 L 44 93 Z" fill="#71D1F6" />
      <path d="M 22 72 L 40 85 L 40 101 L 22 88 Z" fill="var(--minerva-petrol-800)" />
      {/* Right Half (Exact Bilateral Mirror) */}
      <path d="M 112 18 L 84 38 L 84 55 L 112 35 Z" fill="var(--minerva-petrol-800)" />
      <path d="M 84 38 L 68 49 L 84 60 Z" fill="var(--minerva-petrol-900)" />
      <path d="M 112 43 L 84 63 L 84 80 L 112 60 Z" fill="#00A6E2" />
      <path d="M 84 69 L 68 85 L 68 109 L 84 93 Z" fill="#71D1F6" />
      <path d="M 106 72 L 88 85 L 88 101 L 106 88 Z" fill="var(--minerva-petrol-800)" />
      {/* Central Aperture Focal Diamond (AuronForge Gold) */}
      <path d="M 64 53 L 77 66 L 64 79 L 51 66 Z" fill="#FFC400" />
    </svg>
  );
}

export function Navbar({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hubOpen, setHubOpen] = useState(false);
  const [hubManifest, setHubManifest] = useState<HubManifest | null>(null);
  const [handoffPending, setHandoffPending] = useState<string | null>(null);

  useEffect(() => {
    if (!hubOpen || hubManifest) return;
    fetch("/api/hub/manifest")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: HubManifest | null) => {
        if (data) setHubManifest(data);
      })
      .catch(() => {});
  }, [hubOpen, hubManifest]);

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.refresh();
  }

  async function openHubModule(moduleId: string, url: string) {
    if (moduleId === "minerva") {
      setHubOpen(false);
      return;
    }
    if (!user) {
      window.open(url, "_blank", "noopener,noreferrer");
      setHubOpen(false);
      return;
    }
    setHandoffPending(moduleId);
    try {
      const res = await fetch("/api/hub/handoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetModule: moduleId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { token?: string };
        const sep = url.includes("?") ? "&" : "?";
        const target = data.token ? `${url}${sep}hub_token=${encodeURIComponent(data.token)}` : url;
        window.open(target, "_blank", "noopener,noreferrer");
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setHandoffPending(null);
      setHubOpen(false);
    }
  }

  const navItems = [
    { href: "/", label: "Biblioteca", icon: BookOpen },
    { href: "/projects", label: "Projetos", icon: FolderKanban },
    { href: "/templates", label: "Templates", icon: LayoutTemplate },
    { href: "/mcp", label: "MCP & CLIs", icon: Cpu },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-4 sm:gap-5">
          {/* AuronForge Hub Switcher (US-25) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setHubOpen((v) => !v)}
              title="AuronForge Hub · Módulos & SSO Unificado"
              aria-label="Abrir seletor do Hub AuronForge"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                hubOpen
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>

            {hubOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setHubOpen(false)} />
                <div className="absolute left-0 top-10 z-50 w-80 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent)]">
                        AuronForge Hub
                      </p>
                      <p className="text-xs text-[var(--fg-muted)]">Ecossistema &amp; SSO Unificado</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                      <ShieldCheck className="h-3 w-3" />
                      SSO Ready
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {(hubManifest?.modules || [
                      {
                        id: "minerva",
                        name: "Minerva",
                        tagline: "Publicação, curadoria e compartilhamento de artefatos IA",
                        url: "/",
                        status: "active" as const,
                        ssoEnabled: true,
                      },
                    ]).map((mod) => {
                      const isCurrent = mod.id === "minerva";
                      return (
                        <div
                          key={mod.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            isCurrent
                              ? "border-[var(--accent)]/50 bg-[var(--accent-soft)]/50"
                              : "border-[var(--border)] bg-[var(--bg)]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--fg)]">{mod.name}</span>
                            {isCurrent ? (
                              <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-fg)]">
                                Ativo
                              </span>
                            ) : mod.status === "active" && mod.url ? (
                              <button
                                type="button"
                                disabled={handoffPending === mod.id}
                                onClick={() => openHubModule(mod.id, mod.url!)}
                                className="inline-flex items-center gap-1 rounded bg-[var(--surface)] border border-[var(--border)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer"
                              >
                                {handoffPending === mod.id ? "Abrindo..." : "Abrir SSO"}
                                <ExternalLink className="h-2.5 w-2.5" />
                              </button>
                            ) : (
                              <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--fg-subtle)]">
                                Em breve
                              </span>
                            )}
                          </div>
                          {mod.tagline && (
                            <p className="mt-1 text-[11px] text-[var(--fg-muted)] leading-snug">
                              {mod.tagline}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {hubManifest && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2.5 text-[10px] font-mono text-[var(--fg-subtle)]">
                      <span>Storage: {hubManifest.capabilities.storageDriver.toUpperCase()}</span>
                      <span>·</span>
                      <span>
                        Subdomínios: {hubManifest.capabilities.subdomainsEnabled ? "ON" : "OFF"}
                      </span>
                      {hubManifest.sso.cookieDomain && (
                        <>
                          <span>·</span>
                          <span>SSO: {hubManifest.sso.cookieDomain}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <Link href="/" className="flex items-center gap-2.5 group">
            <MinervaLogo size={32} />
            <div className="flex flex-col">
              <span className="font-sans text-lg sm:text-xl font-bold leading-none tracking-[-0.04em] text-[var(--fg)]">
                Minerva
              </span>
              <span className="mt-0.5 text-[10px] font-medium tracking-[0.02em] text-[var(--fg-subtle)]">
                by AuronForge
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--fg)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <div
              title={user.email}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--fg-muted)] max-w-[200px]"
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
              <span className="truncate">{user.email}</span>
            </div>
          )}

          <Link
            href="/publish"
            aria-current={pathname.startsWith("/publish") ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              pathname.startsWith("/publish")
                ? "bg-[var(--accent-hover)] text-[var(--accent-fg)] ring-2 ring-[var(--accent)]/40"
                : "bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
            }`}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Publicar</span>
          </Link>

          <ThemeToggle compact />

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              title="Sair"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--danger)] hover:border-[var(--danger)] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation bar */}
      <div className="flex md:hidden border-t border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 gap-1 overflow-x-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 px-2 text-[11px] font-medium whitespace-nowrap ${
                active
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--fg-muted)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
