"use client";

import type { ApiKeyRecord, CreateApiKeyResult, SessionUser } from "@minerva/shared";
import {
  Activity,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Globe,
  KeyRound,
  Plus,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface McpStatusProbe {
  ok: boolean;
  dialect?: string;
  storageDriver?: string;
  templatesCount?: number;
  subdomainsEnabled?: boolean;
  error?: string;
}

interface McpGuideClientProps {
  baseUrl: string;
  localMcpPath: string;
  user: SessionUser | null;
  initialKeys: ApiKeyRecord[];
}

function CopySnippet({ title, language, code }: { title: string; language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--code-bg)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs">
        <span className="font-medium text-[var(--fg)]">{title}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase text-[var(--fg-subtle)]">{language}</span>
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-[var(--success)]" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[var(--fg)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function McpGuideClient({ baseUrl, localMcpPath, user, initialKeys }: McpGuideClientProps) {
  const [clientTab, setClientTab] = useState<"claude" | "gemini" | "antigravity" | "chatgpt">("claude");
  const [probe, setProbe] = useState<McpStatusProbe | null>(null);
  const [probing, setProbing] = useState(false);

  // Scoped API Keys management (RM-08)
  const [keys, setKeys] = useState<ApiKeyRecord[]>(initialKeys);
  const [keyName, setKeyName] = useState("");
  const [targetEmail, setTargetEmail] = useState(user?.email || "");
  const [creatingKey, setCreatingKey] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [freshSecret, setFreshSecret] = useState<{ secret: string; email: string; name: string } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const normalizedPath = localMcpPath.replace(/\\/g, "/");
  const remoteEndpoint = `${baseUrl}/api/mcp`;
  const snippetApiKey = freshSecret?.secret || "SUA_MINERVA_API_KEY";

  async function handleTestConnection() {
    setProbing(true);
    try {
      const [healthRes, manifestRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/hub/manifest"),
      ]);
      if (!healthRes.ok || !manifestRes.ok) {
        setProbe({ ok: false, error: "Servidor respondeu com erro ao verificar status." });
        return;
      }
      const health = (await healthRes.json()) as { database?: string };
      const manifest = (await manifestRes.json()) as {
        capabilities?: { storageDriver?: string; templatesCount?: number; subdomainsEnabled?: boolean };
      };
      setProbe({
        ok: true,
        dialect: health.database || "sqlite",
        storageDriver: manifest.capabilities?.storageDriver || "local",
        templatesCount: manifest.capabilities?.templatesCount ?? 4,
        subdomainsEnabled: Boolean(manifest.capabilities?.subdomainsEnabled),
      });
    } catch {
      setProbe({ ok: false, error: "Não foi possível conectar ao servidor Minerva." });
    } finally {
      setProbing(false);
    }
  }

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    setKeyError(null);
    setCreatingKey(true);
    try {
      const res = await fetch("/api/auth/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: keyName.trim(),
          targetEmail: user?.isAdmin ? targetEmail.trim() || undefined : undefined,
        }),
      });
      const data = (await res.json()) as CreateApiKeyResult & { error?: string };
      if (!res.ok) {
        setKeyError(data.error || "Não foi possível gerar a chave.");
        return;
      }
      setKeys((prev) => [data.apiKey, ...prev]);
      setFreshSecret({
        secret: data.secretKey,
        email: data.apiKey.userEmail,
        name: data.apiKey.name,
      });
      setKeyName("");
    } catch {
      setKeyError("Erro de conexão ao gerar chave.");
    } finally {
      setCreatingKey(false);
    }
  }

  async function handleRevokeKey(id: string, name: string) {
    if (!window.confirm(`Revogar permanentemente a chave "${name}"? Qualquer CLI usando esta chave perderá o acesso imediatamente.`)) {
      return;
    }
    setRevokingId(id);
    try {
      const res = await fetch(`/api/auth/api-keys/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        const now = new Date().toISOString();
        setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, revokedAt: now } : k)));
      }
    } finally {
      setRevokingId(null);
    }
  }

  async function copyFreshSecret() {
    if (!freshSecret) return;
    await navigator.clipboard.writeText(freshSecret.secret).catch(() => {});
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 1800);
  }

  const stdioConfigJson = JSON.stringify(
    {
      mcpServers: {
        minerva: {
          command: "node",
          args: [normalizedPath],
          env: {
            MINERVA_URL: baseUrl,
            MINERVA_API_KEY: snippetApiKey,
          },
        },
      },
    },
    null,
    2
  );

  const remoteConfigJson = JSON.stringify(
    {
      mcpServers: {
        "minerva-remote": {
          url: remoteEndpoint,
          headers: {
            Authorization: `Bearer ${snippetApiKey}`,
          },
        },
      },
    },
    null,
    2
  );

  const claudeCliStdio = `claude mcp add minerva \\
  -e MINERVA_URL=${baseUrl} \\
  -e MINERVA_API_KEY=${snippetApiKey} \\
  -- node "${normalizedPath}"`;

  const claudeCliRemote = `claude mcp add --transport http minerva-remote ${remoteEndpoint} \\
  --header "Authorization: Bearer ${snippetApiKey}"`;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 space-y-8">
      <section className="rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 minerva-blueprint-subtle">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--mcp)]">
          <span className="inline-block h-2 w-2 rotate-45 bg-[var(--brand-gold)]" />
          Minerva by AuronForge · Arquitetura MCP Híbrida
        </p>
        <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-[-0.045em] text-[var(--fg)]">
          Publique em Rascunho direto da sua IA.
        </h1>
        <p className="mt-2 max-w-3xl text-sm sm:text-base text-[var(--fg-muted)]">
          Toda publicação via MCP entra automaticamente como <strong>Rascunho (SemVer)</strong> para sua curadoria antes de virar <strong>Publicado</strong>. Os servidores também fornecem o guia visual e de seções da <strong>AuronForge</strong> (<code className="font-mono text-xs">minerva://guidelines/auronforge</code>).
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={probing}
            className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 text-xs font-semibold text-[var(--fg)] hover:border-[var(--accent)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <Activity className="h-3.5 w-3.5 text-[var(--accent)]" />
            {probing ? "Verificando..." : "Testar Conexão & Status MCP"}
          </button>

          {probe && (
            <div
              className={`inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1 text-xs ${
                probe.ok
                  ? "border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]"
                  : "border-[var(--danger)]/40 bg-[var(--danger-soft)] text-[var(--danger)]"
              }`}
            >
              {probe.ok ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    Online · DB: <strong>{probe.dialect}</strong> · Storage:{" "}
                    <strong>{probe.storageDriver}</strong> · Templates:{" "}
                    <strong>{probe.templatesCount}</strong>
                  </span>
                </>
              ) : (
                <span>{probe.error}</span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Personal & Colleague Scoped API Keys (RM-08) */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
              <KeyRound className="h-4 w-4 text-[var(--accent)]" />
              Chaves de Acesso MCP (Pessoais &amp; Colegas)
            </div>
            <p className="mt-1 text-xs text-[var(--fg-muted)] max-w-2xl">
              Gere chaves individuais (<code className="font-mono">mnv_...</code>) vinculadas ao e-mail de cada pessoa. A chave herda <strong>somente</strong> as permissões daquele e-mail (sem acesso administrativo), pode ser revogada a qualquer momento e preenche automaticamente os snippets abaixo.
            </p>
          </div>
        </div>

        {!user ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[var(--fg-muted)]">
              Faça login na biblioteca para emitir e gerenciar chaves individuais para seus CLIs ou colegas.
            </span>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 font-semibold text-[var(--accent-fg)]"
            >
              Entrar
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={handleCreateKey} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className={user.isAdmin ? "sm:col-span-5" : "sm:col-span-9"}>
                <label className="block text-[11px] font-medium text-[var(--fg-muted)] mb-1">
                  Nome da chave *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder={user.isAdmin ? "Ex.: João — Claude Code ou Meu Notebook" : "Ex.: Meu Claude Code"}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                />
              </div>

              {user.isAdmin && (
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-medium text-[var(--fg-muted)] mb-1">
                    E-mail do usuário / colega
                  </label>
                  <input
                    type="email"
                    required
                    value={targetEmail}
                    onChange={(e) => setTargetEmail(e.target.value)}
                    placeholder="joao@empresa.com"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)]"
                  />
                </div>
              )}

              <div className="sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={creatingKey}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-60 cursor-pointer"
                >
                  {user.isAdmin && targetEmail.trim().toLowerCase() !== user.email.toLowerCase() ? (
                    <UserPlus className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  {creatingKey ? "Gerando..." : "Gerar Chave"}
                </button>
              </div>
            </form>

            {keyError && <p className="text-xs text-[var(--danger)]">{keyError}</p>}

            {freshSecret && (
              <div className="rounded-xl border border-[var(--success)]/45 bg-[var(--success-soft)] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--fg)]">
                    Chave gerada para <span className="font-mono">{freshSecret.email}</span> ({freshSecret.name}) — copiada nos snippets abaixo!
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--draft)]">
                    Exibição única: salve agora
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 min-w-0 break-all rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-xs text-[var(--fg)]">
                    {freshSecret.secret}
                  </code>
                  <button
                    type="button"
                    onClick={copyFreshSecret}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-fg)] cursor-pointer shrink-0"
                  >
                    {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedSecret ? "Copiada" : "Copiar chave"}
                  </button>
                </div>
              </div>
            )}

            {keys.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--fg-subtle)]">
                  Chaves emitidas ({keys.filter((k) => !k.revokedAt).length} ativas)
                </div>
                <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
                  {keys.map((k) => {
                    const isRevoked = Boolean(k.revokedAt);
                    return (
                      <div
                        key={k.id}
                        className={`flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                          isRevoked ? "opacity-60" : ""
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[var(--fg)]">{k.name}</span>
                            <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fg-muted)]">
                              {k.keyPrefix}…
                            </code>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                isRevoked
                                  ? "bg-[var(--danger-soft)] text-[var(--danger)]"
                                  : "bg-[var(--success-soft)] text-[var(--success)]"
                              }`}
                            >
                              {isRevoked ? "Revogada" : "Ativa"}
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--fg-subtle)]">
                            Usuário: <span className="font-mono text-[var(--fg-muted)]">{k.userEmail}</span> · Criada em{" "}
                            {new Date(k.createdAt).toLocaleDateString("pt-BR")}
                            {k.lastUsedAt
                              ? ` · Último uso: ${new Date(k.lastUsedAt).toLocaleString("pt-BR", {
                                  day: "2-digit",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}`
                              : " · Ainda não utilizada"}
                          </div>
                        </div>
                        {!isRevoked && (
                          <button
                            type="button"
                            disabled={revokingId === k.id}
                            onClick={() => handleRevokeKey(k.id, k.name)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--danger)] hover:border-[var(--danger)] cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="h-3 w-3" />
                            {revokingId === k.id ? "Revogando..." : "Revogar"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Capabilities Highlight */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <Terminal className="h-4 w-4 text-[var(--accent)]" />
            MCP Local (stdio)
          </div>
          <p className="mt-2 text-xs text-[var(--fg-muted)] leading-relaxed">
            Ideal para <strong>Claude Code</strong>, <strong>Gemini CLI</strong> e <strong>Antigravity</strong>: publica arquivos (<code className="font-mono">minerva_publish_file</code>) e pastas inteiras (<code className="font-mono">minerva_publish_directory</code>) direto do disco.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <Globe className="h-4 w-4 text-[var(--indigo)]" />
            MCP Remoto (HTTP)
          </div>
          <p className="mt-2 text-xs text-[var(--fg-muted)] leading-relaxed">
            Endpoint Streamable HTTP em <code className="font-mono break-all">{remoteEndpoint}</code> pronto para <strong>ChatGPT</strong> e agentes na nuvem.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
            Leitura Opt-in &amp; Guidelines
          </div>
          <p className="mt-2 text-xs text-[var(--fg-muted)] leading-relaxed">
            <code className="font-mono">minerva_read_artifact_content</code> só funciona nos artefatos em que você ativar <strong>Permitir leitura via MCP</strong>. Resource <code className="font-mono">minerva://guidelines/auronforge</code> padroniza seções e mobile.
          </p>
        </div>
      </section>

      {/* Client Snippets */}
      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "claude", label: "Claude Code / Desktop" },
              { id: "gemini", label: "Gemini CLI" },
              { id: "antigravity", label: "Antigravity" },
              { id: "chatgpt", label: "ChatGPT" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setClientTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                clientTab === t.id
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        {clientTab === "claude" && (
          <div className="space-y-4">
            <CopySnippet title="Claude Code — MCP Local (arquivos e pastas do disco)" language="bash" code={claudeCliStdio} />
            <CopySnippet title="Claude Code — MCP Remoto (Streamable HTTP)" language="bash" code={claudeCliRemote} />
          </div>
        )}

        {clientTab === "gemini" && (
          <div className="space-y-4">
            <CopySnippet title="Gemini CLI — ~/.gemini/settings.json (Local stdio)" language="json" code={stdioConfigJson} />
            <CopySnippet title="Gemini CLI — alternativa MCP Remoto" language="json" code={remoteConfigJson} />
          </div>
        )}

        {clientTab === "antigravity" && (
          <div className="space-y-4">
            <CopySnippet title="Antigravity — mcp_config.json (Local stdio)" language="json" code={stdioConfigJson} />
            <CopySnippet title="Antigravity — alternativa MCP Remoto" language="json" code={remoteConfigJson} />
          </div>
        )}

        {clientTab === "chatgpt" && (
          <div className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <h3 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">Conector MCP Remoto no ChatGPT</h3>
            <p className="text-sm text-[var(--fg-muted)]">
              Exponha o Minerva via HTTPS (VPS/Docker ou Cloudflare Tunnel) e configure no ChatGPT:
            </p>
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[var(--fg-subtle)]">MCP Server URL</div>
                <div className="mt-1 font-mono text-[var(--fg)] break-all">https://seu-dominio.com/api/mcp</div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="text-[var(--fg-subtle)]">Autenticação</div>
                <div className="mt-1 font-mono text-[var(--fg)] break-all">Authorization: Bearer {snippetApiKey}</div>
              </div>
            </div>
            <CopySnippet
              title="Expor localmente para testar no ChatGPT com Cloudflare Tunnel"
              language="bash"
              code={`cloudflared tunnel --url http://localhost:3000\n# Use https://xxxx.trycloudflare.com/api/mcp no conector do ChatGPT`}
            />
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-xl font-bold tracking-[-0.03em] text-[var(--fg)]">Exemplos de prompts com a IA</h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          {[
            '"Leia minerva://guidelines/auronforge, crie um dashboard comercial responsivo com data-minerva-section e publique em Rascunho no projeto cliente-acme."',
            '"Leia o conteúdo e os comentários abertos (minerva_list_comments) do artefato proposta-acme e publique a versão 1.1.0 em Rascunho."',
            '"Consulte minerva_get_artifact_analytics de proposta-acme para ver quem já leu antes da call e quais seções tiveram mais atenção."',
          ].map((p, idx) => (
            <div key={idx} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 italic text-[var(--fg-muted)]">
              {p}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
