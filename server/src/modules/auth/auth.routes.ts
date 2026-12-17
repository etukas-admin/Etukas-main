import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema,
  type OtpRole
} from "@etukas/shared";
import { AdminNotificationType, Role } from "@prisma/client";
import { env } from "../../config/env.js";
import { prisma } from "../../config/prisma.js";
import { requireAuth, signAccessToken, signRefreshToken } from "../../middleware/auth.js";
import { clearAuthCookies, cookieOptions, issueCsrf, loginLimiter } from "../../middleware/security.js";
import { emailService } from "../../services/email.service.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import { cleanPhone, loadTechnicians, saveTechnicians } from "../technicians/technicians.routes.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  assertVerifiedEmailOtp,
  consumeEmailOtp,
  generateNumericOtp,
  hashEmailOtp,
  normalizeOtpEmail,
  signOtpVerificationToken,
  verifyHashedOtp
} from "./otp.service.js";

export const authRouter = Router();

const RESET_OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESET_OTP_MAX_ATTEMPTS = 5;

type PasswordResetChallenge = {
  otpHash: Buffer;
  expiresAt: number;
  attempts: number;
};

const passwordResetChallenges = new Map<string, PasswordResetChallenge>();

function hashOtp(otp: string): Buffer {
  return crypto.createHmac("sha256", env.JWT_REFRESH_SECRET).update(otp).digest();
}

async function lookupAccountByIdentifier(rawIdentifier: string) {
  const loginId = rawIdentifier.trim();
  const technicians = loadTechnicians();
  const techIndex = technicians.findIndex(
    (t) =>
      t.partnerId?.toLowerCase() === loginId.toLowerCase() ||
      t.email?.toLowerCase() === loginId.toLowerCase() ||
      (cleanPhone(loginId).length >= 10 && cleanPhone(t.mobile) === cleanPhone(loginId)) ||
      t.mobile === loginId
  );
  const tech = techIndex >= 0 ? technicians[techIndex] : null;

  let user: {
    id: string;
    name: string;
    email: string;
    mobile: string;
    passwordHash: string;
    roles: Role[];
    isActive: boolean;
    sellerProfile?: { sellerId: string | null } | null;
  } | null = null;
  let sellerId: string | undefined;

  try {
    // 1. By Partner / Seller ID
    const sellerProfile = await prisma.sellerProfile.findFirst({
      where: { sellerId: { equals: loginId, mode: "insensitive" } },
      include: { user: true }
    });
    if (sellerProfile?.user) {
      user = { ...sellerProfile.user, sellerProfile: { sellerId: sellerProfile.sellerId } };
      sellerId = sellerProfile.sellerId ?? undefined;
    }

    // 2. By mobile number
    if (!user && /^\+?\d{7,15}$/.test(loginId)) {
      user = await prisma.user.findFirst({
        where: { mobile: loginId },
        include: { sellerProfile: { select: { sellerId: true } } }
      });
      if (user?.sellerProfile?.sellerId) {
        sellerId = user.sellerProfile.sellerId;
      }
    }

    // 3. By email
    if (!user) {
      user = await prisma.user.findFirst({
        where: { email: { equals: loginId, mode: "insensitive" } },
        include: { sellerProfile: { select: { sellerId: true } } }
      });
      if (user?.sellerProfile?.sellerId) {
        sellerId = user.sellerProfile.sellerId;
      }
    }

    // 4. If user entered a Technician Partner ID, resolve their linked DB account if one exists
    if (!user && tech) {
      user = await prisma.user.findFirst({
        where: {
          OR: [
            { email: { equals: tech.email, mode: "insensitive" } },
            { mobile: tech.mobile }
          ]
        },
        include: { sellerProfile: { select: { sellerId: true } } }
      });
      if (user?.sellerProfile?.sellerId) {
        sellerId = user.sellerProfile.sellerId;
      }
    }
  } catch (dbErr) {
    console.warn("Database lookup error during auth:", dbErr);
  }

  return { user, sellerId, tech, techIndex, technicians };
}

