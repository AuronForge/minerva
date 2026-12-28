import { NextResponse } from "next/server";
import { readArtifactContentForMcp } from "@/lib/artifacts";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });

  try {
    const { slug } = await context.params;
    const version = new URL(req.url).searchParams.get("v") || undefined;
    const content = await readArtifactContentForMcp(slug, user, version);
    return NextResponse.json(content);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao ler conteúdo do artefato.";
    const status = msg.includes("não está habilitada") || msg.includes("permissão")
      ? 403
      : msg.includes("não encontrad")
        ? 404
        : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
