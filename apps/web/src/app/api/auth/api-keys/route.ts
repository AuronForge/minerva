import { NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  issuePersonalApiKey,
  listApiKeysForUser,
  resolveSessionUserFromRequest,
} from "@/lib/api-keys";

export async function GET(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  }
  const items = await listApiKeysForUser(user);
  return NextResponse.json({ items, total: items.length });
}

export async function POST(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const result = await issuePersonalApiKey(body, user);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Dados inválidos.", details: err.flatten() }, { status: 400 });
    }
    const msg = err instanceof Error ? err.message : "Erro ao gerar chave de acesso.";
    const status = msg.includes("Apenas administradores") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