/**
 * Generates and stores a 6-digit OTP challenge for non-admin accounts.
 * Never expose the returned OTP in HTTP responses; exported for server-side/testing hooks only.
 */
export async function createPasswordResetChallenge(identifier: string): Promise<string | null> {
  // Prune expired challenges
  const now = Date.now();
  for (const [k, v] of passwordResetChallenges.entries()) {
    if (v.expiresAt <= now) passwordResetChallenges.delete(k);
  }

  const { user, tech } = await lookupAccountByIdentifier(identifier);
  if (user?.roles.includes(Role.ADMIN)) {
    return null;
  }
  if (!user && !tech) {
    return null;
  }

  const key = user ? `user:${user.id}` : `tech:${tech!.id}`;
  const otp = crypto.randomInt(100000, 1000000).toString();
  passwordResetChallenges.set(key, {
    otpHash: hashOtp(otp),
    expiresAt: now + RESET_OTP_TTL_MS,
    attempts: 0
  });
  return otp;
}

authRouter.get("/csrf", (_req, res) => {
  return sendOk(res, { csrfToken: issueCsrf(res) });
});

async function findAccountForOtp(email: string, role: OtpRole) {
  const normalizedEmail = normalizeOtpEmail(email);
  const user = await prisma.user.findFirst({
    where: { email: { equals: normalizedEmail, mode: "insensitive" } },
    include: {
      customerProfile: { select: { id: true } },
      sellerProfile: { select: { id: true, sellerId: true } }
    }
  });

  const technicians = role === "partner" ? loadTechnicians() : [];
  const techIndex =
    role === "partner"
      ? technicians.findIndex((t) => t.email?.toLowerCase() === normalizedEmail)
      : -1;
  const tech = techIndex >= 0 ? technicians[techIndex] : null;

  const isCustomerAccount = Boolean(
    user && (user.roles.includes(Role.CUSTOMER) || user.customerProfile)
  );
  const isPartnerAccount = Boolean(
    (user &&
      (user.roles.includes(Role.SELLER) ||
        user.roles.includes(Role.MANUFACTURER) ||
        user.sellerProfile)) ||
      tech
  );
  const isAdminAccount = Boolean(user?.roles.includes(Role.ADMIN));

  return {
    user,
    tech,
    techIndex,
    technicians,
    isCustomerAccount,
    isPartnerAccount,
    isAdminAccount
  };
}

