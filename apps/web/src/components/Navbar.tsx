"use client";

import type { SessionUser } from "@minerva/shared";
import { BookOpen, Cpu, FolderKanban, LogOut, Plus, UserCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "./ThemeToggle";

export function MinervaLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="var(--accent-soft)" />
      <path
        d="M8.5 23V11.2L16 17.6L23.5 11.2V23"
        stroke="var(--accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="9.5" r="2.2" fill="var(--accent)" />
    </svg>
  );
}

export function Navbar({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.refresh();
  }

  const navItems = [
    { href: "/", label: "Biblioteca", icon: BookOpen },
    { href: "/projects", label: "Projetos", icon: FolderKanban },
    { href: "/publish", label: "Publicar", icon: Plus },
    { href: "/mcp", label: "MCP & CLIs", icon: Cpu },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <MinervaLogo />
            <div className="flex flex-col">
              <span className="font-serif text-xl sm:text-2xl leading-none tracking-tight text-[var(--fg)]">
                Minerva
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-subtle)]">
                AuronForge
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
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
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
      <div className="flex md:hidden border-t border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium ${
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
