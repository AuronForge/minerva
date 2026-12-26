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
        subject: `Seu código de acesso Minerva (AuronForge): ${code}`,
        html: `
          <div style="font-family: 'Segoe UI', system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 28px; color: #1A1815; background: #FAF8F4; border-radius: 16px; border: 1px solid #E6E0D4;">
            <div style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #A65D1A; font-weight: 600;">AuronForge · Minerva</div>
            <h1 style="font-family: Georgia, serif; font-size: 26px; margin: 10px 0 8px;">Código de acesso</h1>
            <p style="font-size: 14px; color: #625B50; line-height: 1.5; margin: 0 0 20px;">
              Use o código abaixo para confirmar seu e-mail e acessar os artefatos autorizados para <strong>${toEmail}</strong>. Ele expira em 10 minutos.
            </p>
            <div style="background: #FFFFFF; border: 1px solid #E6E0D4; border-radius: 12px; padding: 18px; text-align: center; font-family: monospace; font-size: 32px; letter-spacing: 0.25em; font-weight: 700; color: #1A1815;">
              ${code}
            </div>
            <p style="font-size: 12px; color: #8C8477; margin: 20px 0 0;">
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
