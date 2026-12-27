import crypto from "node:crypto";
import type { PermissionEntry, PermissionRole, SessionUser } from "@minerva/shared";
import { getConfig } from "./config";

export const SESSION_COOKIE_NAME = "minerva_session";

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf-8");
  const bufB = Buffer.from(b, "utf-8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isValidApiKey(candidate: string | null | undefined): boolean {
  if (!candidate) return false;
  return safeEqualString(candidate.trim(), getConfig().apiKey);
}

export function extractApiKey(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  const xApiKey = req.headers.get("x-api-key");
  if (xApiKey) return xApiKey.trim();

  try {
    const url = new URL(req.url);
    const qKey = url.searchParams.get("api_key");
    if (qKey) return qKey.trim();
  } catch {
    // ignore
  }
  return null;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf-8");
}

interface SignedPayload {
  exp: number;
  [key: string]: unknown;
}

export function signTokenWithSecret(
  payload: Record<string, unknown>,
  ttlSeconds: number,
  secret: string
): string {
  const body: SignedPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(body));
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyTokenWithSecret<T extends Record<string, unknown>>(
  token: string | undefined | null,
  secret: string
): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");

  if (!safeEqualString(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as SignedPayload;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed as unknown as T;
  } catch {
    return null;
  }
}

export function signToken(payload: Record<string, unknown>, ttlSeconds: number): string {
  return signTokenWithSecret(payload, ttlSeconds, getConfig().sessionSecret);
}

export function verifyToken<T extends Record<string, unknown>>(token: string | undefined | null): T | null {
  return verifyTokenWithSecret<T>(token, getConfig().sessionSecret);
}

export function getSessionCookieOptions(maxAgeSeconds = 60 * 60 * 24 * 14): {
  httpOnly: boolean;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
  domain?: string;
} {
  const cfg = getConfig();
  const opts: {
    httpOnly: boolean;
    sameSite: "lax";
    secure: boolean;
    path: string;
    maxAge: number;
    domain?: string;
  } = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && cfg.baseUrl.startsWith("https://"),
    path: "/",
    maxAge: maxAgeSeconds,
  };
  if (cfg.cookieDomain) {
    opts.domain = cfg.cookieDomain;
  }
  return opts;
}

/**
 * Signed short-lived AuronForge Hub SSO handoff / cross-module bearer token (US-25).
 */
export function createHubHandoffToken(
  user: SessionUser,
  options: { targetModule?: string; ttlSeconds?: number } = {}
): string {
  const token = signTokenWithSecret(
    {
      scope: "auronforge_hub_sso",
      iss: "minerva",
      aud: options.targetModule || "auronforge-hub",
      id: user.id,
      email: user.email.toLowerCase(),
      name: user.name,
      isAdmin: user.isAdmin,
    },
    options.ttlSeconds ?? 300,
    getConfig().hubSsoSecret
  );
  return `hub.${token}`;
}

export function verifyHubHandoffToken(
  rawToken: string | undefined | null
): (SessionUser & { issuer: string; audience: string }) | null {
  if (!rawToken) return null;
  const cleaned = rawToken.startsWith("hub.") ? rawToken.slice(4) : rawToken;
  const payload = verifyTokenWithSecret<{
    scope?: string;
    iss?: string;
    aud?: string;
    id?: string;
    email?: string;
    name?: string | null;
    isAdmin?: boolean;
  }>(cleaned, getConfig().hubSsoSecret);

  if (!payload || payload.scope !== "auronforge_hub_sso" || !payload.email || !payload.id) {
    return null;
  }
  return {
    id: payload.id,
    email: payload.email.toLowerCase(),
    name: payload.name ?? null,
    isAdmin: Boolean(payload.isAdmin),
    issuer: payload.iss || "auronforge-hub",
    audience: payload.aud || "minerva",
  };
}

export function parseCookiesFromHeader(cookieHeader: string | null): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function createSessionToken(user: SessionUser): string {
  return signToken(
    {
      scope: "session",
      id: user.id,
      email: user.email.toLowerCase(),
      name: user.name,
      isAdmin: user.isAdmin,
    },
    60 * 60 * 24 * 14 // 14 days
  );
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  const payload = verifyToken<{
    scope?: string;
    id?: string;
    email?: string;
    name?: string | null;
    isAdmin?: boolean;
  }>(token);
  if (!payload || payload.scope !== "session" || !payload.email || !payload.id) {
    return null;
  }
  return {
    id: payload.id,
    email: payload.email.toLowerCase(),
    name: payload.name ?? null,
    isAdmin: Boolean(payload.isAdmin),
  };
}

export function getAdminVirtualUser(): SessionUser {
  const config = getConfig();
  return {
    id: "admin",
    email: config.adminEmail,
    name: "AuronForge Admin",
    isAdmin: true,
  };
}

export function getSessionUserFromRequest(req: Request): SessionUser | null {
  const apiKey = extractApiKey(req);
  if (isValidApiKey(apiKey)) {
    return getAdminVirtualUser();
  }
  if (apiKey && apiKey.startsWith("hub.")) {
    const hubUser = verifyHubHandoffToken(apiKey);
    if (hubUser) {
      return {
        id: hubUser.id,
        email: hubUser.email,
        name: hubUser.name,
        isAdmin: hubUser.isAdmin,
      };
    }
  }
  const cookies = parseCookiesFromHeader(req.headers.get("cookie"));
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashSecret(value: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(value, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifySecretHash(value: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(value, salt, 64).toString("hex");
  return safeEqualString(derived, hex);
}

export function matchesEmailOrDomain(email: string, pattern: string): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPattern = pattern.trim().toLowerCase();
  if (normalizedPattern.startsWith("@")) {
    return normalizedEmail.endsWith(normalizedPattern);
  }
  return normalizedEmail === normalizedPattern;
}

export function resolveHighestPermissionRole(
  email: string,
  entries: PermissionEntry[]
): PermissionRole | null {
  let highest: PermissionRole | null = null;
  for (const entry of entries) {
    if (matchesEmailOrDomain(email, entry.emailOrDomain)) {
      if (entry.role === "editor") return "editor";
      highest = "viewer";
    }
  }
  return highest;
}

/**
 * Signed path token for opaque-origin sandboxed iframes:
 * /api/raw/<slug>/t/<token>/<entryFile>
 */
export function createRawAccessToken(slug: string, version: string): string {
  return signToken({ scope: "raw", slug, v: version }, 60 * 60 * 4);
}

export function verifyRawAccessToken(
  token: string | undefined | null,
  expectedSlug: string
): { version: string } | null {
  const payload = verifyToken<{ scope?: string; slug?: string; v?: string }>(token);
  if (!payload || payload.scope !== "raw" || payload.slug !== expectedSlug || typeof payload.v !== "string") {
    return null;
  }
  return { version: payload.v };
}
