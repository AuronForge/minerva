import crypto from "node:crypto";
import type { SessionUser } from "@minerva/shared";
import { generateOtpCode, hashSecret, verifySecretHash } from "./auth";
import { getConfig } from "./config";
import { getDb } from "./db";
import { sendOtpEmail } from "./email";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;

export async function requestOtpForEmail(rawEmail: string): Promise<{
  email: string;
  deliveredVia: "resend" | "console";
  devCode?: string;
}> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Informe um endereço de e-mail válido.");
  }

  const db = await getDb();
  const code = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

  await db.createOtpCode({
    id: crypto.randomUUID(),
    email,
    codeHash: hashSecret(code),
    expiresAt,
    attempts: 0,
    consumedAt: null,
    createdAt: now.toISOString(),
  });

  const sent = await sendOtpEmail(email, code);
  return {
    email,
    deliveredVia: sent.deliveredVia,
    devCode: sent.devCode,
  };
}

export async function verifyOtpForEmail(
  rawEmail: string,
  rawCode: string,
  name?: string
): Promise<SessionUser> {
  const email = rawEmail.trim().toLowerCase();
  const code = rawCode.trim();
  if (!/^\d{6}$/.test(code)) {
    throw new Error("O código deve ter 6 dígitos numéricos.");
  }

  const db = await getDb();
  const otp = await db.getLatestActiveOtp(email);
  if (!otp) {
    throw new Error("Nenhum código ativo encontrado. Solicite um novo código.");
  }

  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    throw new Error("Limite de tentativas excedido. Solicite um novo código.");
  }

  if (new Date(otp.expiresAt).getTime() < Date.now()) {
    throw new Error("Código expirado. Solicite um novo código.");
  }

  const valid = verifySecretHash(code, otp.codeHash);
  if (!valid) {
    await db.incrementOtpAttempts(otp.id);
    throw new Error("Código incorreto. Verifique e tente novamente.");
  }

  const now = new Date().toISOString();
  await db.consumeOtpCode(otp.id, now);

  const config = getConfig();
  const isAdmin = email === config.adminEmail;
  const user = await db.upsertUser({
    id: crypto.randomUUID(),
    email,
    name: name?.trim() || null,
    isAdmin,
    createdAt: now,
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isAdmin: user.isAdmin || isAdmin,
  };
}
