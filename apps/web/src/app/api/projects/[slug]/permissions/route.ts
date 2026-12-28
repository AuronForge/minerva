import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import { grantProjectPermission, revokeProjectPermission } from "@/lib/projects";

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const entry = await grantProjectPermission(slug, body, user);
    return NextResponse.json(entry, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "E-mail ou domínio inválido.", details: err.flatten() }, { status: 400 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao conceder permissão." },
      { status: 403 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  try {
    const { slug } = await context.params;
    const url = new URL(req.url);
    const target = url.searchParams.get("emailOrDomain");
    if (!target) {
      return NextResponse.json({ error: "Informe emailOrDomain." }, { status: 400 });
    }
    const removed = await revokeProjectPermission(slug, target, user);
    return NextResponse.json({ removed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao remover permissão." },
      { status: 403 }
    );
  }
}
