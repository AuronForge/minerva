import { NextResponse } from "next/server";
import { requestOtpForEmail } from "@/lib/otp";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";

const OTP_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string };
    if (!body?.email) {
      return NextResponse.json({ error: "Informe o seu e-mail." }, { status: 400 });
    }

    const normalizedEmail = body.email.trim().toLowerCase();
    const ip = extractClientIp(req);

    const emailLimit = checkRateLimit(`otp:email:${normalizedEmail}`, 8, OTP_WINDOW_MS);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: "Muitas solicitações de código para este e-mail. Aguarde alguns minutos." },
        { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } }
      );
    }

    const ipLimit = checkRateLimit(`otp:ip:${ip}`, 60, OTP_WINDOW_MS);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Limite temporário de solicitações atingido. Tente novamente em instantes." },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } }
      );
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
