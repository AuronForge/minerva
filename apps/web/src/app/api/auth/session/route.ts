import { NextResponse } from "next/server";
import { resolveSessionUserFromRequest, resolveUserFromApiKey } from "@/lib/api-keys";
import {
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function GET(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { apiKey?: string };
    const user = await resolveUserFromApiKey(body?.apiKey);
    if (!user) {
      return NextResponse.json({ error: "API Key inválida ou revogada." }, { status: 401 });
    }

    const token = createSessionToken(user);
    const res = NextResponse.json({ authenticated: true, user });
    res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    return res;
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false, user: null });
  res.cookies.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));
  return res;
}
