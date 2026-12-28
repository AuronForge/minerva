import crypto from "node:crypto";
import {
  createApiKeySchema,
  type ApiKeyRecord,
  type CreateApiKeyInput,
  type CreateApiKeyResult,
  type SessionUser,
} from "@minerva/shared";
import {
  extractApiKey,
  getAdminVirtualUser,
  getSessionUserFromRequest,
  isValidApiKey,
} from "./auth";
import { getConfig } from "./config";
import { getDb } from "./db";

export const PERSONAL_API_KEY_PREFIX = "mnv_";

function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey.trim(), "utf8").digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generates a personal/scoped API key (`mnv_<8hex>_<48hex>`) stored only as SHA-256 hash.
 * Admins may issue keys scoped to a colleague's email; regular users can only issue keys for themselves.
 */
export async function issuePersonalApiKey(
  rawInput: CreateApiKeyInput,
  actor: SessionUser
): Promise<CreateApiKeyResult> {
  const input = createApiKeySchema.parse(rawInput);
  const requestedEmail = input.targetEmail?.trim().toLowerCase() || actor.email.toLowerCase();

  if (!actor.isAdmin && requestedEmail !== actor.email.toLowerCase()) {
    throw new Error("Apenas administradores podem gerar chaves em nome de outro e-mail.");
  }

  const prefixId = crypto.randomBytes(4).toString("hex");
  const secretPart = crypto.randomBytes(24).toString("hex");
  const secretKey = `${PERSONAL_API_KEY_PREFIX}${prefixId}_${secretPart}`;
  const keyPrefix = `${PERSONAL_API_KEY_PREFIX}${prefixId}`;
  const keyHash = hashApiKey(secretKey);
  const now = new Date().toISOString();

  const db = await getDb();
  const apiKey = await db.createApiKey({
    id: crypto.randomUUID(),
    userEmail: requestedEmail,
    name: input.name,
    keyPrefix,
    keyHash,
    createdByEmail: actor.email.toLowerCase(),
    lastUsedAt: null,
    revokedAt: null,
    createdAt: now,
  });

  return { apiKey, secretKey };
}

export async function listApiKeysForUser(actor: SessionUser): Promise<ApiKeyRecord[]> {
  const db = await getDb();
  return actor.isAdmin ? db.listApiKeys() : db.listApiKeys(actor.email.toLowerCase());
}

export async function revokeApiKeyById(id: string, actor: SessionUser): Promise<boolean> {
  const db = await getDb();
  const existing = await db.getApiKeyById(id);
  if (!existing) return false;

  if (!actor.isAdmin && existing.userEmail.toLowerCase() !== actor.email.toLowerCase()) {
    throw new Error("Você não tem permissão para revogar esta chave.");
  }

  return db.revokeApiKey(id, new Date().toISOString());
}

/**
 * Resolves a SessionUser from a raw API key string (master MINERVA_API_KEY or personal mnv_... key).
 */
export async function resolveUserFromApiKey(
  rawKey: string | null | undefined
): Promise<SessionUser | null> {
  if (!rawKey) return null;
  const trimmed = rawKey.trim();

  if (isValidApiKey(trimmed)) {
    return getAdminVirtualUser();
  }

  if (!trimmed.startsWith(PERSONAL_API_KEY_PREFIX)) {
    return null;
  }

  const db = await getDb();
  const candidateHash = hashApiKey(trimmed);
  const record = await db.getApiKeyByHash(candidateHash);
  if (!record || record.revokedAt !== null) {
    return null;
  }
  if (!safeEqualHex(record.keyHash, candidateHash)) {
    return null;
  }

  const cfg = getConfig();
  const email = record.userEmail.toLowerCase();
  const isAdmin = email === cfg.adminEmail;

  // Ensure a canonical user row exists for this colleague/key holder
  const user = await db.upsertUser({
    id: crypto.randomUUID(),
    email,
    isAdmin,
    createdAt: new Date().toISOString(),
  });

  // Update last_used_at asynchronously (non-blocking)
  db.touchApiKeyLastUsed(record.id, new Date().toISOString()).catch(() => {});

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isAdmin: user.isAdmin || isAdmin,
  };
}

/**
 * Full async request authentication:
 * 1. Master MINERVA_API_KEY, Hub SSO Bearer token (`hub.`), or Session Cookie (`minerva_session`)
 * 2. DB-backed Personal / Scoped API Key (`mnv_...`)
 */
export async function resolveSessionUserFromRequest(req: Request): Promise<SessionUser | null> {
  const syncUser = getSessionUserFromRequest(req);
  if (syncUser) return syncUser;

  const apiKey = extractApiKey(req);
  if (!apiKey || !apiKey.startsWith(PERSONAL_API_KEY_PREFIX)) {
    return null;
  }
  return resolveUserFromApiKey(apiKey);
}
