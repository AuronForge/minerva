import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { signToken } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { buildOAuthAuthorizeUrl, type OAuthProviderId } from "@/lib/oauth";

const OAUTH_STATE_COOKIE = "minerva_oauth_state";

function sanitizeReturnTo(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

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

  try {
    const url = new URL(req.url);
    const returnTo = sanitizeReturnTo(url.searchParams.get("returnTo"));
    const nonce = crypto.randomBytes(16).toString("hex");
    const stateToken = signToken({ scope: "oauth_state", provider, nonce, returnTo }, 600);
    const authorizeUrl = buildOAuthAuthorizeUrl(
      provider as OAuthProviderId,
      nonce,
      resolveBaseUrl(req)
    );

    const res = NextResponse.redirect(authorizeUrl);
    res.cookies.set(OAUTH_STATE_COOKIE, stateToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && process.env.MINERVA_BASE_URL?.startsWith("https://"),
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao iniciar login social." },
      { status: 400 }
    );
  }
}
