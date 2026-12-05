import { randomUUID } from "node:crypto";
import { Router } from "express";
import sharp from "sharp";
import {
  partnerPromotionInputSchema,
  partnerPromotionUpdateSchema,
  spotlightQuerySchema
} from "@etukas/shared";
import { Role, VerificationStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole, type AuthUser } from "../../middleware/auth.js";
import { parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import { loadTechnicians } from "../technicians/technicians.routes.js";
import {
  deletePromotionById,
  getSpotlightPromotions,
  loadAllPromotions,
  savePromotion,
  type StoredPartnerPromotion
} from "./promotions.store.js";

export const promotionsPublicRouter = Router();
export const sellerPromotionsRouter = Router();

/**
 * GET /api/v1/promotions/spotlight
 * Public endpoint returning active partner promotions whose selected radius
 * covers the customer's location.
 */
promotionsPublicRouter.get("/spotlight", async (req, res, next) => {
  try {
    const query = spotlightQuerySchema.parse(req.query);
    const items = await getSpotlightPromotions({
      latitude: query.latitude,
      longitude: query.longitude,
      city: query.city,
      limit: query.limit
    });
    return sendOk(res, items);
  } catch (error) {
    next(error);
  }
});

// ─── Partner / Seller Authenticated Promotion Management ─────────────────────

sellerPromotionsRouter.use(requireAuth, requireRole(Role.SELLER, Role.MANUFACTURER, Role.ADMIN));

interface PartnerStoreContext {
  sellerProfileId: string;
  sellerId?: string;
  isTechnician: boolean;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED";
  storeId: string;
  storeName: string;
  storeLogoUrl: string | null;
  storeCity: string;
  storeState: string;
  latitude: number | null;
  longitude: number | null;
  defaultImageUrl: string | null;
}

async function resolvePartnerContext(user: AuthUser): Promise<PartnerStoreContext> {
  let dbProfile: any = null;
  try {
    dbProfile = await prisma.sellerProfile.findFirst({
      where: {
        OR: [
          { userId: user.id },
          { id: user.id },
          ...(user.email ? [{ user: { email: { equals: user.email, mode: "insensitive" as const } } }] : [])
        ]
      },
      include: {
        stores: {
          include: {
            storeProducts: {
              where: { isActive: true },
              take: 1,
              orderBy: { updatedAt: "desc" },
              include: {
                product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } }
              }
            }
          }
        }
      }
    });
  } catch {
    // DB offline fallback
  }

  const tech = loadTechnicians().find(
    (t) =>
      t.id === user.id ||
      t.partnerId === user.id ||
      (user.email && t.email.toLowerCase() === user.email.toLowerCase()) ||
      (dbProfile?.sellerId && t.partnerId.toLowerCase() === dbProfile.sellerId.toLowerCase())
  );

  if (dbProfile && (!tech || (dbProfile.stores && dbProfile.stores.length > 0 && !dbProfile.sellerId?.startsWith("TECH")))) {
    const store = dbProfile.stores?.[0];
    if (!store) {
      throw new HttpError(400, "STORE_REQUIRED", "Complete your store setup before creating promotions.");
    }
    const firstImg = store.storeProducts?.[0]?.product?.images?.[0];
    const sampleImg = firstImg
      ? firstImg.url && firstImg.url.trim() !== ""
        ? firstImg.url
        : `/api/v1/products/${firstImg.productId}/images/${firstImg.id}`
      : null;

    return {
      sellerProfileId: dbProfile.id,
      sellerId: dbProfile.sellerId || undefined,
      isTechnician: false,
      verificationStatus:
        dbProfile.verificationStatus === VerificationStatus.APPROVED
          ? "APPROVED"
          : dbProfile.verificationStatus === VerificationStatus.REJECTED
          ? "REJECTED"
          : "PENDING",
      storeId: store.id,
      storeName: store.name || dbProfile.businessName || "Partner Store",
      storeLogoUrl: store.storeImageUrl || null,
      storeCity: store.city,
      storeState: store.state,
      latitude: parseCoordinate(store.latitude),
      longitude: parseCoordinate(store.longitude),
      defaultImageUrl: sampleImg || store.storeImageUrl || "/images/pngimages/cement.webp"
    };
  }

  if (tech) {
    const isApproved =
      dbProfile?.verificationStatus === VerificationStatus.APPROVED ||
      tech.verificationStatus === "APPROVED";
    return {
      sellerProfileId: dbProfile?.id || tech.id,
      sellerId: tech.partnerId,
      isTechnician: true,
      verificationStatus: isApproved ? "APPROVED" : tech.verificationStatus === "REJECTED" ? "REJECTED" : "PENDING",
      storeId: dbProfile?.stores?.[0]?.id || `store-tech-${tech.id}`,
      storeName: tech.businessName || tech.name,
      storeLogoUrl: tech.avatar || null,
      storeCity: tech.city,
      storeState: tech.state,
      latitude: parseCoordinate(tech.latitude),
      longitude: parseCoordinate(tech.longitude),
      defaultImageUrl: tech.avatar || "/images/technicians/plumber.webp"
    };
  }

  throw new HttpError(403, "SELLER_PROFILE_REQUIRED", "Partner profile is required to manage promotions.");
}

