import { NextResponse } from "next/server";
import type { RecordAnalyticsEventInput } from "@minerva/shared";
import { getArtifactAnalyticsSummary, trackArtifactAnalyticsEvent } from "@/lib/analytics";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  const url = new URL(req.url);
  const days = Number(url.searchParams.get("days") || "30");

  try {
    const summary = await getArtifactAnalyticsSummary(slug, user, Number.isFinite(days) ? days : 30);
    return NextResponse.json(summary, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao carregar analytics.";
    const status = message.includes("não encontrado") ? 404 : 403;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await resolveSessionUserFromRequest(req);

  try {
    const body = (await req.json()) as RecordAnalyticsEventInput;
    const result = await trackArtifactAnalyticsEvent(slug, body, user);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao registrar evento de leitura.";
    const status = message.includes("não encontrado")
      ? 404
      : message.includes("permissão")
        ? 403
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
