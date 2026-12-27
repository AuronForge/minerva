"use client";

import type { SessionUser } from "@minerva/shared";
import { ArrowRight, KeyRound, Mail, ShieldAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MinervaLogo } from "./Navbar";
import { ThemeToggle } from "./ThemeToggle";

interface OtpGateProps {
  title: string;
  subtitle?: string;
  currentUser?: SessionUser | null;
  standalone?: boolean;
  showAdminKeyOption?: boolean;
  onAuthenticated?: () => void;
}

export function OtpGate({
  title,
  subtitle = "Informe seu e-mail autorizado para receber um código de acesso de 6 dígitos (sem senha).",
  currentUser = null,
  standalone = true,
  showAdminKeyOption = false,
  onAuthenticated,
}: OtpGateProps) {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Optional admin API key shortcut
  const [useApiKey, setUseApiKey] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [providers, setProviders] = useState<{ google: boolean; microsoft: boolean }>({
    google: false,
    microsoft: false,
  });

  useEffect(() => {
    fetch("/api/auth/providers")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { google?: boolean; microsoft?: boolean } | null) => {
        if (data) setProviders({ google: Boolean(data.google), microsoft: Boolean(data.microsoft) });
      })
      .catch(() => {});
  }, []);

  function startOAuth(provider: "google" | "microsoft") {
    const returnTo =
      typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/";
    window.location.href = `/api/auth/oauth/${provider}?returnTo=${encodeURIComponent(returnTo)}`;
  }

  async function handleRequestCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { error?: string; devCode?: string };
      if (!res.ok) {
        setError(data.error || "Não foi possível enviar o código.");
        return;
      }
      setDevCode(data.devCode || null);
      setStep("code");
    } catch {
      setError("Falha de conexão.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Código inválido.");
        return;
      }
      if (onAuthenticated) onAuthenticated();
      router.refresh();
    } catch {
      setError("Falha ao validar código.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApiKeyLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "API Key inválida.");
        return;
      }
      if (onAuthenticated) onAuthenticated();
      router.refresh();
    } catch {
      setError("Falha de conexão.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSwitchAccount() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.refresh();
  }

  const card = (
    <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-7 sm:p-8 shadow-sm">
      <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
        {currentUser ? <ShieldAlert className="h-6 w-6" /> : useApiKey ? <KeyRound className="h-6 w-6" /> : <Mail className="h-6 w-6" />}
      </div>

      <h1 className="text-center text-2xl font-bold tracking-[-0.03em] text-[var(--fg)]">{title}</h1>

      {currentUser ? (
        <div className="mt-4 space-y-4 text-center">
          <p className="text-sm text-[var(--fg-muted)]">
            Você está autenticado como <strong className="text-[var(--fg)]">{currentUser.email}</strong>, mas este e-mail ainda não tem permissão para acessar este conteúdo.
          </p>
          <button
            type="button"
            onClick={handleSwitchAccount}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer"
          >
            Entrar com outro e-mail
          </button>
        </div>
      ) : useApiKey ? (
        <form onSubmit={handleApiKeyLogin} className="mt-5 space-y-4">
          <p className="text-center text-xs text-[var(--fg-muted)]">
            Acesso administrativo rápido com <code className="font-mono bg-[var(--code-bg)] px-1 rounded">MINERVA_API_KEY</code>.
          </p>
          <input
            type="password"
            required
            autoFocus
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="MINERVA_API_KEY"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm font-mono text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
          />
          {error && (
            <p className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-[10px] bg-[var(--accent)] py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Entrando..." : "Entrar como Admin"}
          </button>
          <button
            type="button"
            onClick={() => {
              setUseApiKey(false);
              setError(null);
            }}
            className="w-full text-center text-xs text-[var(--fg-muted)] hover:text-[var(--accent)] cursor-pointer"
          >
            Voltar para acesso por e-mail (OTP)
          </button>
        </form>
      ) : step === "email" ? (
        <form onSubmit={handleRequestCode} className="mt-4 space-y-4">
          <p className="text-center text-sm text-[var(--fg-muted)]">{subtitle}</p>

          {(providers.google || providers.microsoft) && (
            <div className="space-y-2 pt-1">
              {providers.google && (
                <button
                  type="button"
                  onClick={() => startOAuth("google")}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                >
                  <span className="font-bold text-[#4285F4]">G</span>
                  Continuar com Google
                </button>
              )}
              {providers.microsoft && (
                <button
                  type="button"
                  onClick={() => startOAuth("microsoft")}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5 text-sm font-medium text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                >
                  <span className="font-bold text-[#00A4EF]">M</span>
                  Continuar com Microsoft
                </button>
              )}
              <div className="relative py-1 text-center text-[11px] text-[var(--fg-subtle)]">
                <span className="bg-[var(--surface)] px-2 relative z-10">ou use código OTP por e-mail</span>
                <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--border)]" />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="otp-email" className="block text-xs font-medium text-[var(--fg-muted)] mb-1.5">
              Seu e-mail
            </label>
            <input
              id="otp-email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@empresa.com"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          {error && (
            <p className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">{error}</p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? "Enviando código..." : "Receber código de 6 dígitos"}
            <ArrowRight className="h-4 w-4" />
          </button>
          {showAdminKeyOption && (
            <button
              type="button"
              onClick={() => {
                setUseApiKey(true);
                setError(null);
              }}
              className="w-full text-center text-xs text-[var(--fg-subtle)] hover:text-[var(--accent)] cursor-pointer"
            >
              Acesso rápido Admin via API Key
            </button>
          )}
        </form>
      ) : (
        <form onSubmit={handleVerifyCode} className="mt-4 space-y-4">
          <p className="text-center text-sm text-[var(--fg-muted)]">
            Enviamos um código de 6 dígitos para <strong className="text-[var(--fg)]">{email}</strong>.
          </p>

          {devCode && (
            <div className="rounded-xl border border-[var(--brand-gold)]/50 bg-[var(--brand-gold-soft)] px-3.5 py-2.5 text-center text-xs">
              <span className="text-[var(--fg-muted)]">Modo Dev (sem SMTP configurado): código </span>
              <strong className="font-mono text-sm tracking-widest text-[var(--brand-gold-deep)]">{devCode}</strong>
            </div>
          )}

          <div>
            <label htmlFor="otp-code" className="block text-xs font-medium text-[var(--fg-muted)] mb-1.5">
              Código de 6 dígitos
            </label>
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-center font-mono text-2xl tracking-[0.35em] text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs text-[var(--danger)]">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="w-full inline-flex items-center justify-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? "Validando..." : "Confirmar acesso"}
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setDevCode(null);
              setError(null);
            }}
            className="w-full text-center text-xs text-[var(--fg-muted)] hover:text-[var(--accent)] cursor-pointer"
          >
            Trocar e-mail ou reenviar código
          </button>
        </form>
      )}
    </div>
  );

  if (!standalone) return card;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] minerva-blueprint-subtle">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2.5">
          <MinervaLogo size={28} />
          <div className="flex flex-col">
            <span className="text-lg font-bold tracking-[-0.04em] leading-none">Minerva</span>
            <span className="text-[10px] font-medium text-[var(--fg-subtle)]">by AuronForge</span>
          </div>
        </div>
        <ThemeToggle compact />
      </div>
      <main className="flex-1 flex items-center justify-center px-4 pb-16">{card}</main>
    </div>
  );
}
