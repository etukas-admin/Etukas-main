import { emailService } from "../../services/email.service.js";
import {
  loadOrders,
  mapDbOrderToRecord,
  normalizeDeliveryStatus,
  ORDER_DB_INCLUDE,
  updateOrderTracking,
  type OrderRecord
} from "../orders/orders.routes.js";
import {
  AD_BANNER_ALLOWED_MIME_TYPES,
  AD_BANNER_MAX_BYTES,
  AD_BANNER_MAX_KB,
  AD_BANNER_MAX_LINK_LENGTH,
  AD_BANNER_MAX_NICKNAME_LENGTH,
  AD_BANNER_MAX_SECTION,
  AD_BANNER_MAX_SLOTS,
  AD_BANNER_MAX_TITLE_LENGTH,
  AD_BANNER_MIN_SECTION,
  AD_BANNER_MIN_SLOT,
  AD_BANNER_PAGE_KEYS,
  AD_BANNER_RECOMMENDED_WIDTH,
  DEFAULT_AD_BANNER_PAGE_KEY,
  isValidAdBannerSectionForPage,
  orderTrackingUpdateSchema,
  sanitizeAdBannerLink,
  type AdBannerAllowedMimeType
} from "@etukas/shared";
import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { Router } from "express";
import { Role, VerificationStatus, OrderStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { HttpError, sendOk } from "../../utils/http.js";
import { adminAnalyticsRouter } from "../analytics/analytics.routes.js";
import { adminRankingRouter } from "../ranking/ranking.routes.js";
import { adminFeedbackRouter } from "../feedback/feedback.routes.js";

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole(Role.ADMIN));
adminRouter.use(adminAnalyticsRouter);
adminRouter.use(adminRankingRouter);
adminRouter.use(adminFeedbackRouter);

