import { getConfig } from "./config";

export type OAuthProviderId = "google" | "microsoft";

export interface OAuthProvidersStatus {
  otp: true;
  google: boolean;
  microsoft: boolean;
}

export function getEnabledOAuthProviders(): OAuthProvidersStatus {
  const cfg = getConfig();
  return {
    otp: true,
    google: Boolean(cfg.googleClientId && cfg.googleClientSecret),
    microsoft: Boolean(cfg.microsoftClientId && cfg.microsoftClientSecret),
  };
}

export function getOAuthRedirectUri(provider: OAuthProviderId, baseUrl?: string): string {
  const origin = (baseUrl || getConfig().baseUrl).replace(/\/+$/, "");
  return `${origin}/api/auth/oauth/${provider}/callback`;
}

export function buildOAuthAuthorizeUrl(
  provider: OAuthProviderId,
  state: string,
  baseUrl?: string
): string {
  const cfg = getConfig();
  const redirectUri = getOAuthRedirectUri(provider, baseUrl);

  if (provider === "google") {
    if (!cfg.googleClientId || !cfg.googleClientSecret) {
      throw new Error("Login com Google não está configurado (defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET).");
    }
    const params = new URLSearchParams({
      client_id: cfg.googleClientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      prompt: "select_account",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  if (!cfg.microsoftClientId || !cfg.microsoftClientSecret) {
    throw new Error(
      "Login com Microsoft não está configurado (defina MICROSOFT_CLIENT_ID e MICROSOFT_CLIENT_SECRET)."
    );
  }
  const params = new URLSearchParams({
    client_id: cfg.microsoftClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile User.Read",
    state,
    prompt: "select_account",
  });
  return `https://login.microsoftonline.com/${encodeURIComponent(cfg.microsoftTenantId)}/oauth2/v2.0/authorize?${params.toString()}`;
}

export async function exchangeOAuthCodeForProfile(
  provider: OAuthProviderId,
  code: string,
  baseUrl?: string
): Promise<{ email: string; name: string | null }> {
  const cfg = getConfig();
  const redirectUri = getOAuthRedirectUri(provider, baseUrl);

  if (provider === "google") {
    if (!cfg.googleClientId || !cfg.googleClientSecret) {
      throw new Error("Google OAuth não configurado.");
    }
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: cfg.googleClientId,
        client_secret: cfg.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      throw new Error("Falha ao validar código OAuth com o Google.");
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) throw new Error("Token do Google ausente.");

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) throw new Error("Não foi possível ler perfil Google.");
    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    if (!profile.email || profile.email_verified === false) {
      throw new Error("Conta Google sem e-mail verificado.");
    }
    return { email: profile.email.toLowerCase(), name: profile.name?.trim() || null };
  }

  if (!cfg.microsoftClientId || !cfg.microsoftClientSecret) {
    throw new Error("Microsoft OAuth não configurado.");
  }
  const tokenRes = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(cfg.microsoftTenantId)}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: cfg.microsoftClientId,
        client_secret: cfg.microsoftClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        scope: "openid email profile User.Read",
      }),
    }
  );
  if (!tokenRes.ok) throw new Error("Falha ao validar código OAuth com a Microsoft.");
  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) throw new Error("Token da Microsoft ausente.");

  const profileRes = await fetch("https://graph.microsoft.com/v1.0/me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  if (!profileRes.ok) throw new Error("Não foi possível ler perfil Microsoft.");
  const profile = (await profileRes.json()) as {
    mail?: string;
    userPrincipalName?: string;
    displayName?: string;
  };
  const email = (profile.mail || profile.userPrincipalName || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Conta Microsoft sem endereço de e-mail válido.");
  }
  return { email, name: profile.displayName?.trim() || null };
}
