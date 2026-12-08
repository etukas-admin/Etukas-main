import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { OtpPurpose, OtpRole } from "@etukas/shared";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { HttpError } from "../../utils/http.js";

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_VERIFICATION_TOKEN_TTL = "15m";

export function normalizeOtpEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashEmailOtp(email: string, role: OtpRole, purpose: OtpPurpose, otp: string): string {
  return crypto
    .createHmac("sha256", env.JWT_REFRESH_SECRET)
    .update(`${normalizeOtpEmail(email)}:${role}:${purpose}:${otp}`)
    .digest("hex");
}

export function verifyHashedOtp(expectedHash: string, candidateHash: string): boolean {
  const expectedBuf = Buffer.from(expectedHash, "hex");
  const candidateBuf = Buffer.from(candidateHash, "hex");
  if (expectedBuf.length === 0 || expectedBuf.length !== candidateBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

export function signOtpVerificationToken(params: {
  email: string;
  role: OtpRole;
  purpose: OtpPurpose;
}): string {
  return jwt.sign(
    {
      sub: normalizeOtpEmail(params.email),
      role: params.role,
      purpose: params.purpose,
      tokenType: "email_otp_verified"
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: OTP_VERIFICATION_TOKEN_TTL }
  );
}

export function verifyOtpVerificationToken(
  token: string,
  expected: { email: string; role: OtpRole; purpose: OtpPurpose }
): void {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub?: string;
      role?: string;
      purpose?: string;
      tokenType?: string;
    };

    if (
      payload.tokenType !== "email_otp_verified" ||
      payload.sub !== normalizeOtpEmail(expected.email) ||
      payload.role !== expected.role ||
      payload.purpose !== expected.purpose
    ) {
      throw new HttpError(400, "INVALID_VERIFICATION_TOKEN", "Invalid or mismatched email verification token.");
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "INVALID_VERIFICATION_TOKEN", "Email verification session has expired. Please verify your email again.");
  }
}

export async function assertVerifiedEmailOtp(params: {
  email: string;
  role: OtpRole;
  purpose: OtpPurpose;
  verificationToken?: string;
}): Promise<void> {
  const normalizedEmail = normalizeOtpEmail(params.email);

  if (params.verificationToken) {
    verifyOtpVerificationToken(params.verificationToken, {
      email: normalizedEmail,
      role: params.role,
      purpose: params.purpose
    });
  }

  const record = await prisma.emailOtp.findUnique({
    where: {
      email_role_purpose: {
        email: normalizedEmail,
        role: params.role,
        purpose: params.purpose
      }
    }
  });

  if (!record || !record.isVerified || record.expiresAt <= new Date()) {
    throw new HttpError(
      400,
      "EMAIL_NOT_VERIFIED",
      "Please verify your email address with a valid OTP before continuing."
    );
  }
}

export async function consumeEmailOtp(email: string, role: OtpRole, purpose: OtpPurpose): Promise<void> {
  await prisma.emailOtp.deleteMany({
    where: {
      email: normalizeOtpEmail(email),
      role,
      purpose
    }
  });
}
