import { NextResponse } from "next/server";
import { requestOtpForEmail } from "@/lib/otp";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string };
    if (!body?.email) {
      return NextResponse.json({ error: "Informe o seu e-mail." }, { status: 400 });
    }
    const result = await requestOtpForEmail(body.email);
    return NextResponse.json({
      ok: true,
      email: result.email,
      deliveredVia: result.deliveredVia,
      ...(result.devCode ? { devCode: result.devCode } : {}),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro ao gerar código de acesso.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
