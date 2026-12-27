import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createSessionToken,
  parseCookiesFromHeader,
  SESSION_COOKIE_NAME,
  verifyToken,
} from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db";
import { exchangeOAuthCodeForProfile, type OAuthProviderId } from "@/lib/oauth";

const OAUTH_STATE_COOKIE = "minerva_oauth_state";

function resolveBaseUrl(req: Request): string {
  const configured = process.env.MINERVA_BASE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  const proto = req.headers.get("x-forwarded-proto") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  return host ? `${proto}://${host}` : getConfig().baseUrl;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "google" && provider !== "microsoft") {
    return NextResponse.json({ error: "Provedor OAuth não suportado." }, { status: 400 });
  }

  const baseUrl = resolveBaseUrl(req);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");

  const cookies = parseCookiesFromHeader(req.headers.get("cookie"));
  const statePayload = verifyToken<{
    scope?: string;
    provider?: string;
    nonce?: string;
    returnTo?: string;
  }>(cookies[OAUTH_STATE_COOKIE]);

  if (
    !code ||
    !stateParam ||
    !statePayload ||
    statePayload.scope !== "oauth_state" ||
    statePayload.provider !== provider ||
    statePayload.nonce !== stateParam
  ) {
    return NextResponse.redirect(`${baseUrl}/?auth_error=oauth_state_invalid`);
  }

  try {
    const profile = await exchangeOAuthCodeForProfile(
      provider as OAuthProviderId,
      code,
      baseUrl
    );
    const db = await getDb();
    const cfg = getConfig();
    const isAdmin = profile.email.toLowerCase() === cfg.adminEmail;

    const user = await db.upsertUser({
      id: crypto.randomUUID(),
      email: profile.email,
      name: profile.name,
      isAdmin,
      createdAt: new Date().toISOString(),
    });

    const sessionToken = createSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
      isAdmin: user.isAdmin || isAdmin,
    });

    const returnTo =
      statePayload.returnTo && statePayload.returnTo.startsWith("/") ? statePayload.returnTo : "/";
    const res = NextResponse.redirect(`${baseUrl}${returnTo}`);
    res.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.MINERVA_BASE_URL?.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch (err) {
    const reason = encodeURIComponent(err instanceof Error ? err.message : "oauth_failed");
    return NextResponse.redirect(`${baseUrl}/?auth_error=${reason}`);
  }
}
