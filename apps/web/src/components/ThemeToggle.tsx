"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("minerva-theme", next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent("minerva-theme-change", { detail: next }));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Alternar tema claro/escuro"
      title={theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"}
      className={`inline-flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)] transition-colors cursor-pointer ${
        compact ? "h-8 w-8" : "h-9 px-2.5 gap-1.5 text-xs font-medium"
      }`}
    >
      {mounted && theme === "dark" ? (
        <Sun className="h-4 w-4 text-[var(--accent)]" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
      {!compact && <span className="hidden sm:inline">{mounted && theme === "dark" ? "Claro" : "Escuro"}</span>}
    </button>
  );
}
