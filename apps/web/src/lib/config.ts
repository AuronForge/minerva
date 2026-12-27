import crypto from "node:crypto";
import path from "node:path";

export interface MinervaConfig {
  baseUrl: string;
  adminEmail: string;
  apiKey: string;
  sessionSecret: string;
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

export function getConfig(): MinervaConfig {
  const apiKey = process.env.MINERVA_API_KEY || "minerva-dev-key-local";
  const adminEmail = (process.env.MINERVA_ADMIN_EMAIL || "admin@auronforge.local").trim().toLowerCase();
  const sessionSecret =
    process.env.MINERVA_SESSION_SECRET ||
    crypto.createHash("sha256").update(`${apiKey}:minerva-session`).digest("hex");

  return {
    baseUrl: getBaseUrl(),
    adminEmail,
    apiKey,
    sessionSecret,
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
