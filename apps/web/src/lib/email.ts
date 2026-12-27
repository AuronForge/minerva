import { getConfig } from "./config";

export interface SendOtpResult {
  deliveredVia: "resend" | "console";
  devCode?: string;
}

async function sendEmail(to: string[], subject: string, html: string, logSummary: string): Promise<"resend" | "console"> {
  const config = getConfig();
  if (to.length === 0) return "console";

  if (config.resendApiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to,
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Falha ao enviar e-mail via Resend (${res.status}): ${errText}`);
    }
    return "resend";
  }

  console.log(`\n[Minerva Email] ${logSummary}\n`);
  return "console";
}

function wrapBrandCard(eyebrow: string, heading: string, bodyHtml: string): string {
  return `
    <div style="font-family: 'Inter', 'Segoe UI', system-ui, sans-serif; max-width: 500px; margin: 0 auto; padding: 28px; color: #101419; background: #F5F6F8; border-radius: 14px; border: 1px solid #D8DEE6;">
      <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #006B95; font-weight: 700;">
        Minerva <span style="color: #647286; font-weight: 500; text-transform: none; letter-spacing: 0;">by AuronForge · ${eyebrow}</span>
      </div>
      <h1 style="font-size: 22px; font-weight: 700; letter-spacing: -0.03em; margin: 12px 0 8px; color: #101419;">${heading}</h1>
      ${bodyHtml}
    </div>
  `;
}

export async function sendOtpEmail(toEmail: string, code: string): Promise<SendOtpResult> {
  const config = getConfig();
  const html = wrapBrandCard(
    "Acesso",
    "Código de acesso",
    `
      <p style="font-size: 14px; color: #4B586A; line-height: 1.5; margin: 0 0 20px;">
        Use o código abaixo para confirmar seu e-mail e acessar os artefatos autorizados para <strong>${toEmail}</strong>. Ele expira em 10 minutos.
      </p>
      <div style="background: #101419; border: 1px solid #344152; border-top: 3px solid #FFC400; border-radius: 10px; padding: 18px; text-align: center; font-family: 'JetBrains Mono', monospace; font-size: 32px; letter-spacing: 0.25em; font-weight: 700; color: #71D1F6;">
        ${code}
      </div>
      <p style="font-size: 12px; color: #647286; margin: 20px 0 0;">
        Se você não solicitou este acesso, basta ignorar este e-mail.
      </p>
    `
  );

  const deliveredVia = await sendEmail(
    [toEmail],
    `Seu código de acesso Minerva by AuronForge: ${code}`,
    html,
    `OTP para ${toEmail}: ${code} (expira em 10 min)`
  );

  return {
    deliveredVia,
    devCode: deliveredVia === "console" && config.devOtpPreview ? code : undefined,
  };
}

/**
 * Sends a non-blocking invitation email when an owner grants viewer/editor access to a specific email (US-24).
 */
export async function sendPermissionInviteEmail(params: {
  toEmail: string;
  targetTitle: string;
  targetKind: "artefato" | "projeto";
  targetUrl: string;
  role: "viewer" | "editor";
  invitedBy: string;
}): Promise<void> {
  if (params.toEmail.startsWith("@")) return; // Domain-wide grants do not target a single inbox
  const roleLabel = params.role === "editor" ? "Editor (pode gerar novas versões)" : "Visualizador";
  const html = wrapBrandCard(
    "Convite",
    `Você recebeu acesso: ${params.targetTitle}`,
    `
      <p style="font-size: 14px; color: #4B586A; line-height: 1.55; margin: 0 0 16px;">
        <strong>${params.invitedBy}</strong> compartilhou o ${params.targetKind} <strong>${params.targetTitle}</strong> com você como <strong>${roleLabel}</strong>.
      </p>
      <a href="${params.targetUrl}" style="display: inline-block; background: #006B95; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 11px 20px; border-radius: 10px;">
        Abrir no Minerva
      </a>
      <p style="font-size: 12px; color: #647286; margin: 18px 0 0;">
        Ao abrir o link, informe seu e-mail (${params.toEmail}) para receber um código OTP de 6 dígitos ou entre via Google/Microsoft.
      </p>
    `
  );

  try {
    await sendEmail(
      [params.toEmail],
      `Convite Minerva: ${params.targetTitle}`,
      html,
      `Convite (${roleLabel}) enviado para ${params.toEmail} -> ${params.targetUrl}`
    );
  } catch (err) {
    console.warn("[Minerva Email] Falha não-bloqueante ao enviar convite:", err);
  }
}

/**
 * Notifies authorized email recipients when a new official version is published (US-24).
 */
export async function sendVersionPublishedEmail(params: {
  recipients: string[];
  artifactTitle: string;
  artifactUrl: string;
  version: string;
  changelog: string | null;
  publishedBy: string;
}): Promise<void> {
  const uniqueEmails = Array.from(
    new Set(
      params.recipients
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e && !e.startsWith("@") && e !== params.publishedBy.toLowerCase())
    )
  );
  if (uniqueEmails.length === 0) return;

  const html = wrapBrandCard(
    "Nova Versão Publicada",
    `${params.artifactTitle} · v${params.version}`,
    `
      <p style="font-size: 14px; color: #4B586A; line-height: 1.55; margin: 0 0 12px;">
        Uma nova versão oficial (<strong>v${params.version}</strong>) foi publicada por <strong>${params.publishedBy}</strong>.
      </p>
      ${
        params.changelog
          ? `<div style="background: #FFFFFF; border: 1px solid #D8DEE6; border-left: 3px solid #10B981; border-radius: 8px; padding: 12px; font-size: 13px; color: #101419; margin-bottom: 18px;">${params.changelog}</div>`
          : ""
      }
      <a href="${params.artifactUrl}" style="display: inline-block; background: #006B95; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 11px 20px; border-radius: 10px;">
        Visualizar v${params.version}
      </a>
    `
  );

  try {
    await sendEmail(
      uniqueEmails,
      `Nova versão v${params.version} publicada: ${params.artifactTitle}`,
      html,
      `Publicação v${params.version} de "${params.artifactTitle}" notificada para: ${uniqueEmails.join(", ")}`
    );
  } catch (err) {
    console.warn("[Minerva Email] Falha não-bloqueante ao notificar publicação:", err);
  }
}
