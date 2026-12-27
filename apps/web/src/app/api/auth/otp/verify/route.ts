import { NextResponse } from "next/server";
import { createSessionToken, getSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth";
import { verifyOtpForEmail } from "@/lib/otp";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; code?: string; name?: string };
    if (!body?.email || !body?.code) {
      return NextResponse.json({ error: "Informe e-mail e código de 6 dígitos." }, { status: 400 });
    }
    const user = await verifyOtpForEmail(body.email, body.code, body.name);
    const token = createSessionToken(user);

    const res = NextResponse.json({ authenticated: true, user });
    res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Código inválido.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
