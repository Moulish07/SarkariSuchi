import { createTransport, type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter: Transporter | null = null;

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_FROM);
}

function getTransporter(): Transporter {
  if (!env.SMTP_HOST) {
    throw new Error('SMTP_HOST is not configured.');
  }
  if (!cachedTransporter) {
    cachedTransporter = createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      ...(env.SMTP_USER && env.SMTP_PASS
        ? {
            auth: {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            },
          }
        : {}),
    });
  }
  return cachedTransporter;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendPasswordResetEmail(toEmail: string, resetUrl: string): Promise<void> {
  const transporter = getTransporter();
  const safeUrl = escapeHtml(resetUrl);

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: toEmail,
    subject: 'Reset your SarkariSuchi password',
    text: [
      'You requested a password reset for your SarkariSuchi account.',
      '',
      `Open the link below within 1 hour to choose a new password:`,
      resetUrl,
      '',
      'If you did not request this reset, you can safely ignore this email.',
    ].join('\n'),
    html: `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #E3E5E8; border-radius: 4px; overflow: hidden;">
        <div style="background: #172B4D; color: #FFFFFF; padding: 16px 20px; border-bottom: 3px solid #D69A35;">
          <strong style="font-size: 18px; font-family: Georgia, serif;">SarkariSuchi</strong>
        </div>
        <div style="padding: 20px; color: #252A30; font-size: 14px; line-height: 1.55;">
          <p style="margin-top: 0;">You requested a password reset for your SarkariSuchi account.</p>
          <p>Use the link below within <strong>1 hour</strong> to set a new password:</p>
          <p style="margin: 20px 0;">
            <a href="${safeUrl}" style="display: inline-block; background: #172B4D; color: #FFFFFF; text-decoration: none; padding: 10px 18px; border-radius: 4px; font-weight: 600;">
              Reset Password
            </a>
          </p>
          <p style="font-size: 12px; color: #72777D; word-break: break-all;">Or copy this link: ${safeUrl}</p>
          <p style="font-size: 12px; color: #72777D; margin-bottom: 0;">If you did not request this reset, you can safely ignore this message.</p>
        </div>
      </div>
    `,
  });
}