function partnerOwnsPromotion(promo: StoredPartnerPromotion, ctx: PartnerStoreContext, user: AuthUser): boolean {
  if (user.roles.includes(Role.ADMIN)) return true;
  if (promo.sellerProfileId === ctx.sellerProfileId) return true;
  if (promo.storeId && promo.storeId === ctx.storeId) return true;
  if (promo.sellerId && ctx.sellerId && promo.sellerId.toLowerCase() === ctx.sellerId.toLowerCase()) {
    return true;
  }
  return false;
}

async function compressPromoImage(base64: string): Promise<string> {
  const raw = base64.replace(/^data:image\/[\w+.-]+;base64,/, "");
  const inputBuffer = Buffer.from(raw, "base64");
  if (inputBuffer.length === 0 || inputBuffer.length > 5 * 1024 * 1024) {
    throw new HttpError(400, "INVALID_IMAGE", "Promotion image must be 5 MB or smaller.");
  }
  const compressed = await sharp(inputBuffer)
    .resize({ width: 520, height: 520, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return `data:image/webp;base64,${compressed.toString("base64")}`;
}

async function resolveSelectedProductImage(
  storeProductId: string | undefined,
  storeId: string
): Promise<{ imageUrl: string | null; validStoreProductId?: string }> {
  if (!storeProductId) return { imageUrl: null };
  try {
    const sp = await prisma.storeProduct.findFirst({
      where: { id: storeProductId, storeId },
      include: {
        product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } }
      }
    });
    if (!sp) return { imageUrl: null };
    const firstImg = sp.product.images?.[0];
    const url = firstImg
      ? firstImg.url && firstImg.url.trim() !== ""
        ? firstImg.url
        : `/api/v1/products/${firstImg.productId}/images/${firstImg.id}`
      : null;
    return { imageUrl: url, validStoreProductId: sp.id };
  } catch {
    return { imageUrl: null };
  }
}

sellerPromotionsRouter.get("/", async (req, res, next) => {
  try {
    const ctx = await resolvePartnerContext(req.user!);
    const all = await loadAllPromotions();
    const mine = all
      .filter((p) => partnerOwnsPromotion(p, ctx, req.user!))
      .map(({ verificationStatus: _vs, ...rest }) => rest);
    return sendOk(res, mine);
  } catch (error) {
    next(error);
  }
});

