"use client";

import type { ArtifactAnalyticsSummary } from "@minerva/shared";
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Eye,
  Monitor,
  MonitorPlay,
  Printer,
  RefreshCw,
  Smartphone,
  Tablet,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface AnalyticsDrawerProps {
  slug: string;
  open: boolean;
  onClose: () => void;
  onNavigateSection?: (sectionId: string) => void;
}

export function AnalyticsDrawer({
  slug,
  open,
  onClose,
  onNavigateSection,
}: AnalyticsDrawerProps) {
  const [data, setData] = useState<ArtifactAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(30);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/artifacts/${encodeURIComponent(slug)}/analytics?days=${days}`);
      const json = (await res.json()) as ArtifactAnalyticsSummary & { error?: string };
      if (!res.ok) {
        setError(json.error || "Não foi possível carregar o analytics.");
        return;
      }
      setData(json);
    } catch {
      setError("Erro de conexão ao buscar métricas.");
    } finally {
      setLoading(false);
    }
  }, [slug, days]);

  useEffect(() => {
    if (open) {
      loadAnalytics();
    }
  }, [open, loadAnalytics]);

  if (!open) return null;

  const maxSectionViews = Math.max(1, ...(data?.sections.map((s) => s.views) || [1]));
  const maxDailyViews = Math.max(1, ...(data?.dailyViews.map((d) => d.views) || [1]));

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--surface)] border-l border-[var(--border)] h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--fg)]">
                Analytics de Leitura &amp; Engajamento
              </h2>
              <p className="text-[11px] text-[var(--fg-muted)]">
                Visibilidade pré-reunião de aberturas, destinatários e seções.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              aria-label="Janela de tempo"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-7 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 text-[11px] text-[var(--fg)]"
            >
              <option value={7}>7 dias</option>
              <option value={30}>30 dias</option>
              <option value={90}>90 dias</option>
            </select>
            <button
              type="button"
              onClick={loadAnalytics}
              title="Atualizar métricas"
              className="rounded-lg p-1.5 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-[var(--fg-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {error && (
            <div className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
              {error}
            </div>
          )}

          {loading && !data ? (
            <p className="text-center text-xs text-[var(--fg-subtle)] py-10">
              Carregando telemetria de leitura...
            </p>
          ) : data ? (
            <>
              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)]">
                    <Eye className="h-3.5 w-3.5 text-[var(--accent)]" /> Aberturas
                  </div>
                  <div className="mt-1 text-2xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                    {data.totals.views}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)]">
                    <Users className="h-3.5 w-3.5 text-[var(--accent)]" /> Leitores únicos
                  </div>
                  <div className="mt-1 text-2xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                    {data.totals.uniqueReaders}
                    <span className="ml-1.5 text-[11px] font-normal text-[var(--fg-subtle)]">
                      ({data.totals.identifiedReaders} id.)
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)]">
                    <MonitorPlay className="h-3.5 w-3.5 text-[var(--accent)]" /> Apresentações / PDF
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-lg font-bold text-[var(--fg)]">
                    <span>{data.totals.presentationStarts}</span>
                    <span className="text-xs font-normal text-[var(--fg-subtle)]">/</span>
                    <span className="inline-flex items-center gap-1">
                      <Printer className="h-3.5 w-3.5 text-[var(--fg-muted)]" />
                      {data.totals.pdfExports}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)]">
                    <Clock className="h-3.5 w-3.5 text-[var(--accent)]" /> Tempo médio seção
                  </div>
                  <div className="mt-1 text-2xl font-bold tracking-[-0.03em] text-[var(--fg)]">
                    {data.totals.avgDurationSeconds}s
                  </div>
                </div>
              </div>

              {/* Pre-meeting recipients checklist */}
              {data.recipients.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--fg-muted)]">
                    Destinatários autorizados (Pré-reunião)
                  </h3>
                  <div className="space-y-1.5">
                    {data.recipients.map((rec) => (
                      <div
                        key={rec.emailOrDomain}
                        className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[var(--fg)] truncate">
                              {rec.emailOrDomain}
                            </span>
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--fg-subtle)]">
                              {rec.source === "project" ? "projeto" : "direto"}
                            </span>
                          </div>
                          {rec.lastViewedAt && (
                            <p className="text-[10px] text-[var(--fg-subtle)]">
                              Última leitura:{" "}
                              {new Date(rec.lastViewedAt).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          )}
                        </div>
                        {rec.hasRead ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)] shrink-0">
                            <CheckCircle2 className="h-3 w-3" />
                            Leu ({rec.views}x)
                          </span>
                        ) : (
                          <span className="rounded-full bg-[var(--draft-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--draft)] shrink-0">
                            Ainda não abriu
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Section engagement bar chart */}
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--fg-muted)]">
                  Engajamento por seção
                </h3>
                {data.sections.length === 0 ? (
                  <p className="text-xs text-[var(--fg-subtle)]">
                    Nenhuma seção registrada ainda nesta janela.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.sections.map((sec) => {
                      const pct = Math.round((sec.views / maxSectionViews) * 100);
                      return (
                        <button
                          key={sec.sectionId}
                          type="button"
                          onClick={() => {
                            onNavigateSection?.(sec.sectionId);
                            onClose();
                          }}
                          className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--bg)] p-2.5 hover:border-[var(--accent)] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[var(--fg)] truncate">
                              {sec.sectionTitle}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--fg-muted)] shrink-0">
                              {sec.views}x · {sec.uniqueReaders} id.
                              {sec.avgDwellSeconds > 0 ? ` · ${sec.avgDwellSeconds}s` : ""}
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${Math.max(sec.views > 0 ? 6 : 0, pct)}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Identified readers */}
              {data.readers.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--fg-muted)]">
                    Leitores identificados ({data.readers.length})
                  </h3>
                  <div className="space-y-1.5">
                    {data.readers.map((reader) => (
                      <div
                        key={reader.email}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                            <span className="font-mono text-[var(--fg)] truncate">
                              {reader.email}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] text-[var(--fg-subtle)]">
                            v{reader.lastVersion} · {reader.sectionsViewed} seções ·{" "}
                            {new Date(reader.lastViewedAt).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[var(--accent)] shrink-0">
                          {reader.views}x
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 14-day trend & devices */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--fg-muted)]">
                    Últimos 14 dias
                  </h3>
                  <div className="mt-3 flex items-end gap-1 h-16">
                    {data.dailyViews.map((pt) => {
                      const h = pt.views > 0 ? Math.max(12, Math.round((pt.views / maxDailyViews) * 100)) : 6;
                      return (
                        <div
                          key={pt.date}
                          title={`${pt.date}: ${pt.views} aberturas`}
                          className={`flex-1 rounded-t-xs ${
                            pt.views > 0 ? "bg-[var(--accent)]" : "bg-[var(--bg-subtle)]"
                          }`}
                          style={{ height: `${h}%` }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--fg-muted)]">
                    Dispositivos
                  </h3>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
                        <Monitor className="h-3.5 w-3.5" /> Desktop
                      </span>
                      <span className="font-mono font-semibold text-[var(--fg)]">{data.devices.desktop}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
                        <Tablet className="h-3.5 w-3.5" /> Tablet
                      </span>
                      <span className="font-mono font-semibold text-[var(--fg)]">{data.devices.tablet}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[var(--fg-muted)]">
                        <Smartphone className="h-3.5 w-3.5" /> Mobile
                      </span>
                      <span className="font-mono font-semibold text-[var(--fg)]">{data.devices.mobile}</span>
                    </div>
                  </div>
                </div>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
