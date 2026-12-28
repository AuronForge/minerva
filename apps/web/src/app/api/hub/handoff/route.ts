import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { resolveSessionUserFromRequest } from "@/lib/api-keys";
import {
  createHubHandoffToken,
  createSessionToken,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  verifyHubHandoffToken,
} from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";

/**
 * POST /api/hub/handoff
 * Issues a short-lived signed AuronForge Hub SSO token so the authenticated user
 * can seamlessly jump into another module of the AuronForge Hub (US-25).
 */
export async function POST(req: Request) {
  const user = await resolveSessionUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Autenticação necessária para gerar token SSO do Hub." }, { status: 401 });
  }

  let targetModule = "auronforge-hub";
  try {
    const body = (await req.json()) as { targetModule?: string };
    if (body?.targetModule && typeof body.targetModule === "string") {
      targetModule = body.targetModule.trim().slice(0, 64) || "auronforge-hub";
    }
  } catch {
    // empty body ok
  }

  const token = createHubHandoffToken(user, { targetModule, ttlSeconds: 300 });
  return NextResponse.json({
    token,
    expiresInSeconds: 300,
    issuer: "minerva",
    targetModule,
    user: { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin },
  });
}

/**
 * GET /api/hub/handoff?token=hub.<signed>&returnTo=/
 * Accepts an incoming signed AuronForge Hub SSO handoff token from another module,
 * provisions/syncs the local user record, sets the unified session cookie, and redirects.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");
  const returnToRaw = url.searchParams.get("returnTo") || "/";
  const returnTo = returnToRaw.startsWith("/") && !returnToRaw.startsWith("//") ? returnToRaw : "/";
  const format = url.searchParams.get("format");

  const verified = verifyHubHandoffToken(token);
  if (!verified) {
    return NextResponse.json({ error: "Token SSO do Hub inválido ou expirado." }, { status: 401 });
  }

  const cfg = getConfig();
  const db = await getDb();
  const isAdmin = verified.isAdmin || verified.email.toLowerCase() === cfg.adminEmail;
  const user = await db.upsertUser({
    id: verified.id || crypto.randomUUID(),
    email: verified.email,
    name: verified.name,
    isAdmin,
    createdAt: new Date().toISOString(),
  });

  const sessionToken = createSessionToken({
    id: user.id,
    email: user.email,
    name: user.name,
    isAdmin: user.isAdmin || isAdmin,
  });

  if (format === "json") {
    const res = NextResponse.json({
      authenticated: true,
      hub: "AuronForge",
      issuer: verified.issuer,
      user: { id: user.id, email: user.email, name: user.name, isAdmin: user.isAdmin || isAdmin },
    });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, getSessionCookieOptions());
    return res;
  }

  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const baseUrl = host ? `${proto}://${host}` : cfg.baseUrl;
  const res = NextResponse.redirect(`${baseUrl}${returnTo}`);
  res.cookies.set(SESSION_COOKIE_NAME, sessionToken, getSessionCookieOptions());
  return res;
}
