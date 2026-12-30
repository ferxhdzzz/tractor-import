import { config } from '../config.js';
import { escapeHtml } from './text.js';

export async function sendResetCode({ name, email, code, minutes }) {
  const { apiKey, senderEmail, senderName } = config.brevo;
  if (!apiKey || !senderEmail) {
    if (config.production) throw new Error('Faltan BREVO_API_KEY o BREVO_SENDER_EMAIL.');
    console.log(`\n[correo de prueba] Código de recuperación para ${email}: ${code}\n`);
    return;
  }
  const htmlContent = `<!doctype html><html lang="es"><body style="margin:0;background:#eef3ec;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#16261b">
<table role="presentation" align="center" width="100%" style="max-width:480px;background:#fff;border-radius:12px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#143021;color:#fff;padding:22px 28px;font-size:18px;font-weight:bold">Tractor Import</td></tr>
<tr><td style="padding:28px;font-size:15px;line-height:1.6">
<p style="margin:0 0 12px">Hola, ${escapeHtml(name)}:</p>
<p style="margin:0 0 20px">Usa este código para crear una contraseña nueva. Vence en ${minutes} minutos.</p>
<p style="margin:0 0 20px;padding:16px;background:#eef3ec;border-radius:8px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p>
<p style="margin:0;color:#56695c;font-size:13px">Si no lo pediste, ignora este correo. Tu contraseña sigue siendo la misma.</p>
</td></tr></table></body></html>`;
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email, name }],
      subject: 'Tu código para recuperar la contraseña',
      htmlContent,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Brevo respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
}
