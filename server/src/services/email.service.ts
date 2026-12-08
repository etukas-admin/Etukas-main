import nodemailer, { type Transporter } from "nodemailer";
import type { OtpPurpose, OtpRole } from "@etukas/shared";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";

let cachedTransporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!env.BREVO_SMTP_USER || !env.BREVO_SMTP_KEY) {
    throw new HttpError(503, "EMAIL_SERVICE_UNCONFIGURED", "Email service is not configured.");
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.BREVO_SMTP_HOST,
      port: env.BREVO_SMTP_PORT,
      secure: env.BREVO_SMTP_PORT === 465,
      auth: {
        user: env.BREVO_SMTP_USER,
        pass: env.BREVO_SMTP_KEY
      }
    });
  }

  return cachedTransporter;
}

export type SendOtpEmailParams = {
  to: string;
  otp: string;
  role: OtpRole;
  purpose: OtpPurpose;
};

function buildOtpEmailContent({ otp, role, purpose }: Omit<SendOtpEmailParams, "to">) {
  const roleLabel = role === "partner" ? "Partner Account" : "Customer Account";
  const isRegistration = purpose === "registration";
  const purposeLabel = isRegistration ? "Account Registration" : "Password Reset";
  const subject = isRegistration
    ? `${otp} is your Etukas Account Registration verification code`
    : `${otp} is your Etukas Password Reset verification code`;

  const headline = isRegistration
    ? `Verify your email for ${roleLabel} Registration`
    : `Reset your ${roleLabel} password`;

  const intro = isRegistration
    ? `Welcome to Etukas! Enter the 6-digit verification code below to verify your email address and complete your ${roleLabel.toLowerCase()} registration.`
    : `We received a request to reset the password for your Etukas ${roleLabel.toLowerCase()}. Use the 6-digit verification code below to proceed.`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f5f7;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background:linear-gradient(135deg,#dc2626,#ea580c);padding:24px 28px;text-align:left;">
                <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#ffffff;">Etukas</div>
                <div style="margin-top:4px;font-size:12px;font-weight:600;color:#ffedd5;text-transform:uppercase;letter-spacing:0.8px;">
                  ${purposeLabel} &bull; ${roleLabel}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px 0;font-size:20px;line-height:1.35;font-weight:800;color:#111827;">
                  ${headline}
                </h1>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#4b5563;">
                  ${intro}
                </p>
                <div style="margin:0 0 22px 0;padding:18px 16px;background-color:#fff7ed;border:1px dashed #fb923c;border-radius:12px;text-align:center;">
                  <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#9a3412;margin-bottom:8px;">
                    Your 6-Digit Verification Code
                  </div>
                  <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#111827;">
                    ${otp}
                  </div>
                </div>
                <p style="margin:0 0 12px 0;font-size:13px;line-height:1.6;color:#374151;">
                  This code is valid for <strong>10 minutes</strong> and is strictly for <strong>${purposeLabel}</strong>.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:#6b7280;">
                  If you didn't request this code, you can safely ignore this email. Never share your OTP with anyone.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#f9fafb;padding:16px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;text-align:center;">
                &copy; ${new Date().getFullYear()} Etukas. Online marketplace for building materials.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Etukas - ${purposeLabel} (${roleLabel})`,
    "",
    headline,
    "",
    intro,
    "",
    `Verification Code: ${otp}`,
    "",
    "This code expires in 10 minutes. If you didn't request this code, you can safely ignore this email. Never share your OTP with anyone."
  ].join("\n");

  return { subject, html, text };
}

export const emailService = {
  async sendOtpEmail({ to, otp, role, purpose }: SendOtpEmailParams): Promise<void> {
    const transporter = getTransporter();
    const { subject, html, text } = buildOtpEmailContent({ otp, role, purpose });
    await transporter.sendMail({
      from: `"${env.SENDER_NAME}" <${env.SENDER_EMAIL}>`,
      to,
      subject,
      html,
      text
    });
  }
};
