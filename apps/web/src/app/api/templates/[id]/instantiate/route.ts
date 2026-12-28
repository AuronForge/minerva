import { NextResponse } from "next/server";
import type { InstantiateTemplateInput } from "@minerva/shared";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { instantiateTemplateArtifact } from "@/lib/templates";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária para usar templates." }, { status: 401 });
  }

  const { id } = await context.params;
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const baseUrl = host ? `${proto}://${host}` : undefined;
  const url = new URL(req.url);
  const forceDraft = url.searchParams.get("source") === "mcp";

  try {
    const body = (await req.json()) as InstantiateTemplateInput;
    const result = await instantiateTemplateArtifact(id, body, user, { baseUrl, forceDraft });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao criar artefato do template.";
    const status = message.includes("não encontrado") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