adminRouter.get("/dashboard", async (_req, res, next) => {
  try {
    const [users, customers, sellers, stores, orders, products] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({
        where: {
          OR: [{ roles: { has: Role.CUSTOMER } }, { customerProfile: { isNot: null } }],
          NOT: { roles: { has: Role.ADMIN } }
        }
      }),
      prisma.sellerProfile.count(),
      prisma.store.count(),
      prisma.order.count(),
      prisma.product.count()
    ]);
    return sendOk(res, { users, customers, sellers, stores, orders, products });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/sellers", async (_req, res, next) => {
  try {
    const sellers = await prisma.sellerProfile.findMany({
      include: {
        user: { select: { name: true, email: true, mobile: true } },
        technicianProfile: {
          select: {
            id: true,
            categories: true,
            primaryCategory: true,
            serviceRadiusKm: true,
            avgRating: true,
            reviewCount: true
          }
        },
        stores: {
          select: {
            id: true,
            name: true,
            phone: true,
            addressLine1: true,
            city: true,
            state: true,
            postalCode: true,
            latitude: true,
            longitude: true,
            isActive: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    const mapped = sellers.map((s) => ({
      ...s,
      businessType: s.technicianProfile ? "TECHNICIAN" : s.businessType
    }));

    return sendOk(res, mapped);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/banners", async (_req, res, next) => {
  try {
    const banners = await prisma.homepageBanner.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
    return sendOk(res, banners);
  } catch (error) {
    next(error);
  }
});

const AD_BANNER_ADMIN_SELECT = {
  id: true,
  pageKey: true,
  section: true,
  bannerNumber: true,
  nickname: true,
  title: true,
  linkUrl: true,
  imageUrl: true,
  contentType: true,
  sizeBytes: true,
  isCurrent: true,
  createdAt: true,
  updatedAt: true
} as const;

const AD_BANNER_ADMIN_LEGACY_SELECT = {
  id: true,
  section: true,
  bannerNumber: true,
  imageUrl: true,
  contentType: true,
  sizeBytes: true,
  isCurrent: true,
  createdAt: true,
  updatedAt: true
} as const;

function isMissingColumnError(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2022";
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

async function upgradeLegacyAdBannerUniqueIndex(): Promise<boolean> {
  const indexes = await prisma.$queryRaw<Array<{ indexdef: string }>>`
    SELECT indexdef
    FROM pg_indexes
    WHERE schemaname = current_schema()
      AND tablename = 'AdBannerImage'
      AND indexname = 'AdBannerImage_one_current_slot_idx'
  `;
  const hasLegacyGlobalIndex = indexes.some(
    (row) => typeof row.indexdef === "string" && !/pagekey/i.test(row.indexdef)
  );
  if (!hasLegacyGlobalIndex) {
    return false;
  }
  await prisma.$executeRawUnsafe(
    `DROP INDEX IF EXISTS "AdBannerImage_one_current_slot_idx"`
  );
  await prisma.$executeRawUnsafe(
    `CREATE UNIQUE INDEX IF NOT EXISTS "AdBannerImage_one_current_slot_idx" ON "AdBannerImage"("pageKey", "section", "bannerNumber") WHERE "isCurrent" = true`
  );
  return true;
}

adminRouter.get("/ad-banners", async (_req, res, next) => {
  try {
    try {
      const images = await prisma.adBannerImage.findMany({
        select: AD_BANNER_ADMIN_SELECT,
        orderBy: [
          { pageKey: "asc" },
          { section: "asc" },
          { bannerNumber: "asc" },
          { createdAt: "desc" }
        ]
      });
      return sendOk(res, images);
    } catch (error) {
      if (!isMissingColumnError(error)) {
        throw error;
      }
      const legacyImages = await prisma.adBannerImage.findMany({
        select: AD_BANNER_ADMIN_LEGACY_SELECT,
        orderBy: [{ section: "asc" }, { bannerNumber: "asc" }, { createdAt: "desc" }]
      });
      return sendOk(
        res,
        legacyImages.map((image) => ({
          ...image,
          pageKey: DEFAULT_AD_BANNER_PAGE_KEY,
          nickname: null,
          title: null,
          linkUrl: null
        }))
      );
    }
  } catch (error) {
    next(error);
  }
});

const adBannerImageSchema = z.object({
  pageKey: z.enum(AD_BANNER_PAGE_KEYS).default(DEFAULT_AD_BANNER_PAGE_KEY),
  section: z.number().int().min(AD_BANNER_MIN_SECTION).max(AD_BANNER_MAX_SECTION),
  bannerNumber: z.number().int().min(AD_BANNER_MIN_SLOT).max(AD_BANNER_MAX_SLOTS),
  contentType: z.enum(AD_BANNER_ALLOWED_MIME_TYPES),
  imageData: z.string().min(1),
  nickname: z.string().trim().max(AD_BANNER_MAX_NICKNAME_LENGTH).optional().nullable(),
  title: z.string().trim().max(AD_BANNER_MAX_TITLE_LENGTH).optional().nullable(),
  linkUrl: z.string().trim().max(AD_BANNER_MAX_LINK_LENGTH).optional().nullable()
});

const adBannerImageTypes = {
  "image/jpeg": { extension: ".jpg", signature: (bytes: Buffer) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: ".png", signature: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { extension: ".webp", signature: (bytes: Buffer) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" }
} as const;

async function ensureWebpAdBanner(
  buffer: Buffer,
  contentType: AdBannerAllowedMimeType
): Promise<{ buffer: Buffer; contentType: AdBannerAllowedMimeType }> {
  if (contentType === "image/webp") {
    return { buffer, contentType };
  }

  try {
    const { default: sharp } = await import("sharp");
    for (const quality of [82, 68]) {
      const converted = await sharp(buffer)
        .rotate()
        .resize({ width: AD_BANNER_RECOMMENDED_WIDTH, withoutEnlargement: true })
        .webp({ quality })
        .toBuffer();

      if (
        converted.length > 0 &&
        converted.length <= AD_BANNER_MAX_BYTES &&
        adBannerImageTypes["image/webp"].signature(converted)
      ) {
        return { buffer: converted, contentType: "image/webp" };
      }
    }
  } catch {
    // Keep original validated image if sharp cannot decode minimal/test buffers or fails in runtime.
  }

  return { buffer, contentType };
}

adminRouter.post("/ad-banners", async (req, res, next) => {
  try {
    const {
      pageKey,
      section,
      bannerNumber,
      contentType,
      imageData,
      nickname,
      title,
      linkUrl
    } = adBannerImageSchema.parse(req.body);

    if (!isValidAdBannerSectionForPage(pageKey, section)) {
      throw new HttpError(
        400,
        "INVALID_BANNER_SECTION",
        `Section ${section} is not supported for the "${pageKey}" page.`
      );
    }

    const trimmedLink = linkUrl?.trim() ?? "";
    const sanitizedLink = trimmedLink ? sanitizeAdBannerLink(trimmedLink) : null;
    if (trimmedLink && !sanitizedLink) {
      throw new HttpError(
        400,
        "INVALID_LINK_URL",
        "Target link must be a relative route starting with / or a valid https:// URL."
      );
    }
    const normalizedNickname = nickname?.trim() || null;
    const normalizedTitle = title?.trim() || null;

    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(imageData)) {
      throw new HttpError(400, "INVALID_IMAGE", "Upload a JPEG, PNG, or WebP image.");
    }
    const imageBuffer = Buffer.from(imageData, "base64");
    const imageType = adBannerImageTypes[contentType];
    if (
      imageBuffer.length === 0 ||
      imageBuffer.length > AD_BANNER_MAX_BYTES ||
      !imageType.signature(imageBuffer)
    ) {
      throw new HttpError(
        400,
        "INVALID_IMAGE",
        `The image is invalid or exceeds the ${AD_BANNER_MAX_KB} KB limit.`
      );
    }

    const storedImage = await ensureWebpAdBanner(imageBuffer, contentType);

    const createPageScopedBanner = () =>
      prisma.$transaction(async (tx) => {
        await tx.adBannerImage.updateMany({
          where: { pageKey, section, bannerNumber, isCurrent: true },
          data: { isCurrent: false }
        });
        return tx.adBannerImage.create({
          data: {
            pageKey,
            section,
            bannerNumber,
            nickname: normalizedNickname,
            title: normalizedTitle,
            linkUrl: sanitizedLink,
            imageUrl: null,
            imageData: storedImage.buffer,
            contentType: storedImage.contentType,
            sizeBytes: storedImage.buffer.length,
            isCurrent: true
          },
          select: AD_BANNER_ADMIN_SELECT
        });
      });

    let image;
    try {
      image = await createPageScopedBanner();
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        let upgraded = false;
        try {
          upgraded = await upgradeLegacyAdBannerUniqueIndex();
        } catch {
          throw new HttpError(
            503,
            "MIGRATION_REQUIRED",
            "Database index migration required so each category/page can independently use Banner 1–10. Run Prisma migrations and retry."
          );
        }
        if (upgraded) {
          image = await createPageScopedBanner();
        } else {
          throw error;
        }
      } else if (isMissingColumnError(error)) {
        if (pageKey !== DEFAULT_AD_BANNER_PAGE_KEY) {
          throw new HttpError(
            503,
            "MIGRATION_REQUIRED",
            "Database migration required before uploading banners for non-home pages. Run Prisma migrations and retry."
          );
        }
        const legacyImage = await prisma.$transaction(async (tx) => {
          await tx.adBannerImage.updateMany({
            where: { section, bannerNumber, isCurrent: true },
            data: { isCurrent: false }
          });
          return tx.adBannerImage.create({
            data: {
              section,
              bannerNumber,
              imageUrl: null,
              imageData: storedImage.buffer,
              contentType: storedImage.contentType,
              sizeBytes: storedImage.buffer.length,
              isCurrent: true
            },
            select: AD_BANNER_ADMIN_LEGACY_SELECT
          });
        });
        image = {
          ...legacyImage,
          pageKey: DEFAULT_AD_BANNER_PAGE_KEY,
          nickname: null,
          title: null,
          linkUrl: null
        };
      } else {
        throw error;
      }
    }

    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "AD_BANNER_IMAGE_UPLOADED", target: image.id }
    });
    return sendOk(res, image, 201);
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/ad-banners/:id", async (req, res, next) => {
  try {
    const image = await prisma.adBannerImage.findUnique({
      where: { id: req.params.id },
      select: { id: true, imageUrl: true }
    });
    if (!image) throw new HttpError(404, "AD_BANNER_NOT_FOUND", "Ad banner image not found.");
    if (image.imageUrl) await deleteHomepageBannerBlob(image.imageUrl);
    await prisma.adBannerImage.delete({ where: { id: image.id } });
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "AD_BANNER_IMAGE_DELETED", target: image.id }
    });
    return sendOk(res, { id: image.id });
  } catch (error) {
    next(error);
  }
});

const bannerInputSchema = z.object({
  eyebrow: z.string().trim().max(100).default(""),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(300).default(""),
  imageUrl: z.string().url(),
  mobileImageUrl: z.string().url().optional().nullable(),
  linkUrl: z.string().trim().max(1000).optional().nullable(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(true)
});

const imageTypes = {
  "image/jpeg": { extension: ".jpg", signature: (bytes: Buffer) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: ".png", signature: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  "image/webp": { extension: ".webp", signature: (bytes: Buffer) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" }
} as const;

const bannerImageInputSchema = z.object({
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  imageData: z.string().min(1)
});

async function deleteHomepageBannerBlob(imageUrl: string) {
  let hostname: string;
  try {
    hostname = new URL(imageUrl).hostname;
  } catch {
    return;
  }
  if (!hostname.endsWith(".blob.vercel-storage.com")) return;
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new HttpError(503, "BLOB_STORAGE_NOT_CONFIGURED", "Image storage is not configured on the backend.");
  await del(imageUrl, { token });
}

adminRouter.post("/banners/upload", async (req, res, next) => {
  try {
    const { contentType, imageData } = bannerImageInputSchema.parse(req.body);
    const imageType = imageTypes[contentType];
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(imageData)) {
      throw new HttpError(400, "INVALID_IMAGE", "Upload a JPEG, PNG, or WebP image.");
    }

    const imageBuffer = Buffer.from(imageData, "base64");
    if (imageBuffer.length === 0 || imageBuffer.length > 5 * 1024 * 1024 || !imageType.signature(imageBuffer)) {
      throw new HttpError(400, "INVALID_IMAGE", "The image is invalid or exceeds the 5 MB limit.");
    }

    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      throw new HttpError(503, "BLOB_STORAGE_NOT_CONFIGURED", "Image storage is not configured on the backend.");
    }

    const blob = await put(`homepage-banners/${randomUUID()}${imageType.extension}`, imageBuffer, {
      access: "public",
      addRandomSuffix: false,
      contentType,
      token
    });
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "HOMEPAGE_BANNER_IMAGE_UPLOADED", target: blob.url }
    });
    return sendOk(res, { url: blob.url }, 201);
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/banners", async (req, res, next) => {
  try {
    const input = bannerInputSchema.parse(req.body);
    const banner = await prisma.homepageBanner.create({ data: input });
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "HOMEPAGE_BANNER_CREATED", target: banner.id }
    });
    return sendOk(res, banner, 201);
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/banners/:id", async (req, res, next) => {
  try {
    const input = bannerInputSchema.partial().parse(req.body);
    const existing = await prisma.homepageBanner.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new HttpError(404, "BANNER_NOT_FOUND", "Homepage banner not found.");
    const banner = await prisma.homepageBanner.update({ where: { id: req.params.id }, data: input });
    if (input.imageUrl && input.imageUrl !== existing.imageUrl) await deleteHomepageBannerBlob(existing.imageUrl);
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "HOMEPAGE_BANNER_UPDATED", target: banner.id }
    });
    return sendOk(res, banner);
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/banners/:id", async (req, res, next) => {
  try {
    const banner = await prisma.homepageBanner.findUnique({ where: { id: req.params.id } });
    if (!banner) throw new HttpError(404, "BANNER_NOT_FOUND", "Homepage banner not found.");
    await deleteHomepageBannerBlob(banner.imageUrl);
    await prisma.homepageBanner.delete({ where: { id: banner.id } });
    await prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "HOMEPAGE_BANNER_DELETED", target: banner.id }
    });
    return sendOk(res, { id: banner.id });
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/seller-enquiries", async (_req, res, next) => {
  try {
    const enquiries = await prisma.sellerEnquiry.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        contactPerson: true,
        businessName: true,
        email: true,
        mobile: true,
        businessType: true,
        city: true,
        state: true,
        status: true,
        latitude: true,
        longitude: true,
        createdAt: true,
        updatedAt: true
      }
    });
    return sendOk(res, enquiries);
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/seller-enquiries/:id", async (req, res, next) => {
  try {
    const enquiry = await prisma.sellerEnquiry.findUnique({ where: { id: req.params.id } });
    if (!enquiry) throw new HttpError(404, "SELLER_ENQUIRY_NOT_FOUND", "Seller enquiry not found");
    return sendOk(res, enquiry);
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/sellers/:id/status", async (req, res, next) => {
  try {
    const { status, rejectionReason } = z.object({
      status: z.nativeEnum(VerificationStatus),
      rejectionReason: z.string().trim().max(500).optional()
    }).parse(req.body);

    const targetId = req.params.id;

    const existingProfile = await prisma.sellerProfile.findFirst({
      where: {
        OR: [
          { id: targetId },
          { sellerId: targetId },
          { userId: targetId },
          { technicianProfile: { id: targetId } }
        ]
      },
      include: { user: true, stores: true, technicianProfile: { select: { id: true } } }
    });

    if (!existingProfile) {
      throw new HttpError(404, "SELLER_NOT_FOUND", "Partner profile not found");
    }

    const previousStatus = existingProfile.verificationStatus;

    const updatedProfile = await prisma.$transaction(async (transaction) => {
      const profile = await transaction.sellerProfile.update({
        where: { id: existingProfile.id },
        data: {
          verificationStatus: status,
          ...(status === VerificationStatus.APPROVED && !existingProfile.verifiedAt
            ? { verifiedAt: new Date() }
            : {}),
          rejectionReason: status === VerificationStatus.REJECTED ? rejectionReason ?? null : null
        }
      });
      const isApproved = status === VerificationStatus.APPROVED;
      await transaction.store.updateMany({ where: { sellerProfileId: profile.id }, data: { isActive: isApproved } });
      await transaction.storeProduct.updateMany({
        where: { store: { sellerProfileId: profile.id } },
        data: { isActive: isApproved }
      });
      await transaction.auditLog.create({
        data: { actorId: req.user!.id, action: "SELLER_STATUS_UPDATED", target: profile.id, metadata: { status } }
      }).catch(() => {});
      return profile;
    });

    const recipientEmail = (existingProfile.user?.email || "").trim();
    const wasAlreadyApproved = previousStatus === VerificationStatus.APPROVED;
    let approvalEmailSent = false;

    if (status === VerificationStatus.APPROVED && !wasAlreadyApproved && recipientEmail.includes("@")) {
      try {
        await emailService.sendPartnerApprovalEmail({
          to: recipientEmail,
          partnerName: existingProfile.contactPerson || existingProfile.user?.name,
          partnerId: updatedProfile.sellerId || existingProfile.sellerId,
          businessName: updatedProfile.businessName || existingProfile.businessName
        });
        approvalEmailSent = true;
      } catch (emailErr) {
        console.warn("Partner approval welcome email could not be sent:", emailErr);
      }
    }

    return sendOk(res, {
      ...updatedProfile,
      businessType: existingProfile.technicianProfile ? "TECHNICIAN" : updatedProfile.businessType,
      approvalEmailSent
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/orders
 * Returns all received orders across all partners for admin oversight
 */
adminRouter.get("/orders", async (_req, res, next) => {
  try {
    const orderMap = new Map<string, OrderRecord>();

    // 1. Primary: PostgreSQL orders (stateless serverless-safe)
    try {
      const dbOrders = await prisma.order.findMany({
        include: ORDER_DB_INCLUDE,
        orderBy: { createdAt: "desc" }
      });
      for (const ord of dbOrders) {
        const mapped = mapDbOrderToRecord(ord);
        orderMap.set(mapped.id, mapped);
      }
    } catch {}

    // 2. Fallback: file/memory orders not yet in DB
    const fileOrders = loadOrders();
    for (const ord of fileOrders) {
      if (!orderMap.has(ord.id)) {
        orderMap.set(ord.id, { ...ord, status: normalizeDeliveryStatus(ord.status) });
      }
    }

    const sorted = Array.from(orderMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return sendOk(res, sorted);
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/v1/admin/orders/:id/tracking
 * Admin live tracking update / intervention for handling delivery issues
 */
adminRouter.patch("/orders/:id/tracking", async (req, res, next) => {
  try {
    const input = orderTrackingUpdateSchema.parse(req.body);
    const updated = await updateOrderTracking(req.params.id, input, "Admin", { isAdmin: true });
    if (!updated) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    await prisma.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: "ORDER_TRACKING_UPDATED",
        target: updated.id,
        metadata: { status: updated.status, vehicleNumber: updated.vehicleNumber, driverName: updated.driverName }
      }
    }).catch(() => {});

    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});
