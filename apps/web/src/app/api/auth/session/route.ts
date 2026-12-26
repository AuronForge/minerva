import { NextResponse } from "next/server";
import {
  createSessionToken,
  getAdminVirtualUser,
  getSessionUserFromRequest,
  isValidApiKey,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function GET(req: Request) {
  const user = getSessionUserFromRequest(req);
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { apiKey?: string };
    if (!isValidApiKey(body?.apiKey)) {
      return NextResponse.json({ error: "API Key inválida." }, { status: 401 });
    }

    const adminUser = getAdminVirtualUser();
    const token = createSessionToken(adminUser);
    const res = NextResponse.json({ authenticated: true, user: adminUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.MINERVA_BASE_URL?.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false, user: null });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
