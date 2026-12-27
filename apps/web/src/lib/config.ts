import crypto from "node:crypto";
import path from "node:path";
import type { HubModuleEntry, StorageDriverKind } from "@minerva/shared";

export interface MinervaConfig {
  baseUrl: string;
  adminEmail: string;
  apiKey: string;
  sessionSecret: string;
  hubSsoSecret: string;
  cookieDomain: string | null;
  hubModules: HubModuleEntry[];
  baseDomain: string | null;
  enableSubdomains: boolean;
  storageDriver: StorageDriverKind;
  s3Endpoint: string | null;
  s3Bucket: string | null;
  s3Region: string;
  s3AccessKeyId: string | null;
  s3SecretAccessKey: string | null;
  s3Prefix: string;
  s3ForcePathStyle: boolean;
  dataDir: string;
  databaseUrl: string | null;
  resendApiKey: string | null;
  emailFrom: string;
  devOtpPreview: boolean;
  googleClientId: string | null;
  googleClientSecret: string | null;
  microsoftClientId: string | null;
  microsoftClientSecret: string | null;
  microsoftTenantId: string;
  maxBundleBytes: number;
  maxFileBytes: number;
}

function getBaseUrl(): string {
  const raw = process.env.MINERVA_BASE_URL || `http://localhost:${process.env.PORT || "3000"}`;
  return raw.replace(/\/+$/, "");
}

function getDataDir(): string {
  const configured = process.env.MINERVA_DATA_DIR || "../../data";
  return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
}

function parseHubModules(baseUrl: string): HubModuleEntry[] {
  const defaults: HubModuleEntry[] = [
    {
      id: "minerva",
      name: "Minerva",
      tagline: "Publicação, curadoria e compartilhamento de artefatos IA",
      url: baseUrl,
      status: "active",
      ssoEnabled: true,
    },
    {
      id: "auronforge-hub",
      name: "AuronForge Hub",
      tagline: "Central de identidade, workspaces e ferramentas de IA",
      url: process.env.AURONFORGE_HUB_URL?.trim() || null,
      status: process.env.AURONFORGE_HUB_URL?.trim() ? "active" : "coming_soon",
      ssoEnabled: true,
    },
  ];

  const raw = process.env.AURONFORGE_HUB_MODULES?.trim();
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return defaults;
    const extras: HubModuleEntry[] = parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item) => ({
        id: String(item.id || "module"),
        name: String(item.name || "Módulo AuronForge"),
        tagline: String(item.tagline || ""),
        url: item.url ? String(item.url) : null,
        status: item.status === "active" ? "active" : "coming_soon",
        ssoEnabled: item.ssoEnabled !== false,
      }));
    return [defaults[0], ...extras.filter((m) => m.id !== "minerva")];
  } catch {
    return defaults;
  }
}

export function getConfig(): MinervaConfig {
  const baseUrl = getBaseUrl();
  const apiKey = process.env.MINERVA_API_KEY || "minerva-dev-key-local";
  const adminEmail = (process.env.MINERVA_ADMIN_EMAIL || "admin@auronforge.local").trim().toLowerCase();
  const sessionSecret =
    process.env.MINERVA_SESSION_SECRET ||
    crypto.createHash("sha256").update(`${apiKey}:minerva-session`).digest("hex");
  const hubSsoSecret = process.env.AURONFORGE_HUB_SSO_SECRET?.trim() || sessionSecret;

  const s3Bucket = process.env.MINERVA_S3_BUCKET?.trim() || null;
  const s3AccessKeyId = process.env.MINERVA_S3_ACCESS_KEY_ID?.trim() || null;
  const s3SecretAccessKey = process.env.MINERVA_S3_SECRET_ACCESS_KEY?.trim() || null;
  const requestedDriver = (process.env.MINERVA_STORAGE_DRIVER || "local").trim().toLowerCase();
  const storageDriver: StorageDriverKind =
    requestedDriver === "s3" && s3Bucket && s3AccessKeyId && s3SecretAccessKey ? "s3" : "local";

  return {
    baseUrl,
    adminEmail,
    apiKey,
    sessionSecret,
    hubSsoSecret,
    cookieDomain: process.env.MINERVA_COOKIE_DOMAIN?.trim() || null,
    hubModules: parseHubModules(baseUrl),
    baseDomain: process.env.MINERVA_BASE_DOMAIN?.trim().toLowerCase() || null,
    enableSubdomains:
      process.env.MINERVA_ENABLE_SUBDOMAINS === "true" ||
      Boolean(process.env.MINERVA_BASE_DOMAIN?.trim()),
    storageDriver,
    s3Endpoint: process.env.MINERVA_S3_ENDPOINT?.trim() || null,
    s3Bucket,
    s3Region: process.env.MINERVA_S3_REGION?.trim() || "auto",
    s3AccessKeyId,
    s3SecretAccessKey,
    s3Prefix: (process.env.MINERVA_S3_PREFIX || "minerva/artifacts").replace(/^\/+|\/+$/g, ""),
    s3ForcePathStyle: process.env.MINERVA_S3_FORCE_PATH_STYLE !== "false",
    dataDir: getDataDir(),
    databaseUrl: process.env.DATABASE_URL?.trim() || null,
    resendApiKey: process.env.RESEND_API_KEY?.trim() || null,
    emailFrom: process.env.MINERVA_EMAIL_FROM || "Minerva · AuronForge <no-reply@auronforge.local>",
    devOtpPreview: process.env.MINERVA_DEV_OTP_PREVIEW === "true" || process.env.NODE_ENV !== "production",
    googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || null,
    microsoftClientId: process.env.MICROSOFT_CLIENT_ID?.trim() || null,
    microsoftClientSecret: process.env.MICROSOFT_CLIENT_SECRET?.trim() || null,
    microsoftTenantId: process.env.MICROSOFT_TENANT_ID?.trim() || "common",
    maxBundleBytes: Number(process.env.MINERVA_MAX_BUNDLE_BYTES || 25 * 1024 * 1024),
    maxFileBytes: Number(process.env.MINERVA_MAX_FILE_BYTES || 10 * 1024 * 1024),
  };
}