authRouter.post("/send-otp", async (req, res, next) => {
  try {
    const input = sendOtpSchema.parse(req.body);
    const email = normalizeOtpEmail(input.email);
    const { role, purpose } = input;

    const { user, tech, isCustomerAccount, isPartnerAccount, isAdminAccount } =
      await findAccountForOtp(email, role);

    if (purpose === "registration") {
      if (user || (role === "partner" && tech)) {
        throw new HttpError(
          400,
          "EMAIL_ALREADY_REGISTERED",
          "Email is already registered. Please log in."
        );
      }
    } else {
      if (isAdminAccount) {
        throw new HttpError(
          403,
          "ADMIN_PASSWORD_RESET_DISABLED",
          "Administrator passwords must be reset by an authorized operator."
        );
      }
      if ((role === "customer" && !isCustomerAccount) || (role === "partner" && !isPartnerAccount)) {
        throw new HttpError(404, "ACCOUNT_NOT_FOUND", "No account found with this email.");
      }
    }

    const existing = await prisma.emailOtp.findUnique({
      where: {
        email_role_purpose: { email, role, purpose }
      }
    });

    if (existing) {
      const elapsedMs = Date.now() - existing.createdAt.getTime();
      if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000)
        );
        res.setHeader("Retry-After", String(retryAfterSeconds));
        throw new HttpError(
          429,
          "OTP_RATE_LIMITED",
          `Please wait ${retryAfterSeconds} seconds before requesting a new OTP.`,
          { retryAfterSeconds }
        );
      }
    }

    const otp = generateNumericOtp();
    const otpHash = hashEmailOtp(email, role, purpose, otp);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

    await prisma.emailOtp.upsert({
      where: {
        email_role_purpose: { email, role, purpose }
      },
      create: {
        email,
        role,
        purpose,
        otpHash,
        expiresAt,
        isVerified: false,
        attempts: 0,
        createdAt: now
      },
      update: {
        otpHash,
        expiresAt,
        isVerified: false,
        attempts: 0,
        createdAt: now
      }
    });

    try {
      await emailService.sendOtpEmail({ to: email, otp, role, purpose });
    } catch (mailErr) {
      await prisma.emailOtp
        .deleteMany({ where: { email, role, purpose } })
        .catch(() => {});
      console.error("[EmailOTP] Failed to send OTP email:", mailErr);
      if (mailErr instanceof HttpError) throw mailErr;
      throw new HttpError(
        502,
        "EMAIL_DELIVERY_FAILED",
        "Unable to send verification email. Please verify your email address and try again."
      );
    }

    return sendOk(res, {
      message: "A 6-digit verification code has been sent to your email.",
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      resendAfterSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000)
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/verify-otp", async (req, res, next) => {
  try {
    const input = verifyOtpSchema.parse(req.body);
    const email = normalizeOtpEmail(input.email);
    const { role, purpose, otp } = input;

    const record = await prisma.emailOtp.findUnique({
      where: {
        email_role_purpose: { email, role, purpose }
      }
    });

    if (!record) {
      throw new HttpError(
        400,
        "OTP_NOT_FOUND",
        "No active verification code found. Please request a new OTP."
      );
    }

    if (record.expiresAt <= new Date()) {
      await prisma.emailOtp.deleteMany({ where: { id: record.id } }).catch(() => {});
      throw new HttpError(
        400,
        "OTP_EXPIRED",
        "Verification code has expired. Please request a new OTP."
      );
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      throw new HttpError(
        429,
        "OTP_MAX_ATTEMPTS",
        "Maximum verification attempts exceeded. Please request a new OTP."
      );
    }

    const candidateHash = hashEmailOtp(email, role, purpose, otp);
    if (!verifyHashedOtp(record.otpHash, candidateHash)) {
      const updated = await prisma.emailOtp.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } }
      });
      const remainingAttempts = Math.max(0, OTP_MAX_ATTEMPTS - updated.attempts);
      throw new HttpError(
        400,
        "INVALID_OTP",
        remainingAttempts > 0
          ? `Invalid OTP. ${remainingAttempts} attempt(s) remaining.`
          : "Maximum verification attempts exceeded. Please request a new OTP.",
        { remainingAttempts }
      );
    }

    const extendedExpiry = new Date(Math.max(record.expiresAt.getTime(), Date.now() + OTP_TTL_MS));
    await prisma.emailOtp.update({
      where: { id: record.id },
      data: { isVerified: true, expiresAt: extendedExpiry }
    });

    const verificationToken = signOtpVerificationToken({ email, role, purpose });
    return sendOk(res, {
      verified: true,
      verificationToken,
      message: "Email verified successfully."
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/register", async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    if (input.role === Role.ADMIN) {
      throw new HttpError(403, "FORBIDDEN", "Administrator accounts cannot be self-registered.");
    }

    const email = normalizeOtpEmail(input.email);
    const otpRole: OtpRole =
      input.role === Role.SELLER || input.role === Role.MANUFACTURER ? "partner" : "customer";

    await assertVerifiedEmailOtp({
      email,
      role: otpRole,
      purpose: "registration",
      verificationToken: input.verificationToken
    });

    const existingEmailUser = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true }
    });
    if (existingEmailUser) {
      throw new HttpError(400, "EMAIL_ALREADY_REGISTERED", "Email is already registered. Please log in.");
    }

    const existingMobileUser = await prisma.user.findUnique({
      where: { mobile: input.mobile },
      select: { id: true }
    });
    if (existingMobileUser) {
      throw new HttpError(409, "MOBILE_ALREADY_REGISTERED", "Mobile number is already registered.");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const loc = input.deliveryLocation;
    const customerProfileCreateData = loc
      ? {
          locationLabel: loc.label ?? null,
          city: loc.city ?? null,
          district: loc.district ?? null,
          state: loc.state ?? null,
          postalCode: loc.postalCode ?? null,
          latitude: loc.latitude !== undefined ? loc.latitude : null,
          longitude: loc.longitude !== undefined ? loc.longitude : null,
          lastActiveAt: new Date()
        }
      : { lastActiveAt: new Date() };

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: input.name,
          email,
          mobile: input.mobile,
          passwordHash,
          roles: [otpRole === "partner" ? input.role : Role.CUSTOMER],
          ...(otpRole === "partner"
            ? { sellerProfile: { create: { contactPerson: input.name } } }
            : { customerProfile: { create: customerProfileCreateData } })
        },
        select: { id: true, name: true, email: true, mobile: true, roles: true }
      });

      await tx.emailOtp.deleteMany({
        where: { email, role: otpRole, purpose: "registration" }
      });

      return created;
    });

    if (otpRole === "customer") {
      const citySuffix = loc?.city ? ` from ${loc.city}${loc.state ? `, ${loc.state}` : ""}` : "";
      void prisma.adminNotification
        .create({
          data: {
            type: AdminNotificationType.NEW_CUSTOMER,
            title: "New Customer Signed Up",
            body: `${user.name} (${user.mobile})${citySuffix} joined Etukas.`,
            metadata: {
              customerId: user.id,
              email: user.email,
              mobile: user.mobile,
              city: loc?.city ?? null
            }
          }
        })
        .catch(() => {});
    }

    const csrfToken = issueCsrf(res);
    return sendCreated(res, { ...user, csrfToken });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const loginId = (input.identifier || input.email || "").trim();
    const isPartnerPortal = input.portal === "partner";
    const missingIdMsg = isPartnerPortal
      ? "Partner ID, email, or mobile number is required"
      : "Email or mobile number is required";
    const invalidCredsMsg = isPartnerPortal
      ? "Invalid Partner ID, email, or password"
      : "Invalid email, mobile number, or password";

    if (!loginId) {
      throw new HttpError(400, "MISSING_IDENTIFIER", missingIdMsg);
    }

    const { user, sellerId, tech, techIndex, technicians } = await lookupAccountByIdentifier(loginId);

    // 1. Primary path: Database user exists — NEVER allow file-store technician records to bypass DB passwordHash
    if (user) {
      if (!user.isActive) {
        throw new HttpError(401, "INVALID_CREDENTIALS", invalidCredsMsg);
      }

      const valid = await bcrypt.compare(input.password, user.passwordHash);
      if (!valid) {
        throw new HttpError(401, "INVALID_CREDENTIALS", invalidCredsMsg);
      }

      const authUser = { id: user.id, email: user.email, roles: user.roles };
      const accessToken = signAccessToken(authUser);
      const refreshToken = signRefreshToken(authUser);

      try {
        await prisma.user.update({
          where: { id: user.id },
          data: { refreshTokenHash: await bcrypt.hash(refreshToken, 12) }
        });
      } catch {
        // Non-blocking
      }

      res.cookie("etukas_refresh", refreshToken, cookieOptions(30 * 24 * 60 * 60 * 1000));
      res.cookie("etukas_access", accessToken, cookieOptions(7 * 24 * 60 * 60 * 1000));
      const csrfToken = issueCsrf(res);

      return sendOk(res, {
        accessToken,
        csrfToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          roles: user.roles,
          sellerId: sellerId || (!user.roles.includes(Role.ADMIN) ? tech?.partnerId : undefined)
        }
      });
    }

    // 2. File-only technician fallback (only when no DB user owns this email/mobile, strictly SELLER role)
    if (tech && tech.passwordHash) {
      const isPasswordValid = await bcrypt.compare(input.password, tech.passwordHash);
      if (isPasswordValid) {
        const authUser = { id: tech.id, email: tech.email, roles: [Role.SELLER] };
        const accessToken = signAccessToken(authUser);
        const refreshToken = signRefreshToken(authUser);

        technicians[techIndex] = {
          ...tech,
          refreshTokenHash: await bcrypt.hash(refreshToken, 12),
          tempPassword: undefined
        };
        saveTechnicians(technicians);

        res.cookie("etukas_refresh", refreshToken, cookieOptions(30 * 24 * 60 * 60 * 1000));
        res.cookie("etukas_access", accessToken, cookieOptions(7 * 24 * 60 * 60 * 1000));
        const csrfToken = issueCsrf(res);

        return sendOk(res, {
          accessToken,
          csrfToken,
          user: {
            id: tech.id,
            name: tech.name,
            email: tech.email,
            mobile: tech.mobile,
            roles: [Role.SELLER],
            sellerId: tech.partnerId
          }
        });
      }
    }

    throw new HttpError(401, "INVALID_CREDENTIALS", invalidCredsMsg);
  } catch (error) {
    next(error);
  }
});

