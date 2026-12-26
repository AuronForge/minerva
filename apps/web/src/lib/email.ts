import { getConfig } from "./config";

export interface SendOtpResult {
  deliveredVia: "resend" | "console";
  devCode?: string;
}

export async function sendOtpEmail(toEmail: string, code: string): Promise<SendOtpResult> {
  const config = getConfig();

  if (config.resendApiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [toEmail],
        subject: `Seu código de acesso Minerva by AuronForge: ${code}`,
        html: `
          <div style="font-family: 'Inter', 'Segoe UI', system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; color: #101419; background: #F5F6F8; border-radius: 14px; border: 1px solid #D8DEE6;">
            <div style="font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #006B95; font-weight: 700;">Minerva <span style="color: #647286; font-weight: 500; text-transform: none; letter-spacing: 0;">by AuronForge</span></div>
            <h1 style="font-size: 24px; font-weight: 700; letter-spacing: -0.03em; margin: 12px 0 8px; color: #101419;">Código de acesso</h1>
            <p style="font-size: 14px; color: #4B586A; line-height: 1.5; margin: 0 0 20px;">
              Use o código abaixo para confirmar seu e-mail e acessar os artefatos autorizados para <strong>${toEmail}</strong>. Ele expira em 10 minutos.
            </p>
            <div style="background: #101419; border: 1px solid #344152; border-top: 3px solid #FFC400; border-radius: 10px; padding: 18px; text-align: center; font-family: 'JetBrains Mono', monospace; font-size: 32px; letter-spacing: 0.25em; font-weight: 700; color: #71D1F6;">
              ${code}
            </div>
            <p style="font-size: 12px; color: #647286; margin: 20px 0 0;">
              Se você não solicitou este acesso, basta ignorar este e-mail.
            </p>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Falha ao enviar e-mail OTP via Resend (${res.status}): ${errText}`);
    }

    return { deliveredVia: "resend" };
  }

  console.log(`\n[Minerva OTP] Código de acesso para ${toEmail}: ${code} (expira em 10 min)\n`);
  return {
    deliveredVia: "console",
    devCode: config.devOtpPreview ? code : undefined,
  };
}
