"use client";

import type { ArtifactVersion, VersionDiffResult } from "@minerva/shared";
import { ArrowRight, FileCode2, GitCompareArrows, X } from "lucide-react";
import { useEffect, useState } from "react";

interface VersionDiffModalProps {
  slug: string;
  versions: ArtifactVersion[];
  initialFrom: string;
  initialTo: string;
  onClose: () => void;
}

export function VersionDiffModal({
  slug,
  versions,
  initialFrom,
  initialTo,
  onClose,
}: VersionDiffModalProps) {
  const [fromVer, setFromVer] = useState(initialFrom);
  const [toVer, setToVer] = useState(initialTo);
  const [diff, setDiff] = useState<VersionDiffResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/artifacts/${encodeURIComponent(slug)}/diff?from=${encodeURIComponent(fromVer)}&to=${encodeURIComponent(toVer)}`
        );
        const data = (await res.json()) as VersionDiffResult & { error?: string };
        if (!res.ok) {
          if (!cancelled) setError(data.error || "Não foi possível gerar o diff.");
          return;
        }
        if (!cancelled) {
          setDiff(data);
          const firstChanged =
            data.files.find((f) => f.change !== "unchanged")?.path || data.files[0]?.path || null;
          setSelectedFile(firstChanged);
        }
      } catch {
        if (!cancelled) setError("Erro de rede ao carregar diff.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, fromVer, toVer]);

  const activeFile = diff?.files.find((f) => f.path === selectedFile) ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <GitCompareArrows className="h-5 w-5 text-[var(--mcp)]" />
            <div>
              <h2 className="text-base font-bold tracking-[-0.02em] text-[var(--fg)]">
                Comparador de Versões (SemVer Diff)
              </h2>
              <p className="font-mono text-[11px] text-[var(--fg-muted)]">/artifacts/{slug}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Versão base"
              value={fromVer}
              onChange={(e) => setFromVer(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs text-[var(--fg)] cursor-pointer"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version}>
                  Base: v{v.version} ({v.status === "published" ? "Pub" : "Rasc"})
                </option>
              ))}
            </select>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--fg-subtle)]" />
            <select
              aria-label="Versão comparada"
              value={toVer}
              onChange={(e) => setToVer(e.target.value)}
              className="h-8 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs text-[var(--fg)] cursor-pointer"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.version}>
                  Nova: v{v.version} ({v.status === "published" ? "Pub" : "Rasc"})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="ml-1 rounded-lg p-1.5 text-[var(--fg-muted)] hover:bg-[var(--surface)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        {diff && !loading && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] bg-[var(--bg)] px-5 py-2.5 text-xs">
            <span className="rounded-md bg-[var(--success-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--success)]">
              +{diff.summary.addedFiles} adicionados
            </span>
            <span className="rounded-md bg-[var(--draft-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--draft)]">
              ~{diff.summary.modifiedFiles} modificados
            </span>
            <span className="rounded-md bg-[var(--danger-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--danger)]">
              -{diff.summary.removedFiles} removidos
            </span>
            {diff.summary.addedSections.length > 0 && (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[var(--success)]">
                +Seções: {diff.summary.addedSections.join(", ")}
              </span>
            )}
            {diff.summary.removedSections.length > 0 && (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[var(--danger)]">
                -Seções: {diff.summary.removedSections.join(", ")}
              </span>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[240px_1fr] overflow-hidden">
          {loading ? (
            <div className="col-span-full p-12 text-center text-xs text-[var(--fg-muted)]">
              Calculando diferenças entre v{fromVer} e v{toVer}...
            </div>
          ) : error ? (
            <div className="col-span-full p-12 text-center text-xs text-[var(--danger)]">{error}</div>
          ) : diff ? (
            <>
              {/* File List Sidebar */}
              <aside className="border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--bg)]/60 overflow-y-auto p-2.5 space-y-1 max-h-48 md:max-h-none">
                {diff.files.map((f) => {
                  const active = f.path === selectedFile;
                  const badgeColor =
                    f.change === "added"
                      ? "text-[var(--success)]"
                      : f.change === "removed"
                        ? "text-[var(--danger)]"
                        : f.change === "modified"
                          ? "text-[var(--draft)]"
                          : "text-[var(--fg-subtle)]";
                  const symbol =
                    f.change === "added"
                      ? "A"
                      : f.change === "removed"
                        ? "D"
                        : f.change === "modified"
                          ? "M"
                          : "=";

                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setSelectedFile(f.path)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-mono cursor-pointer ${
                        active
                          ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                          : "text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{f.path}</span>
                      </span>
                      <span className={`font-bold shrink-0 ${badgeColor}`}>{symbol}</span>
                    </button>
                  );
                })}
              </aside>

              {/* Unified Line Diff Viewer */}
              <div className="overflow-auto bg-[var(--code-bg)] p-4 font-mono text-xs">
                {!activeFile ? (
                  <p className="text-[var(--fg-muted)]">Selecione um arquivo para visualizar o diff.</p>
                ) : activeFile.change === "unchanged" ? (
                  <p className="text-[var(--fg-muted)]">
                    Arquivo <strong>{activeFile.path}</strong> idêntico entre v{fromVer} e v{toVer} (
                    {(activeFile.newBytes / 1024).toFixed(1)} KB).
                  </p>
                ) : activeFile.isBinary ? (
                  <p className="text-[var(--fg-muted)]">
                    Arquivo binário ({activeFile.change}): {(activeFile.oldBytes / 1024).toFixed(1)} KB →{" "}
                    {(activeFile.newBytes / 1024).toFixed(1)} KB.
                  </p>
                ) : activeFile.change === "removed" ? (
                  <p className="text-[var(--danger)]">
                    Arquivo removido nesta versão ({(activeFile.oldBytes / 1024).toFixed(1)} KB).
                  </p>
                ) : activeFile.hunks && activeFile.hunks.length > 0 ? (
                  <div className="space-y-0.5">
                    {activeFile.truncated && (
                      <div className="mb-3 rounded-lg bg-[var(--draft-soft)] px-3 py-1.5 font-sans text-xs text-[var(--draft)]">
                        Diff parcial exibido (arquivo muito extenso).
                      </div>
                    )}
                    {activeFile.hunks.map((h, idx) => (
                      <div
                        key={idx}
                        className={`flex gap-3 px-2 py-0.5 rounded-xs whitespace-pre-wrap break-all ${
                          h.type === "add"
                            ? "bg-[var(--success-soft)] text-[var(--fg)]"
                            : h.type === "remove"
                              ? "bg-[var(--danger-soft)] text-[var(--fg)]"
                              : "text-[var(--fg-muted)]"
                        }`}
                      >
                        <span className="w-8 shrink-0 text-right opacity-50 select-none">
                          {h.oldLine ?? ""}
                        </span>
                        <span className="w-8 shrink-0 text-right opacity-50 select-none">
                          {h.newLine ?? ""}
                        </span>
                        <span
                          className={`w-3 shrink-0 font-bold select-none ${
                            h.type === "add"
                              ? "text-[var(--success)]"
                              : h.type === "remove"
                                ? "text-[var(--danger)]"
                                : "opacity-30"
                          }`}
                        >
                          {h.type === "add" ? "+" : h.type === "remove" ? "-" : " "}
                        </span>
                        <span className="flex-1">{h.line || " "}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--fg-muted)]">
                    Arquivo modificado ({(activeFile.oldBytes / 1024).toFixed(1)} KB →{" "}
                    {(activeFile.newBytes / 1024).toFixed(1)} KB). Diff detalhado indisponível para arquivos com mais de 900 linhas.
                  </p>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