authRouter.post("/forgot-password", loginLimiter, async (req, res, next) => {
  try {
    const input = forgotPasswordSchema.parse(req.body);
    const otp = await createPasswordResetChallenge(input.identifier);

    if (otp && env.NODE_ENV === "development") {
      console.info(`[DEV PASSWORD RESET] Verification code for ${input.identifier}: ${otp}`);
    }

    return sendOk(res, {
      message:
        "If an eligible account matches that identifier, a 6-digit verification code has been sent."
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/reset-password", loginLimiter, async (req, res, next) => {
  try {
    const input = resetPasswordSchema.parse(req.body);

    // Primary Email OTP verified flow ({ email, role, newPassword, verificationToken? })
    if (input.email && input.role) {
      const email = normalizeOtpEmail(input.email);
      await assertVerifiedEmailOtp({
        email,
        role: input.role,
        purpose: "forgot_password",
        verificationToken: input.verificationToken
      });

      const {
        user,
        tech,
        techIndex,
        technicians,
        isCustomerAccount,
        isPartnerAccount,
        isAdminAccount
      } = await findAccountForOtp(email, input.role);

      if (isAdminAccount) {
        throw new HttpError(
          403,
          "ADMIN_PASSWORD_RESET_DISABLED",
          "Administrator passwords must be reset by an authorized operator."
        );
      }

      if (
        (input.role === "customer" && !isCustomerAccount) ||
        (input.role === "partner" && !isPartnerAccount)
      ) {
        throw new HttpError(404, "ACCOUNT_NOT_FOUND", "No account found with this email.");
      }

      const newHash = await bcrypt.hash(input.newPassword, 12);

      if (user) {
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash, refreshTokenHash: null }
        });
      }

      if (input.role === "partner" && tech) {
        const updatedTech = { ...tech, passwordHash: newHash };
        delete updatedTech.tempPassword;
        delete updatedTech.refreshTokenHash;
        technicians[techIndex] = updatedTech;
        saveTechnicians(technicians);
      }

      await consumeEmailOtp(email, input.role, "forgot_password");

      return sendOk(res, {
        message: "Password reset successful! You can now log in with your new password."
      });
    }

    // Legacy identifier-based reset flow (preserved for backward compatibility)
    const identifier = input.identifier!.trim();
    const { user, tech, techIndex, technicians } = await lookupAccountByIdentifier(identifier);

    if (user?.roles.includes(Role.ADMIN)) {
      throw new HttpError(
        403,
        "ADMIN_PASSWORD_RESET_DISABLED",
        "Administrator passwords must be reset by an authorized operator."
      );
    }

    if (!user && !tech) {
      throw new HttpError(
        400,
        "INVALID_RESET_CODE",
        "Invalid or expired verification code, or account not eligible for reset."
      );
    }

    // Verify ownership via currentPassword OR out-of-band 6-digit OTP
    if (input.currentPassword) {
      const existingHash = user ? user.passwordHash : tech?.passwordHash;
      if (!existingHash || !(await bcrypt.compare(input.currentPassword, existingHash))) {
        throw new HttpError(401, "INVALID_CREDENTIALS", "Current password is incorrect.");
      }
    } else if (input.otp) {
      const key = user ? `user:${user.id}` : `tech:${tech!.id}`;
      const challenge = passwordResetChallenges.get(key);
      if (!challenge || Date.now() > challenge.expiresAt || challenge.attempts >= RESET_OTP_MAX_ATTEMPTS) {
        passwordResetChallenges.delete(key);
        throw new HttpError(400, "INVALID_RESET_CODE", "Invalid or expired verification code.");
      }

      challenge.attempts += 1;
      const candidateHash = hashOtp(input.otp);
      const matches =
        candidateHash.length === challenge.otpHash.length &&
        crypto.timingSafeEqual(candidateHash, challenge.otpHash);

      if (!matches) {
        if (challenge.attempts >= RESET_OTP_MAX_ATTEMPTS) {
          passwordResetChallenges.delete(key);
        }
        throw new HttpError(400, "INVALID_RESET_CODE", "Invalid or expired verification code.");
      }

      passwordResetChallenges.delete(key);
    } else {
      throw new HttpError(400, "VERIFICATION_REQUIRED", "Verification code or current password is required.");
    }

    const newHash = await bcrypt.hash(input.newPassword, 12);

    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash, refreshTokenHash: null }
      });
    }

    if (tech && (!user || tech.email.toLowerCase() === user.email.toLowerCase())) {
      const updatedTech = { ...tech, passwordHash: newHash };
      delete updatedTech.tempPassword;
      delete updatedTech.refreshTokenHash;
      technicians[techIndex] = updatedTech;
      saveTechnicians(technicians);
    }

    return sendOk(res, {
      message: "Password reset successful! You can now log in with your new password."
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const input = changePasswordSchema.parse(req.body);
    const userId = req.user!.id;
    const emailLower = (req.user?.email || "").trim().toLowerCase();

    let user = null;
    try {
      user = await prisma.user.findUnique({ where: { id: userId } });
    } catch {
      user = null;
    }

    if (user?.roles.includes(Role.ADMIN)) {
      throw new HttpError(
        403,
        "ADMIN_PASSWORD_RESET_DISABLED",
        "Administrator passwords must be changed by an authorized operator."
      );
    }

    const technicians = loadTechnicians();
    const techIndex = technicians.findIndex(
      (t) =>
        t.id === userId ||
        (emailLower && t.email.toLowerCase() === emailLower)
    );
    const tech = techIndex >= 0 ? technicians[techIndex] : undefined;

    if (!user && !tech) {
      throw new HttpError(404, "ACCOUNT_NOT_FOUND", "Account not found");
    }

    const existingHash = user ? user.passwordHash : tech?.passwordHash;
    if (!existingHash || !(await bcrypt.compare(input.currentPassword, existingHash))) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "Current password is incorrect.");
    }

    const newHash = await bcrypt.hash(input.newPassword, 12);

    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash }
      });
    }

    if (tech && (!user || tech.email.toLowerCase() === user.email.toLowerCase())) {
      const updatedTech = { ...tech, passwordHash: newHash };
      delete updatedTech.tempPassword;
      technicians[techIndex] = updatedTech;
      saveTechnicians(technicians);
    }

    return sendOk(res, { message: "Password updated successfully." });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/refresh", async (req, res, next) => {
  try {
    const token = req.cookies?.etukas_refresh;
    if (!token) throw new HttpError(401, "UNAUTHENTICATED", "Refresh token missing");
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET) as { id: string };

    let user = null;
    try {
      user = await prisma.user.findUnique({ where: { id: payload.id } });
    } catch {
      // DB offline
    }

    if (user && user.isActive && user.refreshTokenHash && (await bcrypt.compare(token, user.refreshTokenHash))) {
      const authUser = { id: user.id, email: user.email, roles: user.roles };
      const accessToken = signAccessToken(authUser);
      res.cookie("etukas_access", accessToken, cookieOptions(7 * 24 * 60 * 60 * 1000));
      return sendOk(res, { accessToken, csrfToken: issueCsrf(res) });
    }

    // Check file-backed technician (must match stored refreshTokenHash)
    if (typeof payload.id === "string" && payload.id.startsWith("tech-")) {
      const tech = loadTechnicians().find((t) => t.id === payload.id);
      if (tech?.refreshTokenHash && (await bcrypt.compare(token, tech.refreshTokenHash))) {
        const authUser = { id: tech.id, email: tech.email, roles: [Role.SELLER] };
        const accessToken = signAccessToken(authUser);
        res.cookie("etukas_access", accessToken, cookieOptions(7 * 24 * 60 * 60 * 1000));
        return sendOk(res, { accessToken, csrfToken: issueCsrf(res) });
      }
    }

    throw new HttpError(401, "UNAUTHENTICATED", "Refresh token invalid");
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const header = req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : req.cookies?.etukas_access;
    if (token) {
      try {
        const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { id: string };
        if (payload.id.startsWith("tech-")) {
          const technicians = loadTechnicians();
          const idx = technicians.findIndex((t) => t.id === payload.id);
          if (idx >= 0) {
            const copy = { ...technicians[idx] };
            delete copy.refreshTokenHash;
            technicians[idx] = copy;
            saveTechnicians(technicians);
          }
        } else {
          await prisma.user.update({ where: { id: payload.id }, data: { refreshTokenHash: null } }).catch(() => {});
        }
      } catch {}
    }
    clearAuthCookies(res);
    return sendOk(res, { message: "Logged out successfully" });
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    let user = null;
    try {
      user = await prisma.user.findUnique({
        where: { id: req.user!.id },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          roles: true,
          sellerProfile: { select: { verificationStatus: true, businessName: true, sellerId: true } }
        }
      });
    } catch {
      // DB offline
    }

    const tech = loadTechnicians().find(
      (t) =>
        t.id === req.user!.id ||
        (user?.email && t.email.toLowerCase() === user.email.toLowerCase()) ||
        (req.user?.email && t.email.toLowerCase() === req.user.email.toLowerCase())
    );

    if (user && tech) {
      const isApproved =
        user.sellerProfile?.verificationStatus === "APPROVED" ||
        tech.verificationStatus === "APPROVED";
      const resolvedStatus = isApproved
        ? "APPROVED"
        : tech.verificationStatus === "REJECTED" || user.sellerProfile?.verificationStatus === "REJECTED"
        ? "REJECTED"
        : "PENDING";

      return sendOk(res, {
        ...user,
        sellerProfile: {
          verificationStatus: resolvedStatus,
          businessName: user.sellerProfile?.businessName || tech.businessName,
          sellerId: user.sellerProfile?.sellerId || tech.partnerId
        }
      });
    }

    if (!user && tech) {
      return sendOk(res, {
        id: tech.id,
        name: tech.name,
        email: tech.email,
        mobile: tech.mobile,
        roles: [Role.SELLER],
        sellerProfile: {
          verificationStatus: tech.verificationStatus || "PENDING",
          businessName: tech.businessName,
          sellerId: tech.partnerId
        }
      });
    }

    return sendOk(res, user);
  } catch (error) {
    next(error);
  }
});

authRouter.patch("/me", requireAuth, async (req, res, next) => {
  try {
    const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const rawMobile = typeof req.body?.mobile === "string" ? req.body.mobile.trim() : undefined;

    if (!rawName || rawName.length < 2) {
      throw new HttpError(400, "INVALID_NAME", "Name must be at least 2 characters");
    }

    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        name: rawName,
        ...(rawMobile ? { mobile: rawMobile } : {})
      },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        roles: true
      }
    });

    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});
