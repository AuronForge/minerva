import { NextResponse } from "next/server";
import { resolveSessionUserFromRequest, revokeApiKeyById } from "@/lib/api-keys";

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const revoked = await revokeApiKeyById(id, user);
    if (!revoked) {
      return NextResponse.json({ error: "Chave não encontrada ou já revogada." }, { status: 404 });
    }
    return NextResponse.json({ revoked: true, id });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao revogar chave.";
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
