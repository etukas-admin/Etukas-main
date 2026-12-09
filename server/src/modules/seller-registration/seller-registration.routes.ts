import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { Router } from "express";
import sharp from "sharp";
import { sellerRegStep1Schema, sellerRegStep2Schema } from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { optionalAuth, signOnboardingToken, verifyOnboardingToken } from "../../middleware/auth.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import { AdminNotificationType } from "@prisma/client";
import { emailService } from "../../services/email.service.js";
import { assertVerifiedEmailOtp, normalizeOtpEmail } from "../auth/otp.service.js";

export const sellerRegistrationRouter = Router();

// ---------- helpers ----------

function generateSellerId(): string {
  // SEA + 5 digits, e.g. SEA01234
  const num = crypto.randomInt(10000, 99999);
  return `SEA${num}`;
}

function generatePassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$";
  let password = "";
  for (let i = 0; i < 10; i++) {
    password += chars[crypto.randomInt(chars.length)];
  }
  return password;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base);
  let attempt = 0;
  while (true) {
    const candidate = attempt === 0 ? slug : `${slug}-${attempt}`;
    const exists = await prisma.store.findUnique({ where: { slug: candidate } });
    if (!exists) return candidate;
    attempt++;
  }
}

async function compressImage(base64: string): Promise<Buffer> {
  // Strip data URL prefix if present
  const raw = base64.replace(/^data:image\/\w+;base64,/, "");
  const buffer = Buffer.from(raw, "base64");

  // Resize to max 800px wide, convert to JPEG at 70% quality
  return sharp(buffer)
    .resize({ width: 800, height: 800, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 70 })
    .toBuffer();
}

// ---------- Step 1: Contact info → immediately store mobile ----------

sellerRegistrationRouter.post("/step1", optionalAuth, async (req, res, next) => {
  try {
    const input = sellerRegStep1Schema.parse(req.body);
    const normalizedEmail = normalizeOtpEmail(input.email);

    // Check if mobile or email is already registered
    const existingUser = await prisma.user.findUnique({ where: { mobile: input.mobile } });
    const existingEmail = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (existingEmail && (!existingUser || existingEmail.id !== existingUser.id)) {
      throw new HttpError(409, "EMAIL_TAKEN", "This email is already registered with an existing account.");
    }

    if (existingUser) {
      if (existingUser.roles.includes("ADMIN") || req.user?.id !== existingUser.id) {
        throw new HttpError(
          409,
          "ACCOUNT_ALREADY_EXISTS",
          "An account with this mobile number or email already exists. Please sign in first."
        );
      }

      // Authenticated user continuing their own incomplete seller onboarding
      const existingProfile = await prisma.sellerProfile.findUnique({ where: { userId: existingUser.id } });
      if (existingProfile) {
        return sendOk(res, {
          userId: existingUser.id,
          registrationToken:
            existingProfile.registrationStep < 2 ? signOnboardingToken(existingUser.id) : undefined,
          sellerId: existingProfile.sellerId,
          registrationStep: existingProfile.registrationStep,
          message: "Seller profile already exists. Please continue to business details."
        });
      }
    }

    // New partner registration requires verified Email OTP and a user-chosen password
    let passwordHash: string | undefined;
    if (!existingUser) {
      if (!input.password || input.password.length < 8) {
        throw new HttpError(400, "PASSWORD_REQUIRED", "Password must be at least 8 characters.");
      }
      await assertVerifiedEmailOtp({
        email: normalizedEmail,
        role: "partner",
        purpose: "registration",
        verificationToken: input.verificationToken
      });
      passwordHash = await bcrypt.hash(input.password, 12);
    }

    // Generate unique seller ID
    let sellerId = generateSellerId();
    while (await prisma.sellerProfile.findUnique({ where: { sellerId } })) {
      sellerId = generateSellerId();
    }

    // Create user + seller profile in a transaction and consume the used OTP
    const result = await prisma.$transaction(async (tx) => {
      let user = existingUser;

      if (!user) {
        user = await tx.user.create({
          data: {
            name: input.contactPerson,
            email: normalizedEmail,
            mobile: input.mobile,
            passwordHash: passwordHash!,
            roles: ["SELLER"]
          }
        });
      } else {
        // Add SELLER role if not already present
        const roles = existingUser!.roles;
        if (!roles.includes("SELLER")) {
          await tx.user.update({
            where: { id: user.id },
            data: { roles: { push: "SELLER" } }
          });
        }
      }

      const profile = await tx.sellerProfile.create({
        data: {
          sellerId,
          userId: user.id,
          contactPerson: input.contactPerson,
          registrationStep: 1
        }
      });

      if (!existingUser) {
        await tx.emailOtp.deleteMany({
          where: { email: normalizedEmail, role: "partner", purpose: "registration" }
        });
      }

      return { userId: user.id, sellerId: profile.sellerId, email: user.email };
    });

    const registrationToken = signOnboardingToken(result.userId);

    return sendCreated(res, {
      userId: result.userId,
      registrationToken,
      sellerId: result.sellerId,
      email: result.email,
      registrationStep: 1,
      message: "Contact information saved. Please continue to business details."
    });
  } catch (error) {
    next(error);
  }
});

