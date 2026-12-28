import { NextResponse } from "next/server";
import { getArtifactRecord, resolveArtifactRole } from "@/lib/artifacts";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { diffArtifactVersions } from "@/lib/diff";

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  }

  const record = await getArtifactRecord(slug);
  if (!record) {
    return NextResponse.json({ error: "Artefato não encontrado." }, { status: 404 });
  }

  const role = await resolveArtifactRole(record, user);
  if (role !== "owner" && role !== "editor") {
    return NextResponse.json(
      { error: "Apenas Donos e Editores podem comparar versões (Diff)." },
      { status: 403 }
    );
  }

  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (!from || !to) {
    return NextResponse.json(
      { error: "Informe os parâmetros 'from' e 'to' com versões SemVer." },
      { status: 400 }
    );
  }

  try {
    const result = await diffArtifactVersions(slug, from, to);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao gerar diff." },
      { status: 400 }
    );
  }
}
