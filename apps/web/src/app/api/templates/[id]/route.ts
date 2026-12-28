import { NextResponse } from "next/server";
import { buildArtifactTemplateKit } from "@minerva/shared";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(req.url);
  const clientName = url.searchParams.get("clientName") || undefined;
  const topic = url.searchParams.get("topic") || undefined;

  const kit = buildArtifactTemplateKit(id, { clientName, topic });
  if (!kit) {
    return NextResponse.json({ error: `Template "${id}" não encontrado.` }, { status: 404 });
  }

  return NextResponse.json(kit);
}