sellerPromotionsRouter.post("/", async (req, res, next) => {
  try {
    const input = partnerPromotionInputSchema.parse(req.body);
    const ctx = await resolvePartnerContext(req.user!);

    let resolvedImageUrl: string | null = input.imageUrl?.trim() || null;
    if (input.imageBase64) {
      resolvedImageUrl = await compressPromoImage(input.imageBase64);
    }

    const productMatch = await resolveSelectedProductImage(input.storeProductId, ctx.storeId);
    if (!resolvedImageUrl && productMatch.imageUrl) {
      resolvedImageUrl = productMatch.imageUrl;
    }
    if (!resolvedImageUrl) {
      resolvedImageUrl = ctx.defaultImageUrl;
    }

    const targetUrl = productMatch.validStoreProductId
      ? `/product/${encodeURIComponent(productMatch.validStoreProductId)}`
      : ctx.isTechnician
      ? `/technicians?q=${encodeURIComponent(ctx.storeName)}`
      : `/products?storeId=${encodeURIComponent(ctx.storeId)}&storeName=${encodeURIComponent(ctx.storeName)}`;

    const nowIso = new Date().toISOString();
    const promo: StoredPartnerPromotion = {
      id: `promo_${randomUUID()}`,
      sellerProfileId: ctx.sellerProfileId,
      sellerId: ctx.sellerId,
      isTechnician: ctx.isTechnician,
      verificationStatus: ctx.verificationStatus,
      storeId: ctx.storeId,
      storeName: ctx.storeName,
      storeLogoUrl: ctx.storeLogoUrl,
      storeCity: ctx.storeCity,
      storeState: ctx.storeState,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      title: input.title,
      description: input.description,
      offerText: input.offerText,
      radiusKm: input.radiusKm,
      storeProductId: productMatch.validStoreProductId ?? null,
      imageUrl: resolvedImageUrl,
      isActive: input.isActive ?? true,
      targetUrl,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    const saved = await savePromotion(promo, req.user!.id);
    const { verificationStatus: _vs, ...publicSaved } = saved;
    return sendCreated(res, publicSaved);
  } catch (error) {
    next(error);
  }
});

sellerPromotionsRouter.patch("/:id", async (req, res, next) => {
  try {
    const input = partnerPromotionUpdateSchema.parse(req.body);
    const ctx = await resolvePartnerContext(req.user!);
    const all = await loadAllPromotions();
    const existing = all.find((p) => p.id === req.params.id);

    if (!existing) {
      throw new HttpError(404, "PROMOTION_NOT_FOUND", "Promotion not found.");
    }
    if (!partnerOwnsPromotion(existing, ctx, req.user!)) {
      throw new HttpError(403, "FORBIDDEN", "You can only edit your own store promotions.");
    }

    let nextImageUrl = existing.imageUrl ?? null;
    if (input.imageBase64) {
      nextImageUrl = await compressPromoImage(input.imageBase64);
    } else if (input.imageUrl !== undefined) {
      nextImageUrl = input.imageUrl.trim() || ctx.defaultImageUrl;
    }

    let nextStoreProductId = existing.storeProductId ?? null;
    let nextTargetUrl = existing.targetUrl;
    if (input.storeProductId !== undefined) {
      if (!input.storeProductId) {
        nextStoreProductId = null;
        nextTargetUrl = ctx.isTechnician
          ? `/technicians?q=${encodeURIComponent(ctx.storeName)}`
          : `/products?storeId=${encodeURIComponent(ctx.storeId)}&storeName=${encodeURIComponent(ctx.storeName)}`;
      } else {
        const productMatch = await resolveSelectedProductImage(input.storeProductId, ctx.storeId);
        nextStoreProductId = productMatch.validStoreProductId ?? null;
        if (productMatch.imageUrl && !input.imageBase64 && !input.imageUrl) {
          nextImageUrl = productMatch.imageUrl;
        }
        nextTargetUrl = nextStoreProductId
          ? `/product/${encodeURIComponent(nextStoreProductId)}`
          : nextTargetUrl;
      }
    }

    const updated: StoredPartnerPromotion = {
      ...existing,
      verificationStatus: ctx.verificationStatus,
      storeName: ctx.storeName,
      storeLogoUrl: ctx.storeLogoUrl,
      storeCity: ctx.storeCity,
      storeState: ctx.storeState,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.offerText !== undefined ? { offerText: input.offerText } : {}),
      ...(input.radiusKm !== undefined ? { radiusKm: input.radiusKm } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      storeProductId: nextStoreProductId,
      imageUrl: nextImageUrl,
      targetUrl: nextTargetUrl,
      updatedAt: new Date().toISOString()
    };

    const saved = await savePromotion(updated, req.user!.id);
    const { verificationStatus: _vs, ...publicSaved } = saved;
    return sendOk(res, publicSaved);
  } catch (error) {
    next(error);
  }
});

sellerPromotionsRouter.delete("/:id", async (req, res, next) => {
  try {
    const ctx = await resolvePartnerContext(req.user!);
    const all = await loadAllPromotions();
    const existing = all.find((p) => p.id === req.params.id);

    if (!existing) {
      throw new HttpError(404, "PROMOTION_NOT_FOUND", "Promotion not found.");
    }
    if (!partnerOwnsPromotion(existing, ctx, req.user!)) {
      throw new HttpError(403, "FORBIDDEN", "You can only delete your own store promotions.");
    }

    await deletePromotionById(existing.id);
    return sendOk(res, { id: existing.id, deleted: true });
  } catch (error) {
    next(error);
  }
});
