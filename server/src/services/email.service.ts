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

export type SendPartnerWelcomeEmailParams = {
  to: string;
  partnerName: string;
  partnerId: string;
  businessName?: string | null;
  storeName?: string | null;
  city?: string | null;
  partnerType?: "seller" | "technician";
};

export type SendPartnerApprovalEmailParams = {
  to: string;
  partnerName?: string | null;
  partnerId?: string | null;
  businessName?: string | null;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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

export function buildPartnerWelcomeEmailContent(params: SendPartnerWelcomeEmailParams) {
  const partnerName = params.partnerName.trim() || "Partner";
  const partnerId = params.partnerId.trim();
  const businessName = params.businessName?.trim() || "";
  const storeName = params.storeName?.trim() || "";
  const city = params.city?.trim() || "";
  const isTechnician = params.partnerType === "technician";

  const subject = `Congratulations! Welcome to Etukas Partner Network — Partner ID: ${partnerId}`;

  const escapedName = escapeHtml(partnerName);
  const escapedId = escapeHtml(partnerId);
  const escapedEmail = escapeHtml(params.to);
  const escapedBusiness = businessName ? escapeHtml(businessName) : "";
  const escapedStore = storeName && storeName !== businessName ? escapeHtml(storeName) : "";
  const escapedCity = city ? escapeHtml(city) : "";

  const detailsRows = [
    `<tr>
      <td style="padding:8px 0;font-size:13px;color:#6b7280;width:140px;">Partner ID</td>
      <td style="padding:8px 0;font-size:14px;font-weight:800;font-family:'Courier New',Courier,monospace;color:#1d4ed8;">${escapedId}</td>
    </tr>`,
    `<tr>
      <td style="padding:8px 0;font-size:13px;color:#6b7280;">Registered Email</td>
      <td style="padding:8px 0;font-size:13px;font-weight:600;color:#111827;">${escapedEmail}</td>
    </tr>`,
    escapedBusiness
      ? `<tr>
      <td style="padding:8px 0;font-size:13px;color:#6b7280;">${isTechnician ? "Service Name" : "Business Name"}</td>
      <td style="padding:8px 0;font-size:13px;font-weight:600;color:#111827;">${escapedBusiness}</td>
    </tr>`
      : "",
    escapedStore
      ? `<tr>
      <td style="padding:8px 0;font-size:13px;color:#6b7280;">Store / Shop</td>
      <td style="padding:8px 0;font-size:13px;font-weight:600;color:#111827;">${escapedStore}</td>
    </tr>`
      : "",
    escapedCity
      ? `<tr>
      <td style="padding:8px 0;font-size:13px;color:#6b7280;">City</td>
      <td style="padding:8px 0;font-size:13px;font-weight:600;color:#111827;">${escapedCity}</td>
    </tr>`
      : ""
  ]
    .filter(Boolean)
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f5f7;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background:linear-gradient(135deg,#dc2626,#ea580c);padding:26px 28px;text-align:left;">
                <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#ffffff;">Etukas Partner Network</div>
                <div style="margin-top:4px;font-size:12px;font-weight:600;color:#ffedd5;text-transform:uppercase;letter-spacing:0.8px;">
                  Registration Confirmed &bull; Partner Welcome
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 10px 0;font-size:22px;line-height:1.3;font-weight:800;color:#111827;">
                  Congratulations, ${escapedName}!
                </h1>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.65;color:#4b5563;">
                  Welcome to the <strong>Etukas Partner Network</strong>! Your partner registration has been received and your unique Partner ID has been generated below.
                </p>

                <div style="margin:0 0 22px 0;padding:18px 16px;background-color:#eff6ff;border:1px dashed #3b82f6;border-radius:12px;text-align:center;">
                  <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#1e40af;margin-bottom:6px;">
                    Your Official Etukas Partner ID
                  </div>
                  <div style="font-family:'Courier New',Courier,monospace;font-size:30px;font-weight:800;letter-spacing:4px;color:#1d4ed8;">
                    ${escapedId}
                  </div>
                </div>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px 0;padding:14px 16px;background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;">
                  ${detailsRows}
                </table>

                <div style="margin:0 0 20px 0;padding:16px 18px;background-color:#fff7ed;border-left:4px solid #ea580c;border-radius:8px;">
                  <div style="font-size:14px;font-weight:800;color:#9a3412;margin-bottom:8px;">
                    Next Steps &mdash; Store / Shop Verification
                  </div>
                  <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;color:#7c2d12;">
                    <li>Our onboarding team will connect with you shortly for <strong>store/shop verification</strong> (typically within 24&ndash;48 hours via call or WhatsApp).</li>
                    <li>Once verification is complete and your account is approved, your profile and listings will go live on Etukas.</li>
                    <li>You can sign in to the Etukas Partner Dashboard anytime using your Partner ID (<strong>${escapedId}</strong>) or registered email (<strong>${escapedEmail}</strong>).</li>
                  </ul>
                </div>

                <p style="margin:0;font-size:12px;line-height:1.6;color:#6b7280;">
                  Need assistance? Reach out to our Partner Support Desk at <a href="mailto:partners@etukas.com" style="color:#ea580c;text-decoration:none;font-weight:600;">partners@etukas.com</a>.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#f9fafb;padding:16px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;text-align:center;">
                &copy; ${new Date().getFullYear()} Etukas Partner Network. All rights reserved.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `Congratulations, ${partnerName}!`,
    "",
    "Welcome to the Etukas Partner Network! Your registration has been received.",
    "",
    `Your Official Partner ID: ${partnerId}`,
    `Registered Email: ${params.to}`,
    businessName ? `${isTechnician ? "Service Name" : "Business Name"}: ${businessName}` : null,
    storeName && storeName !== businessName ? `Store / Shop: ${storeName}` : null,
    city ? `City: ${city}` : null,
    "",
    "Next Steps - Store / Shop Verification:",
    "- Our onboarding team will connect with you shortly for store/shop verification (typically within 24-48 hours via call or WhatsApp).",
    "- Once verification is complete and your account is approved, your store and listings will go live on Etukas.",
    `- You can sign in to the Partner Dashboard anytime using your Partner ID (${partnerId}) or registered email (${params.to}).`,
    "",
    "Need help? Contact partners@etukas.com"
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  return { subject, html, text };
}

export function buildPartnerApprovalEmailContent(params: SendPartnerApprovalEmailParams) {
  const partnerName = params.partnerName?.trim() || "";
  const partnerId = params.partnerId?.trim() || "";
  const businessName = params.businessName?.trim() || "";

  const subject = "Welcome to Etukas – Your Partner Account is Approved!";
  const greeting = partnerName ? `Dear Partner (${partnerName}),` : "Dear Partner,";
  const escapedGreeting = partnerName
    ? `Dear Partner (${escapeHtml(partnerName)}),`
    : "Dear Partner,";
  const escapedPartnerId = partnerId ? escapeHtml(partnerId) : "";
  const escapedBusiness = businessName ? escapeHtml(businessName) : "";

  const accountSummaryHtml =
    escapedBusiness || escapedPartnerId
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px 0;padding:14px 16px;background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;">
          ${
            escapedPartnerId
              ? `<tr>
                  <td style="padding:4px 0;font-size:13px;color:#6b7280;width:130px;">Partner ID</td>
                  <td style="padding:4px 0;font-size:14px;font-weight:800;font-family:'Courier New',Courier,monospace;color:#1d4ed8;">${escapedPartnerId}</td>
                </tr>`
              : ""
          }
          ${
            escapedBusiness
              ? `<tr>
                  <td style="padding:4px 0;font-size:13px;color:#6b7280;width:130px;">Business Name</td>
                  <td style="padding:4px 0;font-size:13px;font-weight:600;color:#111827;">${escapedBusiness}</td>
                </tr>`
              : ""
          }
        </table>`
      : "";

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f5f7;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
            <tr>
              <td style="background:linear-gradient(135deg,#dc2626,#ea580c);padding:26px 28px;text-align:left;">
                <div style="font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#ffffff;">Etukas Partner Network</div>
                <div style="margin-top:4px;font-size:12px;font-weight:600;color:#ffedd5;text-transform:uppercase;letter-spacing:0.8px;">
                  Account Approved &bull; Partner Welcome
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 14px 0;font-size:15px;font-weight:700;color:#111827;">
                  ${escapedGreeting}
                </p>
                <p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#374151;">
                  Congratulations and a warm welcome to <strong>Etukas</strong>! We are pleased to inform you that your seller registration request has been approved.
                </p>
                <p style="margin:0 0 18px 0;font-size:14px;line-height:1.65;color:#374151;">
                  Thank you for partnering with <strong>etukas.com</strong>. We are excited to work with you to connect your business with local buyers looking for reliable building and construction materials.
                </p>

                ${accountSummaryHtml}

                <p style="margin:0 0 20px 0;font-size:14px;line-height:1.65;color:#374151;">
                  You can now log in to your Seller Dashboard on <strong>etukas.com</strong> to complete your store details, add your products and pricing, and start receiving orders. If you need any assistance getting your catalog set up, please feel free to reach out using the <a href="https://www.etukas.com/partner-hub" style="color:#dc2626;font-weight:700;text-decoration:none;">Partner Support option in Partner Hub</a>, and our team will be glad to help.
                </p>

                <div style="margin:0 0 22px 0;text-align:left;">
                  <a href="https://www.etukas.com/partner-dashboard" style="display:inline-block;background-color:#dc2626;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:10px;">
                    Log in to Seller Dashboard &rarr;
                  </a>
                </div>

                <p style="margin:0 0 16px 0;font-size:14px;line-height:1.65;color:#111827;font-weight:600;">
                  Wishing you great success and steady growth with Etukas!
                </p>

                <p style="margin:0;font-size:14px;line-height:1.6;color:#4b5563;">
                  Best regards,<br />
                  <strong style="color:#111827;">Etukas Support Team.</strong>
                </p>
              </td>
            </tr>
            <tr>
              <td style="background-color:#f9fafb;padding:16px 28px;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;text-align:center;">
                &copy; ${new Date().getFullYear()} Etukas Partner Network. Online marketplace for building materials.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    greeting,
    "",
    "Congratulations and a warm welcome to Etukas! We are pleased to inform you that your seller registration request has been approved.",
    "",
    "Thank you for partnering with etukas.com. We are excited to work with you to connect your business with local buyers looking for reliable building and construction materials.",
    partnerId || businessName ? "" : null,
    partnerId ? `Partner ID: ${partnerId}` : null,
    businessName ? `Business Name: ${businessName}` : null,
    "",
    "You can now log in to your Seller Dashboard on etukas.com (https://www.etukas.com/partner-dashboard) to complete your store details, add your products and pricing, and start receiving orders. If you need any assistance getting your catalog set up, please feel free to reach out using the Partner Support option in Partner Hub (https://www.etukas.com/partner-hub), and our team will be glad to help.",
    "",
    "Wishing you great success and steady growth with Etukas!",
    "",
    "Best regards,",
    "Etukas Support Team."
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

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
  },

  async sendPartnerWelcomeEmail(params: SendPartnerWelcomeEmailParams): Promise<void> {
    if (env.NODE_ENV === "test") {
      return;
    }
    const transporter = getTransporter();
    const { subject, html, text } = buildPartnerWelcomeEmailContent(params);
    await transporter.sendMail({
      from: `"${env.SENDER_NAME}" <${env.SENDER_EMAIL}>`,
      to: params.to,
      subject,
      html,
      text
    });
  },

  async sendPartnerApprovalEmail(params: SendPartnerApprovalEmailParams): Promise<void> {
    if (env.NODE_ENV === "test") {
      return;
    }
    const transporter = getTransporter();
    const { subject, html, text } = buildPartnerApprovalEmailContent(params);
    await transporter.sendMail({
      from: `"${env.SENDER_NAME}" <${env.SENDER_EMAIL}>`,
      to: params.to,
      subject,
      html,
      text
    });
  }
};