// ---------- Step 2: Business details + store + location + image ----------

sellerRegistrationRouter.post("/step2", optionalAuth, async (req, res, next) => {
  try {
    const { userId: _ignoredUserId, registrationToken, ...body } = req.body ?? {};
    const verifiedUserId =
      typeof registrationToken === "string" && registrationToken.trim()
        ? verifyOnboardingToken(registrationToken.trim())
        : req.user?.id;

    if (!verifiedUserId) {
      throw new HttpError(
        401,
        "REGISTRATION_AUTH_REQUIRED",
        "Valid registration session is required to complete step 2. Please restart step 1 or sign in."
      );
    }

    const input = sellerRegStep2Schema.parse(body);

    const profile = await prisma.sellerProfile.findFirst({ where: { userId: verifiedUserId } });
    if (!profile) throw new HttpError(404, "PROFILE_NOT_FOUND", "Complete step 1 first");
    if (profile.verificationStatus === "APPROVED" || profile.registrationStep >= 2) {
      throw new HttpError(409, "PROFILE_ALREADY_REGISTERED", "Seller onboarding has already been completed.");
    }

    // Compress store image if provided
    let storeImageUrl: string | null = null;
    if (input.storeImageBase64) {
      try {
        const compressed = await compressImage(input.storeImageBase64);
        // In production, upload to S3/GCS. For now, store as base64 data URL.
        storeImageUrl = `data:image/jpeg;base64,${compressed.toString("base64")}`;
      } catch {
        // Image processing failed, continue without it
        storeImageUrl = null;
      }
    }

    const slug = await uniqueSlug(input.storeName || input.businessName);

    const result = await prisma.$transaction(async (tx) => {
      // Update seller profile with business details
      const updatedProfile = await tx.sellerProfile.update({
        where: { id: profile.id },
        data: {
          businessName: input.businessName,
          businessType: input.businessType,
          gstin: input.gstin || null,
          registrationStep: 2,
          verificationStatus: "PENDING"
        }
      });

      // Create the store
      const store = await tx.store.create({
        data: {
          sellerProfileId: profile.id,
          name: input.storeName,
          slug,
          phone: input.storePhone,
          addressLine1: input.addressLine1,
          city: input.city,
          state: input.state,
          postalCode: input.postalCode,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          storeImageUrl,
          isActive: false // Needs admin approval first
        }
      });

      // Get user info for response
      const user = await tx.user.findUnique({
        where: { id: verifiedUserId },
        select: { email: true, name: true, mobile: true }
      });

      return { profile: updatedProfile, store, user };
    });

    try {
      await prisma.adminNotification.create({
        data: {
          type: AdminNotificationType.NEW_PARTNER,
          title: "New Partner Registered",
          body: `${result.profile.businessName} (${result.store.name}) registered from ${result.store.city}`,
          metadata: { sellerId: result.profile.sellerId, profileId: result.profile.id, businessName: result.profile.businessName }
        }
      });
    } catch {
      // Non-blocking notification
    }

    let welcomeEmailSent = false;
    if (result.user?.email && result.profile.sellerId) {
      try {
        await emailService.sendPartnerWelcomeEmail({
          to: result.user.email,
          partnerName: result.profile.contactPerson || result.user.name || "Partner",
          partnerId: result.profile.sellerId,
          businessName: result.profile.businessName,
          storeName: result.store.name,
          city: result.store.city,
          partnerType: "seller"
        });
        welcomeEmailSent = true;
      } catch (mailErr) {
        console.warn("[PartnerWelcomeEmail] Failed to send seller welcome email:", mailErr);
      }
    }

    return sendOk(res, {
      sellerId: result.profile.sellerId,
      businessName: result.profile.businessName,
      storeName: result.store.name,
      storeCity: result.store.city,
      email: result.user?.email,
      username: result.user?.email,
      registrationStep: 2,
      welcomeEmailSent,
      message: "Thank you for registration! Our team will connect with you shortly for verification."
    });
  } catch (error) {
    next(error);
  }
});

// ---------- Get registration status ----------

sellerRegistrationRouter.get("/status/:sellerId", async (req, res, next) => {
  try {
    const profile = await prisma.sellerProfile.findUnique({
      where: { sellerId: req.params.sellerId },
      include: {
        user: { select: { name: true, email: true, mobile: true } },
        stores: { select: { name: true, city: true, state: true, isActive: true } }
      }
    });
    if (!profile) throw new HttpError(404, "SELLER_NOT_FOUND", "Seller not found");
    return sendOk(res, profile);
  } catch (error) {
    next(error);
  }
});
