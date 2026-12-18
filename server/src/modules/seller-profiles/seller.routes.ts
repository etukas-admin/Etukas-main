import { loadTechnicians, loadBookings } from "../technicians/technicians.routes.js";
import {
  canPartnerManageOrder,
  findOrderById,
  loadOrders,
  mapDbOrderToRecord,
  normalizeDeliveryStatus,
  ORDER_DB_INCLUDE,
  orderMatchesSeller,
  updateOrderTracking,
  type OrderRecord
} from "../orders/orders.routes.js";
import {
  AGGREGATE_VEHICLE_LOADS,
  AGGREGATES_CATEGORY_SLUG,
  BRICKS_BREAKAGE_NOTE,
  BRICKS_CATEGORY_SLUG,
  buildAggregateQualityBadges,
  calcWeightPerMeterKg,
  CEMENT_CATEGORY_SLUG,
  getAggregatePricingUnitShort,
  getAggregateSizeBadge,
  getAggregateSizeLabel,
  getSandCategoryLabel,
  getSandQualityBadge,
  isBatchDateFresh,
  normalizeCementBulkSlabs,
  orderTrackingUpdateSchema,
  riverSandTransportPartnerSchema,
  SAND_CATEGORY_SLUG,
  SAND_VEHICLE_LOADS,
  sellerAggregateProductSchema,
  sellerBricksListingSchema,
  sellerCementListingSchema,
  sellerSandProductSchema,
  sellerTmtListingSchema,
  sellerTmtQuickRateSchema,
  TMT_CATEGORY_SLUG,
  type AggregateMetadata,
  BricksMetadata,
  BricksVariant,
  calcTilePricePerBox,
  CementMetadata,
  CementVariant,
  SandMetadata,
  SandVehicleLoadKey,
  sellerTileMarbleProductSchema,
  sellerTileMarbleQuickUpdateSchema,
  TILES_MARBLES_CATEGORY_SLUG,
  TmtMetadata,
  TmtVariant,
  type SellerTileMarbleProductInput,
  type TileMarbleMetadata
} from "@etukas/shared";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { OrderStatus, Role, VerificationStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { isMissingColumnError } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import {
  getFallbackTmtListingById,
  isMissingTmtSchemaError,
  recalculateTmtVariantsFromQuickRate,
  saveFallbackTmtListing
} from "../tmt/tmt.store.js";
import {
  getFallbackBricksListingById,
  saveFallbackBricksListing
} from "../bricks/bricks.store.js";
import {
  getFallbackCementListingById,
  saveFallbackCementListing
} from "../cement/cement.store.js";
import {
  createSellerRiverSandPartner,
  deleteSellerRiverSandPartner,
  getFallbackSandListingById,
  isMissingSandSchemaError,
  listSellerRiverSandBookings,
  listSellerRiverSandPartners,
  saveFallbackSandListing,
  updateRiverSandBookingStatus,
  updateSellerRiverSandPartner
} from "../sand/sand.store.js";
import {
  getFallbackAggregateListingById,
  isMissingAggregatesSchemaError,
  saveFallbackAggregateListing
} from "../aggregates/aggregates.store.js";
import {
  getFallbackTileMarbleListingById,
  isMissingTilesSchemaError,
  resolveTileMarbleListingMetadata,
  saveFallbackTileMarbleListing
} from "../tiles/tiles.store.js";
import { computeSellerVisibilitySummary, emptySellerMetrics } from "../ranking/ranking.math.js";
import { loadSellerMetricsMap, refreshSellerMetricsSnapshot } from "../ranking/seller-metrics.service.js";

export const sellerRouter = Router();
sellerRouter.use(requireAuth, requireRole(Role.SELLER, Role.MANUFACTURER, Role.ADMIN));

const MAX_IMAGE_SIZE_BYTES = 512 * 1024; // 500 KB
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const newMaterialSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.enum([
    "cement",
    "iron",
    "electricals",
    "bricks",
    "sand",
    "stones",
    "tiles",
    "plumbing"
  ]),
  unit: z.string().trim().min(1).max(40),
  priceMinor: z.coerce.number().int().positive().max(100_000_000),
  discountMinor: z.coerce.number().int().min(0).max(100_000_000).optional(),
  stockQuantity: z.coerce.number().int().min(0).max(10_000_000),
  minOrderQuantity: z.coerce.number().int().positive().max(1_000_000).optional(),
  deliveryRadiusKm: z.coerce.number().int().min(1).max(5000).optional(),
  imageBase64: z.string().optional(),
  description: z.string().max(1000).optional()
});

const categoryInfo: Record<z.infer<typeof newMaterialSchema>["category"], { name: string; slug: string; icon: string }> = {
  cement: { name: "Cement", slug: "cement", icon: "Package" },
  iron: { name: "Steel and iron bars", slug: "steel-iron-bars", icon: "Grip" },
  electricals: { name: "Electrical materials", slug: "electrical-materials", icon: "Cable" },
  bricks: { name: "Bricks and blocks", slug: "bricks-blocks", icon: "BrickWall" },
  sand: { name: "Sand and aggregates", slug: "sand-aggregates", icon: "Mountain" },
  stones: { name: "Stones and aggregates", slug: "stones-aggregates", icon: "Mountain" },
  tiles: { name: "Tiles and flooring", slug: "tiles-flooring", icon: "Layers" },
  plumbing: { name: "Plumbing", slug: "plumbing", icon: "Pipes" }
};

async function sellerProfile(userId: string, email?: string) {
  let profile: any = null;
  const profileWhere = {
    OR: [
      { userId },
      { id: userId },
      ...(email ? [{ user: { email: { equals: email, mode: "insensitive" as const } } }] : [])
    ]
  };
  try {
    profile = await prisma.sellerProfile.findFirst({
      where: profileWhere,
      include: {
        user: { select: { name: true, email: true, mobile: true } },
        stores: true
      }
    });
  } catch (err) {
    if (isMissingAggregatesSchemaError(err)) {
      try {
        profile = await prisma.sellerProfile.findFirst({
          where: profileWhere,
          select: {
            id: true,
            sellerId: true,
            userId: true,
            contactPerson: true,
            businessName: true,
            businessType: true,
            gstin: true,
            verificationStatus: true,
            rejectionReason: true,
            registrationStep: true,
            createdAt: true,
            updatedAt: true,
            user: { select: { name: true, email: true, mobile: true } },
            stores: true
          }
        });
      } catch {
        // DB offline, fall through
      }
    }
    // DB offline, fall through
  }

  const tech = loadTechnicians().find(
    (t) =>
      t.id === userId ||
      t.partnerId === userId ||
      (email && t.email.toLowerCase() === email.toLowerCase()) ||
      (profile?.user?.email && t.email.toLowerCase() === profile.user.email.toLowerCase()) ||
      (profile?.sellerId && t.partnerId.toLowerCase() === profile.sellerId.toLowerCase())
  );

  if (profile && tech) {
    const isApproved =
      profile.verificationStatus === VerificationStatus.APPROVED ||
      tech.verificationStatus === "APPROVED";
    const status = isApproved
      ? VerificationStatus.APPROVED
      : tech.verificationStatus === "REJECTED" || profile.verificationStatus === VerificationStatus.REJECTED
      ? VerificationStatus.REJECTED
      : VerificationStatus.PENDING;

    return {
      ...profile,
      sellerId: profile.sellerId || tech.partnerId,
      businessName: profile.businessName || tech.businessName,
      contactPerson: profile.contactPerson || tech.name,
      verificationStatus: status,
      isTechnician: true
    };
  }

  if (profile) {
    return profile;
  }

  if (tech) {
    const status = (tech.verificationStatus as VerificationStatus) || VerificationStatus.PENDING;
    return {
      id: tech.id,
      sellerId: tech.partnerId,
      userId: tech.id,
      contactPerson: tech.name,
      businessName: tech.businessName,
      businessType: "RETAILER" as const,
      gstin: null,
      verificationStatus: status,
      rejectionReason: tech.rejectionReason || null,
      registrationStep: 2,
      createdAt: new Date(tech.createdAt || Date.now()),
      updatedAt: new Date(),
      isTechnician: true
    };
  }

  throw new HttpError(403, "SELLER_PROFILE_REQUIRED", "Seller profile is required");
}

sellerRouter.get("/dashboard", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    if ((profile as any).isTechnician) {
      const tech = loadTechnicians().find((t) =>
        t.id === req.user!.id ||
        t.partnerId === req.user!.id ||
        t.partnerId === profile.sellerId ||
        (req.user?.email && t.email.toLowerCase() === req.user.email.toLowerCase())
      );
      const identifiers = [
        tech?.id,
        tech?.partnerId,
        tech?.mobile,
        tech?.email,
        profile.sellerId,
        profile.id,
        req.user!.id
      ].filter(Boolean) as string[];
      const bookings = await loadBookings(identifiers);
      const revenueMinor = bookings
        .filter((b: any) => b.status === "CONFIRMED" || b.status === "COMPLETED")
        .reduce((sum: number, b: any) => sum + (Number(b.estimatedTotal) || 0) * 100, 0);
      return sendOk(res, {
        sellerId: profile.sellerId,
        businessName: profile.businessName,
        contactPerson: profile.contactPerson,
        totalOrders: bookings.length,
        productsListed: tech ? tech.categories.length : 1,
        lowStockProducts: 0,
        revenueMinor,
        verificationStatus: profile.verificationStatus
      });
    }
    const storeIds: string[] = Array.isArray((profile as any).stores) && (profile as any).stores.length > 0
      ? (profile as any).stores.map((store: { id: string }) => store.id)
      : (await prisma.store.findMany({ where: { sellerProfileId: profile.id }, select: { id: true } })).map((store) => store.id);
    const [sellerOrders, products, lowStock] = await Promise.all([
      getMergedSellerOrders(profile, storeIds),
      prisma.storeProduct.count({ where: { storeId: { in: storeIds } } }),
      prisma.storeProduct.count({ where: { storeId: { in: storeIds }, stockQuantity: { lte: 10 } } })
    ]);
    const revenueMinor = sellerOrders
      .filter((ord) => ord.status === "CONFIRMED" || ord.status === "LOADING_VEHICLE" || ord.status === "ASSIGNED_DRIVER" || ord.status === "DELIVERED")
      .reduce((sum, ord) => sum + (ord.totalMinor || 0), 0);
    return sendOk(res, {
      sellerId: profile.sellerId,
      businessName: profile.businessName,
      contactPerson: profile.contactPerson,
      totalOrders: sellerOrders.length,
      productsListed: products,
      lowStockProducts: lowStock,
      revenueMinor,
      verificationStatus: profile.verificationStatus
    });
  } catch (error) {
    next(error);
  }
});

sellerRouter.get("/profile", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const tech = loadTechnicians().find(
      (t) =>
        t.id === req.user!.id ||
        t.partnerId === profile.sellerId ||
        (req.user?.email && t.email.toLowerCase() === req.user.email.toLowerCase())
    );

    const stores =
      (profile as any).stores && (profile as any).stores.length > 0
        ? (profile as any).stores
        : [
            {
              id: `store-${profile.id}`,
              name: profile.businessName,
              slug: `store-${(profile.sellerId || profile.id).toLowerCase()}`,
              phone: (profile as any).user?.mobile || tech?.mobile || "Registered Mobile",
              addressLine1: tech?.addressLine1 || "Registered Location",
              city: tech?.city || "Kakinada",
              state: tech?.state || "Andhra Pradesh",
              postalCode: tech?.postalCode || "533001",
              latitude: tech?.latitude || 16.9891,
              longitude: tech?.longitude || 82.2475,
              isActive: profile.verificationStatus === VerificationStatus.APPROVED
            }
          ];

    return sendOk(res, {
      ...profile,
      stores,
      user: (profile as any).user || {
        name: profile.contactPerson,
        email: tech?.email || req.user?.email,
        mobile: tech?.mobile || ""
      },
      isTechnician: Boolean(tech || (profile as any).isTechnician)
    });
  } catch (error) {
    next(error);
  }
});

const SELLER_LISTING_INCLUDE = {
  product: {
    include: {
      images: {
        select: {
          id: true,
          productId: true,
          url: true,
          altText: true,
          sortOrder: true
        }
      },
      category: true,
      variants: {
        orderBy: { diameterMm: "asc" as const }
      }
    }
  },
  store: true
} as const;

const SELLER_LISTING_NO_TMT_INCLUDE = {
  product: {
    include: {
      images: {
        select: {
          id: true,
          productId: true,
          url: true,
          altText: true,
          sortOrder: true
        }
      },
      category: true
    }
  },
  store: true
} as const;

const SELLER_LISTING_LEGACY_SELECT = {
  id: true,
  storeId: true,
  productId: true,
  sku: true,
  priceMinor: true,
  currency: true,
  taxRateBps: true,
  discountMinor: true,
  stockQuantity: true,
  minOrderQuantity: true,
  deliveryEta: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  ...SELLER_LISTING_NO_TMT_INCLUDE
} as const;

function mapDbVariantsToTmt(variants?: any[]): TmtVariant[] | undefined {
  if (!Array.isArray(variants) || variants.length === 0) return undefined;
  return variants.map((v) => ({
    id: v.id,
    product_id: v.productId,
    diameter_mm: Number(v.diameterMm),
    label: v.label,
    is_lite: Boolean(v.isLite),
    pieces_per_bundle: Number(v.piecesPerBundle),
    weight_per_meter_kg: Number(v.weightPerMeterKg),
    approx_weight_per_bundle_kg: Number(v.weightPerBundleKg),
    price_per_bundle_inr: Number(v.pricePerBundleInr),
    price_per_ton_inr: Number(v.pricePerTonInr),
    common_use: v.commonUse,
    stock_bundles: Number(v.stockQuantity ?? 0),
    min_order_quantity: Number(v.minOrderQuantity ?? 1),
    is_active: v.isActive !== false
  }));
}

function formatSellerListing(listing: any) {
  const fallbackTmt = getFallbackTmtListingById(listing.id);
  const fallbackBricks = getFallbackBricksListingById(listing.id);
  const fallbackCement = getFallbackCementListingById(listing.id);
  const fallbackSand = getFallbackSandListingById(listing.id);
  const fallbackAggregate = getFallbackAggregateListingById(listing.id);
  const fallbackTileMarble = getFallbackTileMarbleListingById(listing.id);
  const rawMeta = listing.product?.tmtMetadata as Record<string, any> | null | undefined;
  const rawSandAttr = listing.product?.sandAttributes as Record<string, any> | null | undefined;
  const rawAggAttr = listing.product?.aggregateAttributes as Record<string, any> | null | undefined;
  const rawTileAttr = listing.product?.tileMarbleAttributes as Record<string, any> | null | undefined;
  const catSlug = listing.product?.category?.slug;
  const isBricks = rawMeta?._kind === "bricks" || catSlug === BRICKS_CATEGORY_SLUG;
  const isCement = rawMeta?._kind === "cement" || catSlug === CEMENT_CATEGORY_SLUG;
  const isAggregates =
    rawAggAttr?._kind === "aggregates" ||
    Boolean(listing.product?.aggregateSize) ||
    rawMeta?._kind === "aggregates" ||
    catSlug === AGGREGATES_CATEGORY_SLUG;
  const isTilesMarbles =
    rawTileAttr?._kind === "tiles_marbles" ||
    Boolean(listing.product?.tileProductMode) ||
    rawMeta?._kind === "tiles_marbles" ||
    catSlug === TILES_MARBLES_CATEGORY_SLUG;
  const isSand =
    !isAggregates &&
    !isTilesMarbles &&
    (rawSandAttr?._kind === "sand" ||
      rawMeta?._kind === "sand" ||
      catSlug === SAND_CATEGORY_SLUG);

  const mappedVariants = !isBricks && !isCement && !isSand && !isAggregates && !isTilesMarbles
    ? mapDbVariantsToTmt(listing.product?.variants) ?? fallbackTmt?.variants
    : undefined;

  const resolvedTmtMetadata =
    isBricks || isCement || isSand || isAggregates || isTilesMarbles
      ? null
      : (rawMeta as TmtMetadata | null | undefined) ?? fallbackTmt?.metadata ?? null;
  const resolvedBricksMetadata = isBricks
    ? ((rawMeta?._kind === "bricks" ? (rawMeta as BricksMetadata) : null) ??
        fallbackBricks?.metadata ??
        null)
    : null;
  const resolvedCementMetadata = isCement
    ? ((rawMeta?._kind === "cement" ? (rawMeta as CementMetadata) : null) ??
        fallbackCement?.metadata ??
        null)
    : null;
  const resolvedAggregateMetadata = isAggregates
    ? ((rawAggAttr as AggregateMetadata | null | undefined) ??
        (rawMeta?._kind === "aggregates" ? (rawMeta as AggregateMetadata) : null) ??
        fallbackAggregate?.metadata ??
        null)
    : null;
  const resolvedTileMarbleMetadata = isTilesMarbles
    ? resolveTileMarbleListingMetadata(listing) ?? fallbackTileMarble?.metadata ?? null
    : null;
  const resolvedSandMetadata = isSand
    ? ((rawSandAttr as SandMetadata | null | undefined) ??
        (rawMeta?._kind === "sand" ? (rawMeta as SandMetadata) : null) ??
        fallbackSand?.metadata ??
        null)
    : null;

  return {
    ...listing,
    deliveryRadiusKm: listing.deliveryRadiusKm ?? listing.store?.serviceRadiusKm ?? 25,
    product: {
      ...listing.product,
      tmtMetadata: resolvedTmtMetadata,
      bricksMetadata: resolvedBricksMetadata,
      cementMetadata: resolvedCementMetadata,
      sandMetadata: resolvedSandMetadata,
      aggregateMetadata: resolvedAggregateMetadata,
      tileMarbleMetadata: resolvedTileMarbleMetadata,
      ...(mappedVariants ? { variants: mappedVariants } : {}),
      images: (listing.product?.images ?? []).map((img: any) => ({
        id: img.id,
        productId: img.productId,
        url: img.url && img.url.trim() !== ""
          ? img.url
          : `/api/v1/products/${img.productId}/images/${img.id}`,
        altText: img.altText,
        sortOrder: img.sortOrder
      }))
    }
  };
}

sellerRouter.get("/products", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    let listings: any[];
    try {
      listings = await prisma.storeProduct.findMany({
        where: { store: { sellerProfileId: profile.id } },
        include: SELLER_LISTING_INCLUDE,
        orderBy: { updatedAt: "desc" }
      });
    } catch (err) {
      if (
        isMissingTmtSchemaError(err) ||
        isMissingAggregatesSchemaError(err) ||
        isMissingTilesSchemaError(err)
      ) {
        try {
          listings = await prisma.storeProduct.findMany({
            where: { store: { sellerProfileId: profile.id } },
            include: SELLER_LISTING_NO_TMT_INCLUDE,
            orderBy: { updatedAt: "desc" }
          });
        } catch (err2) {
          if (
            !isMissingColumnError(err2, "deliveryRadiusKm") &&
            !isMissingAggregatesSchemaError(err2) &&
            !isMissingTilesSchemaError(err2)
          ) {
            throw err2;
          }
          listings = await prisma.storeProduct.findMany({
            where: { store: { sellerProfileId: profile.id } },
            select: SELLER_LISTING_LEGACY_SELECT,
            orderBy: { updatedAt: "desc" }
          });
        }
      } else if (isMissingColumnError(err, "deliveryRadiusKm")) {
        listings = await prisma.storeProduct.findMany({
          where: { store: { sellerProfileId: profile.id } },
          select: SELLER_LISTING_LEGACY_SELECT,
          orderBy: { updatedAt: "desc" }
        });
      } else {
        throw err;
      }
    }
    return sendOk(res, listings.map(formatSellerListing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.post("/products", async (req, res, next) => {
  try {
    const input = newMaterialSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(409, "STORE_INACTIVE", "Your partner account is approved, but the store is inactive. Contact Etukas support.");
    }

    // Validate image if provided
    let imageDataBuffer: Buffer | undefined;
    let imageMimeType: string | undefined;
    let imageSizeBytes: number | undefined;
    if (input.imageBase64) {
      const match = input.imageBase64.match(/^data:([a-zA-Z0-9.+/-]+\/[a-zA-Z0-9.+/-]+);base64,(.+)$/);
      if (!match) throw new HttpError(400, "INVALID_IMAGE", "Invalid image data format");
      const [, mimeType, b64data] = match;
      if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
        throw new HttpError(400, "INVALID_IMAGE_TYPE", `Image must be one of: ${ALLOWED_IMAGE_TYPES.join(", ")}`);
      }
      imageDataBuffer = Buffer.from(b64data, "base64");
      if (imageDataBuffer.length > MAX_IMAGE_SIZE_BYTES) {
        throw new HttpError(400, "IMAGE_TOO_LARGE", "Image must be under 500 KB");
      }
      imageMimeType = mimeType;
      imageSizeBytes = imageDataBuffer.length;
    }

    // Ensure category exists (single lightweight upsert outside interactive transaction)
    const category = categoryInfo[input.category];
    const dbCategory = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { isActive: true },
      create: { ...category, isActive: true }
    });

    // Pre-generate IDs so Product + ProductImage + StoreProduct + InventoryMovement
    // execute as ONE atomic nested Prisma write (no 5s interactive transaction timeout, no 500KB readback)
    const productId = randomUUID();
    const imageId = imageDataBuffer && imageMimeType ? randomUUID() : undefined;
    const sku = `ETK-${randomUUID().slice(0, 12).toUpperCase()}`;
    const slugBase = input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120) || "material";
    const productSlug = `${slugBase}-${randomUUID().slice(0, 8)}`;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 25;

    const baseCreateData = {
      sku,
      priceMinor: input.priceMinor,
      discountMinor: input.discountMinor ?? 0,
      stockQuantity: input.stockQuantity,
      minOrderQuantity: input.minOrderQuantity ?? 1,
      isActive: approved,
      store: { connect: { id: store.id } },
      product: {
        create: {
          id: productId,
          categoryId: dbCategory.id,
          name: input.name,
          slug: productSlug,
          description: input.description ?? input.name,
          unit: input.unit,
          ...(imageId && imageDataBuffer && imageMimeType
            ? {
                images: {
                  create: {
                    id: imageId,
                    url: `/api/v1/products/${productId}/images/${imageId}`,
                    altText: input.name,
                    sortOrder: 0,
                    metadata: {
                      imageData: imageDataBuffer.toString("base64"),
                      mimeType: imageMimeType,
                      sizeBytes: imageSizeBytes
                    }
                  }
                }
              }
            : {})
        }
      },
      ...(input.stockQuantity > 0
        ? {
            inventoryMoves: {
              create: {
                type: "STOCK_IN" as const,
                quantity: input.stockQuantity,
                reason: "Initial seller listing"
              }
            }
          }
        : {})
    };

    let listing: any;
    try {
      listing = await prisma.storeProduct.create({
        data: {
          ...baseCreateData,
          deliveryRadiusKm: resolvedRadiusKm
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingColumnError(err, "deliveryRadiusKm")) throw err;
      // Graceful fallback if production DB hasn't applied the deliveryRadiusKm migration yet
      listing = await prisma.storeProduct.create({
        data: baseCreateData,
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    return sendCreated(res, formatSellerListing(listing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/products/:id", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.id, store: { sellerProfileId: profile.id } },
      select: { id: true, storeId: true, productId: true }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");
    if (req.body.isActive === true && profile.verificationStatus !== VerificationStatus.APPROVED) {
      throw new HttpError(403, "SELLER_NOT_APPROVED", "Only approved sellers can publish active listings");
    }
    const updateInput = z.object({
      priceMinor: z.coerce.number().int().positive().max(100_000_000).optional(),
      discountMinor: z.coerce.number().int().min(0).max(100_000_000).optional(),
      stockQuantity: z.coerce.number().int().min(0).max(10_000_000).optional(),
      minOrderQuantity: z.coerce.number().int().positive().optional(),
      deliveryRadiusKm: z.coerce.number().int().min(1).max(5000).optional(),
      isActive: z.boolean().optional(),
      name: z.string().min(2).max(200).optional(),
      unit: z.string().min(1).max(50).optional(),
      description: z.string().max(1000).optional()
    }).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update").parse(req.body);
    if (updateInput.isActive === true && (!listing.storeId || profile.verificationStatus !== VerificationStatus.APPROVED)) {
      throw new HttpError(403, "SELLER_NOT_APPROVED", "Only approved sellers can publish active listings");
    }
    if (updateInput.isActive === true) {
      const store = await prisma.store.findFirst({ where: { id: listing.storeId, isActive: true }, select: { id: true } });
      if (!store) throw new HttpError(409, "STORE_INACTIVE", "Your store is inactive. Contact Etukas support.");
    }
    const { name, unit, description, ...listingFields } = updateInput;
    if (name !== undefined || unit !== undefined || description !== undefined) {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          ...(name !== undefined && { name }),
          ...(unit !== undefined && { unit }),
          ...(description !== undefined && { description })
        }
      });
    }
    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: Object.keys(listingFields).length > 0 ? listingFields : {},
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingColumnError(err, "deliveryRadiusKm")) throw err;
      const { deliveryRadiusKm: _ignored, ...legacyFields } = listingFields;
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: Object.keys(legacyFields).length > 0 ? legacyFields : {},
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }
    const fallbackBricks = getFallbackBricksListingById(listing.id);
    if (fallbackBricks) {
      saveFallbackBricksListing({
        ...fallbackBricks,
        isActive: updated.isActive,
        deliveryRadiusKm: updated.deliveryRadiusKm ?? fallbackBricks.deliveryRadiusKm,
        updatedAt: new Date().toISOString()
      });
    }
    const fallbackCement = getFallbackCementListingById(listing.id);
    if (fallbackCement) {
      saveFallbackCementListing({
        ...fallbackCement,
        isActive: updated.isActive,
        deliveryRadiusKm: updated.deliveryRadiusKm ?? fallbackCement.deliveryRadiusKm,
        updatedAt: new Date().toISOString()
      });
    }
    const fallbackAggregate = getFallbackAggregateListingById(listing.id);
    if (fallbackAggregate) {
      saveFallbackAggregateListing({
        ...fallbackAggregate,
        isActive: updated.isActive,
        deliveryRadiusKm: updated.deliveryRadiusKm ?? fallbackAggregate.deliveryRadiusKm,
        updatedAt: new Date().toISOString()
      });
    }
    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

// ─── TMT Yard Listing Configurator & Quick Daily Rate Update ─────────────────

function parseSellerBase64Image(imageBase64?: string) {
  if (!imageBase64) return null;
  const match = imageBase64.match(/^data:([a-zA-Z0-9.+/-]+\/[a-zA-Z0-9.+/-]+);base64,(.+)$/);
  if (!match) throw new HttpError(400, "INVALID_IMAGE", "Invalid image data format");
  const [, mimeType, b64data] = match;
  if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
    throw new HttpError(400, "INVALID_IMAGE_TYPE", `Image must be one of: ${ALLOWED_IMAGE_TYPES.join(", ")}`);
  }
  const buffer = Buffer.from(b64data, "base64");
  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new HttpError(400, "IMAGE_TOO_LARGE", "Image must be under 500 KB");
  }
  return { buffer, mimeType, sizeBytes: buffer.length };
}

async function replaceListingImageIfProvided(
  productId: string,
  altText: string,
  imageBase64?: string
): Promise<string | null> {
  const parsedImage = parseSellerBase64Image(imageBase64);
  if (!parsedImage) return null;
  const imageId = randomUUID();
  const publicUrl = `/api/v1/products/${productId}/images/${imageId}`;
  await prisma.productImage.deleteMany({ where: { productId } });
  await prisma.productImage.create({
    data: {
      id: imageId,
      productId,
      url: publicUrl,
      altText,
      sortOrder: 0,
      metadata: {
        imageData: parsedImage.buffer.toString("base64"),
        mimeType: parsedImage.mimeType,
        sizeBytes: parsedImage.sizeBytes
      }
    }
  });
  return publicUrl;
}

sellerRouter.post("/tmt-products", async (req, res, next) => {
  try {
    const input = sellerTmtListingSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(409, "STORE_INACTIVE", "Your partner account is approved, but the store is inactive. Contact Etukas support.");
    }

    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const dbCategory = await prisma.category.upsert({
      where: { slug: TMT_CATEGORY_SLUG },
      update: { isActive: true },
      create: {
        name: "Steel and iron bars",
        slug: TMT_CATEGORY_SLUG,
        icon: "Grip",
        isActive: true
      }
    });

    const activeVariants = input.variants.filter((v) => v.isActive);
    const totalStockBundles = activeVariants.reduce((sum, v) => sum + v.stockBundles, 0);
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 25;
    const createdListings: any[] = [];

    for (const grade of input.grades) {
      const productId = randomUUID();
      const imageId = parsedImage ? randomUUID() : undefined;
      const sku = `TMT-${input.brandSlug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}-${grade.replace(/\s+/g, "")}-${randomUUID().slice(0, 5).toUpperCase()}`;
      const productName = `${input.brandName} ${grade} TMT Bars (${input.logistics.rodLengthMeters}m)`;
      const slugBase = `${input.brandSlug}-${grade.toLowerCase().replace(/\s+/g, "-")}`.slice(0, 120);
      const productSlug = `${slugBase}-${randomUUID().slice(0, 8)}`;

      const tmtMetadata: TmtMetadata = {
        brand_name: input.brandName,
        brand_slug: input.brandSlug,
        tier: input.tier,
        grade,
        base_rate_per_ton_inr: input.baseRatePerTonInr,
        supports_lite_variants: input.supportsLiteVariants,
        logistics: {
          rod_length_meters: input.logistics.rodLengthMeters,
          billing_mode: input.logistics.billingMode,
          min_order_tons: input.logistics.minOrderTons,
          free_delivery_tons: input.logistics.freeDeliveryTons,
          loading_charge_per_ton_inr: input.logistics.loadingChargePerTonInr,
          gst_included: input.logistics.gstIncluded,
          extra_6mm_per_ton_inr: input.logistics.extra6mmPerTonInr,
          extra_8mm_per_ton_inr: input.logistics.extra8mmPerTonInr,
          extra_8mm_lite_per_ton_inr: input.logistics.extra8mmLitePerTonInr
        },
        updated_at: new Date().toISOString()
      };

      const mappedVariants: TmtVariant[] = input.variants.map((v) => ({
        id: randomUUID(),
        product_id: productId,
        diameter_mm: v.diameterMm,
        label: v.label,
        is_lite: v.isLite,
        pieces_per_bundle: v.piecesPerBundle,
        weight_per_meter_kg: v.weightPerMeterKg ?? calcWeightPerMeterKg(v.diameterMm),
        approx_weight_per_bundle_kg: v.approxWeightPerBundleKg,
        price_per_bundle_inr: Math.round(v.pricePerBundleInr),
        price_per_ton_inr: Math.round(v.pricePerTonInr),
        common_use: v.commonUse,
        stock_bundles: v.stockBundles,
        min_order_quantity: v.minOrderQuantity,
        is_active: v.isActive
      }));

      const imageCreateBlock = parsedImage && imageId
        ? {
            images: {
              create: {
                id: imageId,
                url: `/api/v1/products/${productId}/images/${imageId}`,
                altText: productName,
                sortOrder: 0,
                metadata: {
                  imageData: parsedImage.buffer.toString("base64"),
                  mimeType: parsedImage.mimeType,
                  sizeBytes: parsedImage.sizeBytes
                }
              }
            }
          }
        : input.suggestedImageUrl
        ? {
            images: {
              create: {
                url: input.suggestedImageUrl,
                altText: productName,
                sortOrder: 0
              }
            }
          }
        : {};

      let listing: any;
      try {
        listing = await prisma.storeProduct.create({
          data: {
            sku,
            priceMinor: Math.round(input.baseRatePerTonInr * 100),
            discountMinor: 0,
            stockQuantity: totalStockBundles,
            minOrderQuantity: 1,
            deliveryRadiusKm: resolvedRadiusKm,
            isActive: approved,
            store: { connect: { id: store.id } },
            product: {
              create: {
                id: productId,
                categoryId: dbCategory.id,
                name: productName,
                slug: productSlug,
                brand: input.brandName,
                description:
                  input.description ||
                  `${input.brandName} ${grade} IS 1786 TMT bars (${input.logistics.rodLengthMeters}m) • ${activeVariants.map((v) => v.label).join(", ")}`,
                unit: "bundle",
                tmtMetadata: tmtMetadata as any,
                ...imageCreateBlock,
                variants: {
                  create: mappedVariants.map((v) => ({
                    id: v.id,
                    diameterMm: v.diameter_mm,
                    label: v.label,
                    isLite: Boolean(v.is_lite),
                    piecesPerBundle: v.pieces_per_bundle,
                    weightPerMeterKg: v.weight_per_meter_kg,
                    weightPerBundleKg: v.approx_weight_per_bundle_kg,
                    pricePerBundleInr: v.price_per_bundle_inr,
                    pricePerTonInr: v.price_per_ton_inr,
                    commonUse: v.common_use,
                    stockQuantity: v.stock_bundles,
                    minOrderQuantity: v.min_order_quantity ?? 1,
                    isActive: v.is_active !== false
                  }))
                }
              }
            }
          },
          include: SELLER_LISTING_INCLUDE
        });
      } catch (err) {
        if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
          throw err;
        }
        listing = await prisma.storeProduct.create({
          data: {
            sku,
            priceMinor: Math.round(input.baseRatePerTonInr * 100),
            discountMinor: 0,
            stockQuantity: totalStockBundles,
            minOrderQuantity: 1,
            isActive: approved,
            store: { connect: { id: store.id } },
            product: {
              create: {
                id: productId,
                categoryId: dbCategory.id,
                name: productName,
                slug: productSlug,
                brand: input.brandName,
                description:
                  input.description ||
                  `${input.brandName} ${grade} IS 1786 TMT bars (${input.logistics.rodLengthMeters}m)`,
                unit: "bundle",
                ...imageCreateBlock
              }
            }
          },
          select: SELLER_LISTING_LEGACY_SELECT
        });
      }

      saveFallbackTmtListing({
        listingId: listing.id,
        productId: listing.productId,
        sellerProfileId: profile.id,
        storeId: store.id,
        storeName: store.name,
        storeCity: store.city,
        storeState: store.state,
        storeLat: store.latitude != null ? Number(store.latitude) : null,
        storeLng: store.longitude != null ? Number(store.longitude) : null,
        storeRadiusKm: store.serviceRadiusKm ?? 25,
        deliveryRadiusKm: resolvedRadiusKm,
        isActive: listing.isActive,
        metadata: tmtMetadata,
        variants: mappedVariants,
        updatedAt: new Date().toISOString()
      });

      createdListings.push(formatSellerListing(listing));
    }

    return sendCreated(res, {
      listings: createdListings,
      count: createdListings.length
    });
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/tmt-products/:listingId", async (req, res, next) => {
  try {
    const input = sellerTmtListingSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      include: { store: true, product: true }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");

    const primaryGrade = input.grades[0];
    const activeVariants = input.variants.filter((v) => v.isActive);
    const totalStockBundles = activeVariants.reduce((sum, v) => sum + v.stockBundles, 0);
    const productName = `${input.brandName} ${primaryGrade} TMT Bars (${input.logistics.rodLengthMeters}m)`;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? listing.store?.serviceRadiusKm ?? 25;
    await replaceListingImageIfProvided(listing.productId, productName, input.imageBase64);

    const tmtMetadata: TmtMetadata = {
      brand_name: input.brandName,
      brand_slug: input.brandSlug,
      tier: input.tier,
      grade: primaryGrade,
      base_rate_per_ton_inr: input.baseRatePerTonInr,
      supports_lite_variants: input.supportsLiteVariants,
      logistics: {
        rod_length_meters: input.logistics.rodLengthMeters,
        billing_mode: input.logistics.billingMode,
        min_order_tons: input.logistics.minOrderTons,
        free_delivery_tons: input.logistics.freeDeliveryTons,
        loading_charge_per_ton_inr: input.logistics.loadingChargePerTonInr,
        gst_included: input.logistics.gstIncluded,
        extra_6mm_per_ton_inr: input.logistics.extra6mmPerTonInr,
        extra_8mm_per_ton_inr: input.logistics.extra8mmPerTonInr,
        extra_8mm_lite_per_ton_inr: input.logistics.extra8mmLitePerTonInr
      },
      updated_at: new Date().toISOString()
    };

    const mappedVariants: TmtVariant[] = input.variants.map((v) => ({
      id: `${listing.productId}-${v.label.toLowerCase().replace(/\s+/g, "-")}`,
      product_id: listing.productId,
      diameter_mm: v.diameterMm,
      label: v.label,
      is_lite: v.isLite,
      pieces_per_bundle: v.piecesPerBundle,
      weight_per_meter_kg: v.weightPerMeterKg ?? calcWeightPerMeterKg(v.diameterMm),
      approx_weight_per_bundle_kg: v.approxWeightPerBundleKg,
      price_per_bundle_inr: Math.round(v.pricePerBundleInr),
      price_per_ton_inr: Math.round(v.pricePerTonInr),
      common_use: v.commonUse,
      stock_bundles: v.stockBundles,
      min_order_quantity: v.minOrderQuantity,
      is_active: v.isActive
    }));

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          brand: input.brandName,
          description:
            input.description ||
            `${input.brandName} ${primaryGrade} IS 1786 TMT bars (${input.logistics.rodLengthMeters}m) • ${activeVariants.map((v) => v.label).join(", ")}`,
          tmtMetadata: tmtMetadata as any
        }
      });

      for (const v of mappedVariants) {
        await prisma.productVariant.upsert({
          where: { productId_label: { productId: listing.productId, label: v.label } },
          update: {
            diameterMm: v.diameter_mm,
            isLite: Boolean(v.is_lite),
            piecesPerBundle: v.pieces_per_bundle,
            weightPerMeterKg: v.weight_per_meter_kg,
            weightPerBundleKg: v.approx_weight_per_bundle_kg,
            pricePerBundleInr: v.price_per_bundle_inr,
            pricePerTonInr: v.price_per_ton_inr,
            commonUse: v.common_use,
            stockQuantity: v.stock_bundles,
            minOrderQuantity: v.min_order_quantity ?? 1,
            isActive: v.is_active !== false
          },
          create: {
            productId: listing.productId,
            diameterMm: v.diameter_mm,
            label: v.label,
            isLite: Boolean(v.is_lite),
            piecesPerBundle: v.pieces_per_bundle,
            weightPerMeterKg: v.weight_per_meter_kg,
            weightPerBundleKg: v.approx_weight_per_bundle_kg,
            pricePerBundleInr: v.price_per_bundle_inr,
            pricePerTonInr: v.price_per_ton_inr,
            commonUse: v.common_use,
            stockQuantity: v.stock_bundles,
            minOrderQuantity: v.min_order_quantity ?? 1,
            isActive: v.is_active !== false
          }
        });
      }
    } catch (err) {
      if (!isMissingTmtSchemaError(err)) throw err;
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          brand: input.brandName,
          description: input.description || productName
        }
      });
    }

    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor: Math.round(input.baseRatePerTonInr * 100),
          stockQuantity: totalStockBundles,
          deliveryRadiusKm: resolvedRadiusKm
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor: Math.round(input.baseRatePerTonInr * 100),
          stockQuantity: totalStockBundles
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackTmtListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      storeName: listing.store.name,
      storeCity: listing.store.city,
      storeState: listing.store.state,
      storeLat: listing.store.latitude != null ? Number(listing.store.latitude) : null,
      storeLng: listing.store.longitude != null ? Number(listing.store.longitude) : null,
      storeRadiusKm: listing.store.serviceRadiusKm ?? 25,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: updated.isActive,
      metadata: tmtMetadata,
      variants: mappedVariants,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/tmt-products/:listingId/quick-rate", async (req, res, next) => {
  try {
    const input = sellerTmtQuickRateSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);

    let listing: any;
    try {
      listing = await prisma.storeProduct.findFirst({
        where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err)) throw err;
      listing = await prisma.storeProduct.findFirst({
        where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");

    const fallback = getFallbackTmtListingById(listing.id);
    const existingMeta =
      (listing.product?.tmtMetadata as TmtMetadata | null | undefined) ?? fallback?.metadata;
    const existingVariants =
      mapDbVariantsToTmt(listing.product?.variants) ?? fallback?.variants ?? [];

    if (!existingMeta || existingVariants.length === 0) {
      throw new HttpError(400, "NOT_A_TMT_LISTING", "This listing does not have TMT variant configuration");
    }

    const { updatedMetadata, updatedVariants } = recalculateTmtVariantsFromQuickRate(
      existingVariants,
      existingMeta,
      input
    );

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: { tmtMetadata: updatedMetadata as any }
      });

      for (const v of updatedVariants) {
        await prisma.productVariant.updateMany({
          where: { productId: listing.productId, label: v.label },
          data: {
            pricePerBundleInr: v.price_per_bundle_inr,
            pricePerTonInr: v.price_per_ton_inr
          }
        });
      }
    } catch (err) {
      if (!isMissingTmtSchemaError(err)) throw err;
    }

    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: { priceMinor: Math.round(input.baseRatePerTonInr * 100) },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: { priceMinor: Math.round(input.baseRatePerTonInr * 100) },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackTmtListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      storeName: listing.store.name,
      storeCity: listing.store.city,
      storeState: listing.store.state,
      storeLat: listing.store.latitude != null ? Number(listing.store.latitude) : null,
      storeLng: listing.store.longitude != null ? Number(listing.store.longitude) : null,
      storeRadiusKm: listing.store.serviceRadiusKm ?? 25,
      deliveryRadiusKm: updated.deliveryRadiusKm ?? listing.store?.serviceRadiusKm ?? 25,
      isActive: updated.isActive,
      metadata: updatedMetadata,
      variants: updatedVariants,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

// ─── Bricks & Blocks Seller Configurator Endpoints ────────────────────────────

function slugifyBricksPart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

sellerRouter.post("/bricks-products", async (req, res, next) => {
  try {
    const input = sellerBricksListingSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(
        409,
        "STORE_INACTIVE",
        "Your partner account is approved, but the store is inactive. Contact Etukas support."
      );
    }

    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const dbCategory = await prisma.category.upsert({
      where: { slug: BRICKS_CATEGORY_SLUG },
      update: { isActive: true },
      create: {
        name: "Bricks and blocks",
        slug: BRICKS_CATEGORY_SLUG,
        icon: "LayoutGrid",
        isActive: true
      }
    });

    const productId = randomUUID();
    const imageId = parsedImage ? randomUUID() : undefined;
    const itemSlug = slugifyBricksPart(`${input.originOrBrand}-${input.title}`) || `bricks-${randomUUID().slice(0, 6)}`;
    const sku = `BRK-${slugifyBricksPart(input.originOrBrand).toUpperCase().replace(/-/g, "").slice(0, 6) || "YARD"}-${randomUUID().slice(0, 5).toUpperCase()}`;
    const productSlug = `${itemSlug}-${randomUUID().slice(0, 8)}`;
    const gstMultiplier = input.gstIncluded ? 1 : 1 + input.gstPercent / 100;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 30;
    const unitLabel =
      input.subCategory === "aac-blocks" || input.subCategory === "concrete-blocks"
        ? "block"
        : "brick";

    const mappedVariants: BricksVariant[] = input.variants.map((v) => ({
      id: `${productId}-${slugifyBricksPart(v.label) || randomUUID().slice(0, 5)}`,
      label: v.label,
      short_label: v.shortLabel,
      dimensions_label: v.dimensionsLabel,
      thickness_mm: v.thicknessMm,
      blocks_per_cbm: v.blocksPerCbm,
      weight_per_piece_kg: v.weightPerPieceKg,
      price_per_piece_inr: Math.round(v.pricePerPieceInr * gstMultiplier * 100) / 100,
      price_per_cbm_inr: Math.round(v.pricePerCbmInr * gstMultiplier),
      common_use: v.commonUse,
      stock_quantity: v.stockQuantity,
      min_order_quantity: v.minOrderQuantity,
      is_active: v.isActive
    }));

    const activeVariants = mappedVariants.filter((v) => v.is_active !== false);
    const totalStock = activeVariants.reduce((sum, v) => sum + v.stock_quantity, 0);
    const minActivePiecePrice =
      activeVariants.length > 0
        ? Math.min(...activeVariants.map((v) => v.price_per_piece_inr))
        : input.pricingUnit === "cbm"
        ? (input.baseRateInr * gstMultiplier) / Math.max(1, mappedVariants[0]?.blocks_per_cbm || 55)
        : input.baseRateInr * gstMultiplier;
    const storeMinOrderQty =
      input.moqUnit === "CBM"
        ? Math.max(1, Math.round(input.moq * (activeVariants[0]?.blocks_per_cbm || 55)))
        : Math.max(1, Math.round(input.moq));

    const bricksMetadata: BricksMetadata = {
      sub_category: input.subCategory,
      item_slug: itemSlug,
      origin_or_brand: input.originOrBrand,
      area_name: input.areaName?.trim() || undefined,
      kiln_mark: input.kilnMark?.trim() || undefined,
      is_code: input.isCode,
      compressive_strength_mpa: input.compressiveStrengthMpa,
      pricing_unit: input.pricingUnit,
      gst_percent: input.gstPercent,
      gst_included: true,
      moq: input.moq,
      moq_unit: input.moqUnit,
      unloading: {
        mode: input.unloadingMode,
        charge_per_1000_bricks_inr:
          input.unloadingMode === "extra" ? Math.round(input.unloadingChargePer1000Inr) : 0,
        charge_per_cbm_inr:
          input.unloadingMode === "extra" && input.unloadingChargePerCbmInr
            ? Math.round(input.unloadingChargePerCbmInr)
            : undefined
      },
      delivery_charge_per_brick_per_km_inr: Math.max(
        0,
        Number(input.deliveryChargePerBrickPerKmInr ?? 0) || 0
      ),
      bulk_slabs: input.bulkSlabs.map((s) => ({
        min_qty: s.minQty,
        unit: s.unit,
        discount_percent: s.discountPercent,
        label: s.label
      })),
      breakage_allowance_note: input.includeBreakageNote ? BRICKS_BREAKAGE_NOTE : undefined,
      variants: mappedVariants,
      updated_at: new Date().toISOString()
    };

    const imageCreateBlock =
      parsedImage && imageId
        ? {
            images: {
              create: {
                id: imageId,
                url: `/api/v1/products/${productId}/images/${imageId}`,
                altText: input.title,
                sortOrder: 0,
                metadata: {
                  imageData: parsedImage.buffer.toString("base64"),
                  mimeType: parsedImage.mimeType,
                  sizeBytes: parsedImage.sizeBytes
                }
              }
            }
          }
        : input.suggestedImageUrl
        ? {
            images: {
              create: {
                url: input.suggestedImageUrl,
                altText: input.title,
                sortOrder: 0
              }
            }
          }
        : {};

    const priceMinor = Math.max(1, Math.round(minActivePiecePrice * 100));
    const descriptionText =
      input.description ||
      `${input.title} (${input.originOrBrand}) • ${input.isCode} • ${input.compressiveStrengthMpa} • MOQ ${input.moq} ${input.moqUnit}`;

    let listing: any;
    try {
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: totalStock,
          minOrderQuantity: storeMinOrderQty,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: approved,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: input.title,
              slug: productSlug,
              brand: input.originOrBrand,
              description: descriptionText,
              unit: unitLabel,
              tmtMetadata: { _kind: "bricks", ...bricksMetadata } as any,
              ...imageCreateBlock
            }
          }
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: totalStock,
          minOrderQuantity: storeMinOrderQty,
          isActive: approved,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: input.title,
              slug: productSlug,
              brand: input.originOrBrand,
              description: descriptionText,
              unit: unitLabel,
              ...imageCreateBlock
            }
          }
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    const storedImageUrl =
      listing.product?.images?.[0]?.url ??
      (imageId ? `/api/v1/products/${productId}/images/${imageId}` : input.suggestedImageUrl ?? null);

    saveFallbackBricksListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storeState: store.state,
      storeLat: store.latitude != null ? Number(store.latitude) : null,
      storeLng: store.longitude != null ? Number(store.longitude) : null,
      storeRadiusKm: store.serviceRadiusKm ?? 25,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: listing.isActive,
      title: input.title,
      productSlug: listing.product?.slug ?? productSlug,
      presetSlug: input.presetSlug,
      imageUrl: storedImageUrl,
      metadata: bricksMetadata,
      variants: mappedVariants,
      updatedAt: new Date().toISOString()
    });

    return sendCreated(res, formatSellerListing(listing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/bricks-products/:listingId", async (req, res, next) => {
  try {
    const input = sellerBricksListingSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      include: { store: true, product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");

    const existingBricks = getFallbackBricksListingById(listing.id);
    const gstMultiplier = input.gstIncluded ? 1 : 1 + input.gstPercent / 100;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? listing.store?.serviceRadiusKm ?? 30;
    const itemSlug =
      (existingBricks?.metadata.origin_or_brand === input.originOrBrand
        ? existingBricks?.metadata.item_slug
        : undefined) ||
      slugifyBricksPart(`${input.originOrBrand}-${input.title}`) ||
      `bricks-${listing.id.slice(0, 6)}`;
    const unitLabel =
      input.subCategory === "aac-blocks" || input.subCategory === "concrete-blocks"
        ? "block"
        : "brick";

    const mappedVariants: BricksVariant[] = input.variants.map((v) => ({
      id: `${listing.productId}-${slugifyBricksPart(v.label) || randomUUID().slice(0, 5)}`,
      label: v.label,
      short_label: v.shortLabel,
      dimensions_label: v.dimensionsLabel,
      thickness_mm: v.thicknessMm,
      blocks_per_cbm: v.blocksPerCbm,
      weight_per_piece_kg: v.weightPerPieceKg,
      price_per_piece_inr: Math.round(v.pricePerPieceInr * gstMultiplier * 100) / 100,
      price_per_cbm_inr: Math.round(v.pricePerCbmInr * gstMultiplier),
      common_use: v.commonUse,
      stock_quantity: v.stockQuantity,
      min_order_quantity: v.minOrderQuantity,
      is_active: v.isActive
    }));

    const activeVariants = mappedVariants.filter((v) => v.is_active !== false);
    const totalStock = activeVariants.reduce((sum, v) => sum + v.stock_quantity, 0);
    const minActivePiecePrice =
      activeVariants.length > 0
        ? Math.min(...activeVariants.map((v) => v.price_per_piece_inr))
        : input.pricingUnit === "cbm"
        ? (input.baseRateInr * gstMultiplier) / Math.max(1, mappedVariants[0]?.blocks_per_cbm || 55)
        : input.baseRateInr * gstMultiplier;
    const storeMinOrderQty =
      input.moqUnit === "CBM"
        ? Math.max(1, Math.round(input.moq * (activeVariants[0]?.blocks_per_cbm || 55)))
        : Math.max(1, Math.round(input.moq));

    const bricksMetadata: BricksMetadata = {
      sub_category: input.subCategory,
      item_slug: itemSlug,
      origin_or_brand: input.originOrBrand,
      area_name: input.areaName?.trim() || undefined,
      kiln_mark: input.kilnMark?.trim() || undefined,
      is_code: input.isCode,
      compressive_strength_mpa: input.compressiveStrengthMpa,
      pricing_unit: input.pricingUnit,
      gst_percent: input.gstPercent,
      gst_included: true,
      moq: input.moq,
      moq_unit: input.moqUnit,
      unloading: {
        mode: input.unloadingMode,
        charge_per_1000_bricks_inr:
          input.unloadingMode === "extra" ? Math.round(input.unloadingChargePer1000Inr) : 0,
        charge_per_cbm_inr:
          input.unloadingMode === "extra" && input.unloadingChargePerCbmInr
            ? Math.round(input.unloadingChargePerCbmInr)
            : undefined
      },
      delivery_charge_per_brick_per_km_inr: Math.max(
        0,
        Number(input.deliveryChargePerBrickPerKmInr ?? 0) || 0
      ),
      bulk_slabs: input.bulkSlabs.map((s) => ({
        min_qty: s.minQty,
        unit: s.unit,
        discount_percent: s.discountPercent,
        label: s.label
      })),
      breakage_allowance_note: input.includeBreakageNote ? BRICKS_BREAKAGE_NOTE : undefined,
      variants: mappedVariants,
      updated_at: new Date().toISOString()
    };

    const uploadedImageUrl = await replaceListingImageIfProvided(
      listing.productId,
      input.title,
      input.imageBase64
    );

    const descriptionText =
      input.description ||
      `${input.title} (${input.originOrBrand}) • ${input.isCode} • ${input.compressiveStrengthMpa} • MOQ ${input.moq} ${input.moqUnit}`;

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: input.title,
          brand: input.originOrBrand,
          unit: unitLabel,
          description: descriptionText,
          tmtMetadata: { _kind: "bricks", ...bricksMetadata } as any
        }
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err)) throw err;
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: input.title,
          brand: input.originOrBrand,
          unit: unitLabel,
          description: descriptionText
        }
      });
    }

    const priceMinor = Math.max(1, Math.round(minActivePiecePrice * 100));
    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: totalStock,
          minOrderQuantity: storeMinOrderQty,
          deliveryRadiusKm: resolvedRadiusKm
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: totalStock,
          minOrderQuantity: storeMinOrderQty
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    const finalImageUrl =
      uploadedImageUrl ??
      updated.product?.images?.[0]?.url ??
      listing.product?.images?.[0]?.url ??
      existingBricks?.imageUrl ??
      null;

    saveFallbackBricksListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      storeName: listing.store.name,
      storeCity: listing.store.city,
      storeState: listing.store.state,
      storeLat: listing.store.latitude != null ? Number(listing.store.latitude) : null,
      storeLng: listing.store.longitude != null ? Number(listing.store.longitude) : null,
      storeRadiusKm: listing.store.serviceRadiusKm ?? 25,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: updated.isActive,
      title: input.title,
      productSlug: listing.product?.slug,
      presetSlug: input.presetSlug,
      imageUrl: finalImageUrl,
      metadata: bricksMetadata,
      variants: mappedVariants,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

// ─── Cement Seller Configurator Endpoints ─────────────────────────────────────

sellerRouter.post("/cement-products", async (req, res, next) => {
  try {
    const input = sellerCementListingSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(
        409,
        "STORE_INACTIVE",
        "Your partner account is approved, but the store is inactive. Contact Etukas support."
      );
    }

    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const dbCategory = await prisma.category.upsert({
      where: { slug: CEMENT_CATEGORY_SLUG },
      update: { isActive: true },
      create: {
        name: "Cement",
        slug: CEMENT_CATEGORY_SLUG,
        icon: "Package",
        isActive: true
      }
    });

    const productId = randomUUID();
    const imageId = parsedImage ? randomUUID() : undefined;
    const sku = `CEM-${input.brandSlug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) || "YARD"}-${randomUUID().slice(0, 5).toUpperCase()}`;
    const productName = `${input.brandName} (50 kg Bags)`;
    const productSlug = `${input.brandSlug}-cement-${randomUUID().slice(0, 8)}`;
    const gstMultiplier = input.gstIncluded ? 1 : 1 + input.gstPercent / 100;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 30;
    const isFresh = isBatchDateFresh(input.batchDate);

    const mappedVariants: CementVariant[] = input.variants.map((v) => ({
      id: `${productId}-${v.grade.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      grade: v.grade,
      name: v.name,
      is_code: v.isCode,
      best_for: v.bestFor,
      stage_tags: v.stageTags,
      base_price_per_bag_inr: Math.round(v.basePricePerBagInr * gstMultiplier),
      laminated_extra_per_bag_inr: Math.round(v.laminatedExtraPerBagInr),
      packaging_support: v.packagingSupport,
      default_packaging: v.defaultPackaging,
      stock_bags: v.stockBags,
      min_order_bags: v.minOrderBags,
      is_active: v.isActive
    }));

    const activeVariants = mappedVariants.filter((v) => v.is_active !== false);
    const totalStockBags = activeVariants.reduce((sum, v) => sum + v.stock_bags, 0);
    const normalizedSlabs = normalizeCementBulkSlabs(
      input.bulkSlabs.map((s) => ({
        min_bags: s.minBags,
        max_bags: s.maxBags ?? null,
        discount_per_bag_inr: Math.round(s.discountPerBagInr),
        label: s.label
      }))
    );
    const resolvedBaseBagPrice = Math.round(input.baseBagPriceInr * gstMultiplier);

    const cementMetadata: CementMetadata = {
      brand_slug: input.brandSlug,
      brand_name: input.brandName,
      tier: input.tier,
      base_bag_price_inr: resolvedBaseBagPrice,
      gst_included: true,
      gst_percent: input.gstPercent,
      moq_bags: input.moqBags,
      batch_date: input.batchDate,
      is_fresh_stock: isFresh,
      unloading: {
        mode: input.unloadingMode,
        charge_per_bag_inr:
          input.unloadingMode === "extra" ? Math.round(input.unloadingChargePerBagInr) : 0,
        upper_floor_extra_per_bag_inr: Math.round(input.upperFloorExtraPerBagInr)
      },
      bulk_slabs: normalizedSlabs,
      variants: mappedVariants,
      updated_at: new Date().toISOString()
    };

    const imageCreateBlock =
      parsedImage && imageId
        ? {
            images: {
              create: {
                id: imageId,
                url: `/api/v1/products/${productId}/images/${imageId}`,
                altText: productName,
                sortOrder: 0,
                metadata: {
                  imageData: parsedImage.buffer.toString("base64"),
                  mimeType: parsedImage.mimeType,
                  sizeBytes: parsedImage.sizeBytes
                }
              }
            }
          }
        : input.suggestedImageUrl
        ? {
            images: {
              create: {
                url: input.suggestedImageUrl,
                altText: productName,
                sortOrder: 0
              }
            }
          }
        : {};

    const minActiveBagPrice =
      activeVariants.length > 0
        ? Math.min(...activeVariants.map((v) => v.base_price_per_bag_inr))
        : resolvedBaseBagPrice;
    const priceMinor = Math.max(1, Math.round(minActiveBagPrice * 100));
    const descriptionText =
      input.description ||
      `${input.brandName} 50 kg bags (${activeVariants.map((v) => v.grade).join(", ")}) • Batch: ${input.batchDate} • MOQ ${input.moqBags} bags`;

    let listing: any;
    try {
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: totalStockBags,
          minOrderQuantity: Math.max(1, Math.round(input.moqBags)),
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: approved,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: input.brandName,
              description: descriptionText,
              unit: "Bag (50kg)",
              tmtMetadata: { _kind: "cement", ...cementMetadata } as any,
              ...imageCreateBlock
            }
          }
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: totalStockBags,
          minOrderQuantity: Math.max(1, Math.round(input.moqBags)),
          isActive: approved,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: input.brandName,
              description: descriptionText,
              unit: "Bag (50kg)",
              ...imageCreateBlock
            }
          }
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    const storedImageUrl =
      listing.product?.images?.[0]?.url ??
      (imageId ? `/api/v1/products/${productId}/images/${imageId}` : input.suggestedImageUrl ?? null);

    saveFallbackCementListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storeState: store.state,
      storeLat: store.latitude != null ? Number(store.latitude) : null,
      storeLng: store.longitude != null ? Number(store.longitude) : null,
      storeRadiusKm: store.serviceRadiusKm ?? 25,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: listing.isActive,
      imageUrl: storedImageUrl,
      metadata: cementMetadata,
      variants: mappedVariants,
      updatedAt: new Date().toISOString()
    });

    return sendCreated(res, formatSellerListing(listing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/cement-products/:listingId", async (req, res, next) => {
  try {
    const input = sellerCementListingSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      include: { store: true, product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");

    const existingCement = getFallbackCementListingById(listing.id);
    const gstMultiplier = input.gstIncluded ? 1 : 1 + input.gstPercent / 100;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? listing.store?.serviceRadiusKm ?? 30;
    const productName = `${input.brandName} (50 kg Bags)`;
    const isFresh = isBatchDateFresh(input.batchDate);

    const mappedVariants: CementVariant[] = input.variants.map((v) => ({
      id: `${listing.productId}-${v.grade.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      grade: v.grade,
      name: v.name,
      is_code: v.isCode,
      best_for: v.bestFor,
      stage_tags: v.stageTags,
      base_price_per_bag_inr: Math.round(v.basePricePerBagInr * gstMultiplier),
      laminated_extra_per_bag_inr: Math.round(v.laminatedExtraPerBagInr),
      packaging_support: v.packagingSupport,
      default_packaging: v.defaultPackaging,
      stock_bags: v.stockBags,
      min_order_bags: v.minOrderBags,
      is_active: v.isActive
    }));

    const activeVariants = mappedVariants.filter((v) => v.is_active !== false);
    const totalStockBags = activeVariants.reduce((sum, v) => sum + v.stock_bags, 0);
    const normalizedSlabs = normalizeCementBulkSlabs(
      input.bulkSlabs.map((s) => ({
        min_bags: s.minBags,
        max_bags: s.maxBags ?? null,
        discount_per_bag_inr: Math.round(s.discountPerBagInr),
        label: s.label
      }))
    );
    const resolvedBaseBagPrice = Math.round(input.baseBagPriceInr * gstMultiplier);

    const cementMetadata: CementMetadata = {
      brand_slug: input.brandSlug,
      brand_name: input.brandName,
      tier: input.tier,
      base_bag_price_inr: resolvedBaseBagPrice,
      gst_included: true,
      gst_percent: input.gstPercent,
      moq_bags: input.moqBags,
      batch_date: input.batchDate,
      is_fresh_stock: isFresh,
      unloading: {
        mode: input.unloadingMode,
        charge_per_bag_inr:
          input.unloadingMode === "extra" ? Math.round(input.unloadingChargePerBagInr) : 0,
        upper_floor_extra_per_bag_inr: Math.round(input.upperFloorExtraPerBagInr)
      },
      bulk_slabs: normalizedSlabs,
      variants: mappedVariants,
      updated_at: new Date().toISOString()
    };

    const uploadedImageUrl = await replaceListingImageIfProvided(
      listing.productId,
      productName,
      input.imageBase64
    );

    const descriptionText =
      input.description ||
      `${input.brandName} 50 kg bags (${activeVariants.map((v) => v.grade).join(", ")}) • Batch: ${input.batchDate} • MOQ ${input.moqBags} bags`;

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          brand: input.brandName,
          unit: "Bag (50kg)",
          description: descriptionText,
          tmtMetadata: { _kind: "cement", ...cementMetadata } as any
        }
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err)) throw err;
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          brand: input.brandName,
          unit: "Bag (50kg)",
          description: descriptionText
        }
      });
    }

    const minActiveBagPrice =
      activeVariants.length > 0
        ? Math.min(...activeVariants.map((v) => v.base_price_per_bag_inr))
        : resolvedBaseBagPrice;
    const priceMinor = Math.max(1, Math.round(minActiveBagPrice * 100));
    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: totalStockBags,
          minOrderQuantity: Math.max(1, Math.round(input.moqBags)),
          deliveryRadiusKm: resolvedRadiusKm
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTmtSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: totalStockBags,
          minOrderQuantity: Math.max(1, Math.round(input.moqBags))
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    const finalImageUrl =
      uploadedImageUrl ??
      updated.product?.images?.[0]?.url ??
      listing.product?.images?.[0]?.url ??
      existingCement?.imageUrl ??
      null;

    saveFallbackCementListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      storeName: listing.store.name,
      storeCity: listing.store.city,
      storeState: listing.store.state,
      storeLat: listing.store.latitude != null ? Number(listing.store.latitude) : null,
      storeLng: listing.store.longitude != null ? Number(listing.store.longitude) : null,
      storeRadiusKm: listing.store.serviceRadiusKm ?? 25,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: updated.isActive,
      imageUrl: finalImageUrl,
      metadata: cementMetadata,
      variants: mappedVariants,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

// ─── Sand & Aggregates Seller Configurator Endpoints ──────────────────────────

function buildSandMetadataFromInput(
  input: ReturnType<typeof sellerSandProductSchema.parse>
): SandMetadata {
  const vehicleLoadPricing: SandMetadata["vehicle_load_pricing"] = {};
  for (const loadDef of SAND_VEHICLE_LOADS) {
    const incoming = input.vehicleLoads?.[loadDef.key];
    if (incoming && incoming.enabled && incoming.priceInr > 0) {
      vehicleLoadPricing[loadDef.key] = {
        enabled: true,
        price_inr: Math.round(incoming.priceInr),
        capacity_tonnes: loadDef.capacityTonnes,
        label: loadDef.label
      };
    }
  }

  return {
    _kind: "sand",
    sand_category: input.sandCategory,
    washing_grade: input.washingGrade,
    quality_badge: getSandQualityBadge(input.sandCategory, input.washingGrade),
    pricing_unit: input.pricingUnit,
    base_price_inr: Math.round(input.basePriceInr),
    vehicle_load_pricing: vehicleLoadPricing,
    transport_charge_mode: input.transportChargeMode,
    transport_rate_per_km_inr:
      input.transportChargeMode === "extra_per_km"
        ? Math.max(0, Math.round(input.transportRatePerKmInr))
        : 0,
    delivery_radius_km: input.deliveryRadiusKm,
    moq_value: Math.max(1, Math.round(input.moqValue)),
    moq_unit: input.moqUnit,
    in_stock: input.inStock,
    updated_at: new Date().toISOString()
  };
}

function resolveSandStorePriceMinor(meta: SandMetadata): number {
  if (meta.base_price_inr > 0) {
    return Math.round(meta.base_price_inr * 100);
  }
  const enabledPrices = Object.values(meta.vehicle_load_pricing ?? {})
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry?.enabled && entry.price_inr > 0))
    .map((entry) => entry.price_inr);
  if (enabledPrices.length > 0) {
    return Math.round(Math.min(...enabledPrices) * 100);
  }
  return 100;
}

sellerRouter.post("/sand-products", async (req, res, next) => {
  try {
    const input = sellerSandProductSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(
        409,
        "STORE_INACTIVE",
        "Your partner account is approved, but the store is inactive. Contact Etukas support."
      );
    }

    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const dbCategory = await prisma.category.upsert({
      where: { slug: SAND_CATEGORY_SLUG },
      update: { isActive: true },
      create: {
        name: "Sand & Aggregates",
        slug: SAND_CATEGORY_SLUG,
        icon: "Mountain",
        isActive: true
      }
    });

    const sandMetadata = buildSandMetadataFromInput(input);
    const categoryLabel = getSandCategoryLabel(input.sandCategory);
    const productName = input.title?.trim() || categoryLabel;
    const productId = randomUUID();
    const imageId = parsedImage ? randomUUID() : undefined;
    const sku = `SND-${input.sandCategory.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}-${randomUUID().slice(0, 5).toUpperCase()}`;
    const productSlug = `${input.sandCategory.replace(/_/g, "-")}-${randomUUID().slice(0, 8)}`;
    const priceMinor = resolveSandStorePriceMinor(sandMetadata);
    const unitText =
      input.pricingUnit === "per_cft"
        ? "CFT"
        : input.pricingUnit === "per_vehicle_load"
        ? "Load"
        : "Tonne";
    const descriptionText =
      input.description?.trim() ||
      `${sandMetadata.quality_badge} • MOQ ${sandMetadata.moq_value} ${sandMetadata.moq_unit} • ${
        sandMetadata.transport_charge_mode === "included"
          ? "Transport included"
          : `Transport ₹${sandMetadata.transport_rate_per_km_inr}/km extra`
      }`;

    const imageCreateBlock =
      parsedImage && imageId
        ? {
            images: {
              create: {
                id: imageId,
                url: `/api/v1/products/${productId}/images/${imageId}`,
                altText: productName,
                sortOrder: 0,
                metadata: {
                  imageData: parsedImage.buffer.toString("base64"),
                  mimeType: parsedImage.mimeType,
                  sizeBytes: parsedImage.sizeBytes
                }
              }
            }
          }
        : {};

    const stockQty = input.inStock ? Math.max(500, sandMetadata.moq_value * 25) : 0;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 35;

    let listing: any;
    try {
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: stockQty,
          minOrderQuantity: sandMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: approved && input.inStock,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: store.name,
              description: descriptionText,
              unit: unitText,
              tmtMetadata: sandMetadata as any,
              sandAttributes: sandMetadata as any,
              ...imageCreateBlock
            }
          }
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (
        !isMissingSandSchemaError(err) &&
        !isMissingTmtSchemaError(err) &&
        !isMissingColumnError(err, "deliveryRadiusKm")
      ) {
        throw err;
      }
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: stockQty,
          minOrderQuantity: sandMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          isActive: approved && input.inStock,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: store.name,
              description: descriptionText,
              unit: unitText,
              tmtMetadata: sandMetadata as any,
              ...imageCreateBlock
            }
          }
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackSandListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: store.id,
      title: productName,
      description: descriptionText,
      priceMinor,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: listing.isActive,
      metadata: sandMetadata,
      updatedAt: new Date().toISOString()
    });

    return sendCreated(res, formatSellerListing(listing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/sand-products/:listingId", async (req, res, next) => {
  try {
    const input = sellerSandProductSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      include: { store: true, product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Sand listing not found");

    const sandMetadata = buildSandMetadataFromInput(input);
    const categoryLabel = getSandCategoryLabel(input.sandCategory);
    const productName = input.title?.trim() || categoryLabel;
    const priceMinor = resolveSandStorePriceMinor(sandMetadata);
    const unitText =
      input.pricingUnit === "per_cft"
        ? "CFT"
        : input.pricingUnit === "per_vehicle_load"
        ? "Load"
        : "Tonne";
    const descriptionText =
      input.description?.trim() ||
      `${sandMetadata.quality_badge} • MOQ ${sandMetadata.moq_value} ${sandMetadata.moq_unit}`;
    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    const stockQty = input.inStock ? Math.max(500, sandMetadata.moq_value * 25) : 0;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? listing.deliveryRadiusKm ?? 35;

    if (parsedImage) {
      const imageId = randomUUID();
      await prisma.productImage.deleteMany({ where: { productId: listing.productId } });
      await prisma.productImage.create({
        data: {
          id: imageId,
          productId: listing.productId,
          url: `/api/v1/products/${listing.productId}/images/${imageId}`,
          altText: productName,
          sortOrder: 0,
          metadata: {
            imageData: parsedImage.buffer.toString("base64"),
            mimeType: parsedImage.mimeType,
            sizeBytes: parsedImage.sizeBytes
          }
        }
      });
    }

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          description: descriptionText,
          unit: unitText,
          tmtMetadata: sandMetadata as any,
          sandAttributes: sandMetadata as any
        }
      });
    } catch (err) {
      if (!isMissingSandSchemaError(err) && !isMissingTmtSchemaError(err)) throw err;
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          description: descriptionText,
          unit: unitText,
          tmtMetadata: sandMetadata as any
        }
      });
    }

    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: stockQty,
          minOrderQuantity: sandMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: approved && input.inStock
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingSandSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: stockQty,
          minOrderQuantity: sandMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          isActive: approved && input.inStock
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackSandListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      title: productName,
      description: descriptionText,
      priceMinor,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: updated.isActive,
      metadata: sandMetadata,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

// ─── Crushed Stone / Aggregates Seller Configurator Endpoints ─────────────────

function buildAggregateMetadataFromInput(
  input: ReturnType<typeof sellerAggregateProductSchema.parse>,
  resolvedGstin: string,
  resolvedMdlLicense: string
): AggregateMetadata {
  const vehicleLoadPricing: AggregateMetadata["vehicle_load_pricing"] = {};
  for (const loadDef of AGGREGATE_VEHICLE_LOADS) {
    const incoming = input.vehicleLoads?.[loadDef.key];
    if (incoming && incoming.enabled && incoming.priceInr > 0) {
      vehicleLoadPricing[loadDef.key] = {
        enabled: true,
        price_inr: Math.round(incoming.priceInr),
        capacity_tonnes: loadDef.capacityTonnes,
        label: loadDef.label
      };
    }
  }

  return {
    _kind: "aggregates",
    aggregate_size: input.aggregateSize,
    size_badge: getAggregateSizeBadge(input.aggregateSize),
    crushing_type: input.crushingType,
    is_383_compliant: input.is383Compliant,
    quality_badges: buildAggregateQualityBadges(input.crushingType, input.is383Compliant),
    pricing_unit: input.pricingUnit,
    base_price_inr: Math.round(input.basePriceInr),
    vehicle_load_pricing: vehicleLoadPricing,
    transport_charge_mode: input.transportChargeMode,
    transport_rate_per_km_inr:
      input.transportChargeMode === "extra_per_km"
        ? Math.max(0, Math.round(input.transportRatePerKmInr))
        : 0,
    delivery_radius_km: input.deliveryRadiusKm,
    moq_value: Math.max(1, Math.round(input.moqValue)),
    moq_unit: input.moqUnit,
    transit_pass_included: input.transitPassIncluded,
    crusher_or_mdl_license: resolvedMdlLicense || null,
    gstin: resolvedGstin || null,
    in_stock: input.inStock,
    updated_at: new Date().toISOString()
  };
}

async function resolveAndPersistAggregateCompliance(
  profile: any,
  input: { gstin?: string; crusherOrMdlLicense?: string }
): Promise<{ resolvedGstin: string; resolvedMdlLicense: string }> {
  const incomingGstin = input.gstin?.trim().toUpperCase() || "";
  const incomingMdl = input.crusherOrMdlLicense?.trim().toUpperCase() || "";

  if (incomingGstin && incomingGstin.length < 10) {
    throw new HttpError(
      400,
      "INVALID_GSTIN",
      "Partner GSTIN must be at least 10 characters if provided."
    );
  }
  if (incomingMdl && incomingMdl.length < 4) {
    throw new HttpError(
      400,
      "INVALID_MDL_LICENSE",
      "Crusher Permit / MDL Number must be at least 4 characters if provided."
    );
  }

  const resolvedGstin = incomingGstin || (profile.gstin?.trim() || "").toUpperCase();
  const resolvedMdlLicense =
    incomingMdl || ((profile as any).crusherOrMdlLicense?.trim() || "").toUpperCase();

  const shouldSaveGstin = Boolean(
    resolvedGstin && resolvedGstin !== (profile.gstin ?? "").toUpperCase()
  );
  const shouldSaveMdl = Boolean(
    resolvedMdlLicense &&
      resolvedMdlLicense !== ((profile as any).crusherOrMdlLicense ?? "").toUpperCase()
  );

  if (shouldSaveGstin || shouldSaveMdl) {
    try {
      await prisma.sellerProfile.update({
        where: { id: profile.id },
        data: {
          ...(shouldSaveGstin ? { gstin: resolvedGstin } : {}),
          ...(shouldSaveMdl ? { crusherOrMdlLicense: resolvedMdlLicense } : {})
        }
      });
    } catch (err) {
      if (!isMissingAggregatesSchemaError(err)) throw err;
      if (shouldSaveGstin) {
        await prisma.sellerProfile.update({
          where: { id: profile.id },
          data: { gstin: resolvedGstin }
        });
      }
    }
  }

  return { resolvedGstin, resolvedMdlLicense };
}

function resolveAggregateStorePriceMinor(meta: AggregateMetadata): number {
  if (meta.base_price_inr > 0) {
    return Math.round(meta.base_price_inr * 100);
  }
  const enabledPrices = Object.values(meta.vehicle_load_pricing ?? {})
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry?.enabled && entry.price_inr > 0))
    .map((entry) => entry.price_inr);
  if (enabledPrices.length > 0) {
    return Math.round(Math.min(...enabledPrices) * 100);
  }
  return 100;
}

sellerRouter.post("/aggregate-products", async (req, res, next) => {
  try {
    const input = sellerAggregateProductSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(
        409,
        "STORE_INACTIVE",
        "Your partner account is approved, but the store is inactive. Contact Etukas support."
      );
    }

    const { resolvedGstin, resolvedMdlLicense } =
      await resolveAndPersistAggregateCompliance(profile, input);

    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const dbCategory = await prisma.category.upsert({
      where: { slug: AGGREGATES_CATEGORY_SLUG },
      update: { isActive: true },
      create: {
        name: "Stone / Aggregate",
        slug: AGGREGATES_CATEGORY_SLUG,
        icon: "Mountain",
        isActive: true
      }
    });

    const aggregateMetadata = buildAggregateMetadataFromInput(
      input,
      resolvedGstin,
      resolvedMdlLicense
    );
    const sizeLabel = getAggregateSizeLabel(input.aggregateSize);
    const productName = input.title?.trim() || `Crushed Stone ${sizeLabel}`;
    const productId = randomUUID();
    const imageId = parsedImage ? randomUUID() : undefined;
    const sku = `AGG-${input.aggregateSize.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)}-${randomUUID().slice(0, 5).toUpperCase()}`;
    const productSlug = `crushed-stone-${input.aggregateSize.replace(/_/g, "-")}-${randomUUID().slice(0, 8)}`;
    const priceMinor = resolveAggregateStorePriceMinor(aggregateMetadata);
    const unitText = getAggregatePricingUnitShort(input.pricingUnit);
    const descriptionText =
      input.description?.trim() ||
      `${aggregateMetadata.quality_badges.join(" • ")} • MOQ ${aggregateMetadata.moq_value} ${aggregateMetadata.moq_unit} • ${
        aggregateMetadata.transport_charge_mode === "included"
          ? "Transport included"
          : `Transport ₹${aggregateMetadata.transport_rate_per_km_inr}/km extra`
      }`;

    const imageCreateBlock =
      parsedImage && imageId
        ? {
            images: {
              create: {
                id: imageId,
                url: `/api/v1/products/${productId}/images/${imageId}`,
                altText: productName,
                sortOrder: 0,
                metadata: {
                  imageData: parsedImage.buffer.toString("base64"),
                  mimeType: parsedImage.mimeType,
                  sizeBytes: parsedImage.sizeBytes
                }
              }
            }
          }
        : {};

    const stockQty = input.inStock ? Math.max(500, aggregateMetadata.moq_value * 25) : 0;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 30;

    let listing: any;
    try {
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: stockQty,
          minOrderQuantity: aggregateMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: approved && input.inStock,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: store.name,
              description: descriptionText,
              unit: unitText,
              tmtMetadata: aggregateMetadata as any,
              aggregateSize: input.aggregateSize,
              crushingType: input.crushingType,
              pricingUnit: input.pricingUnit,
              vehicleLoadPricing: aggregateMetadata.vehicle_load_pricing as any,
              transitPassIncluded: input.transitPassIncluded,
              aggregateAttributes: aggregateMetadata as any,
              ...imageCreateBlock
            }
          }
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (
        !isMissingAggregatesSchemaError(err) &&
        !isMissingTmtSchemaError(err) &&
        !isMissingColumnError(err, "deliveryRadiusKm")
      ) {
        throw err;
      }
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          stockQuantity: stockQty,
          minOrderQuantity: aggregateMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          isActive: approved && input.inStock,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: store.name,
              description: descriptionText,
              unit: unitText,
              tmtMetadata: aggregateMetadata as any,
              ...imageCreateBlock
            }
          }
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackAggregateListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: store.id,
      title: productName,
      description: descriptionText,
      priceMinor,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: listing.isActive,
      metadata: aggregateMetadata,
      updatedAt: new Date().toISOString()
    });

    return sendCreated(res, formatSellerListing(listing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/aggregate-products/:listingId", async (req, res, next) => {
  try {
    const input = sellerAggregateProductSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      include: { store: true, product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Aggregate listing not found");

    const { resolvedGstin, resolvedMdlLicense } =
      await resolveAndPersistAggregateCompliance(profile, input);

    const aggregateMetadata = buildAggregateMetadataFromInput(
      input,
      resolvedGstin,
      resolvedMdlLicense
    );
    const sizeLabel = getAggregateSizeLabel(input.aggregateSize);
    const productName = input.title?.trim() || `Crushed Stone ${sizeLabel}`;
    const priceMinor = resolveAggregateStorePriceMinor(aggregateMetadata);
    const unitText = getAggregatePricingUnitShort(input.pricingUnit);
    const descriptionText =
      input.description?.trim() ||
      `${aggregateMetadata.quality_badges.join(" • ")} • MOQ ${aggregateMetadata.moq_value} ${aggregateMetadata.moq_unit}`;
    const parsedImage = parseSellerBase64Image(input.imageBase64);
    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    const stockQty = input.inStock ? Math.max(500, aggregateMetadata.moq_value * 25) : 0;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? listing.deliveryRadiusKm ?? 30;

    if (parsedImage) {
      const imageId = randomUUID();
      await prisma.productImage.deleteMany({ where: { productId: listing.productId } });
      await prisma.productImage.create({
        data: {
          id: imageId,
          productId: listing.productId,
          url: `/api/v1/products/${listing.productId}/images/${imageId}`,
          altText: productName,
          sortOrder: 0,
          metadata: {
            imageData: parsedImage.buffer.toString("base64"),
            mimeType: parsedImage.mimeType,
            sizeBytes: parsedImage.sizeBytes
          }
        }
      });
    }

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          description: descriptionText,
          unit: unitText,
          tmtMetadata: aggregateMetadata as any,
          aggregateSize: input.aggregateSize,
          crushingType: input.crushingType,
          pricingUnit: input.pricingUnit,
          vehicleLoadPricing: aggregateMetadata.vehicle_load_pricing as any,
          transitPassIncluded: input.transitPassIncluded,
          aggregateAttributes: aggregateMetadata as any
        }
      });
    } catch (err) {
      if (!isMissingAggregatesSchemaError(err) && !isMissingTmtSchemaError(err)) throw err;
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          description: descriptionText,
          unit: unitText,
          tmtMetadata: aggregateMetadata as any
        }
      });
    }

    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: stockQty,
          minOrderQuantity: aggregateMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: approved && input.inStock
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingAggregatesSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          stockQuantity: stockQty,
          minOrderQuantity: aggregateMetadata.moq_value,
          deliveryEta: input.deliveryEta,
          isActive: approved && input.inStock
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackAggregateListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      title: productName,
      description: descriptionText,
      priceMinor,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: updated.isActive,
      metadata: aggregateMetadata,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

// ─── River Sand Transport Partner & Booking Management ────────────────────────

sellerRouter.get("/river-sand-services", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const services = await listSellerRiverSandPartners(profile.id);
    return sendOk(res, services);
  } catch (error) {
    next(error);
  }
});

sellerRouter.post("/river-sand-services", async (req, res, next) => {
  try {
    const input = riverSandTransportPartnerSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores) ? (profile as any).stores : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const created = await createSellerRiverSandPartner(profile.id, store, input);
    return sendCreated(res, created);
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/river-sand-services/:id", async (req, res, next) => {
  try {
    const input = riverSandTransportPartnerSchema.partial().parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const updated = await updateSellerRiverSandPartner(req.params.id, profile.id, input);
    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

sellerRouter.delete("/river-sand-services/:id", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    await deleteSellerRiverSandPartner(req.params.id, profile.id);
    return sendOk(res, { deleted: true });
  } catch (error) {
    next(error);
  }
});

sellerRouter.get("/river-sand-bookings", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const bookings = await listSellerRiverSandBookings(profile.id);
    return sendOk(res, bookings);
  } catch (error) {
    next(error);
  }
});

const updateRiverSandBookingStatusSchema = z.object({
  status: z.enum([
    "PENDING_ASSISTANCE",
    "CONFIRMED",
    "VEHICLE_ASSIGNED",
    "DISPATCHED",
    "DELIVERED",
    "CANCELLED"
  ])
});

sellerRouter.patch("/river-sand-bookings/:id/status", async (req, res, next) => {
  try {
    const { status } = updateRiverSandBookingStatusSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const updated = await updateRiverSandBookingStatus(req.params.id, profile.id, status);
    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

// Serve product image binary from DB metadata
sellerRouter.get("/products/:listingId/images/:imageId/data", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      select: { productId: true }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");
    const image = await prisma.productImage.findFirst({
      where: { id: req.params.imageId, productId: listing.productId }
    });
    if (!image) throw new HttpError(404, "IMAGE_NOT_FOUND", "Image not found");
    const meta = image.metadata as { imageData?: string; mimeType?: string } | null;
    if (!meta?.imageData || !meta.mimeType) throw new HttpError(404, "IMAGE_DATA_NOT_FOUND", "Image data not found");
    res.setHeader("Content-Type", meta.mimeType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.send(Buffer.from(meta.imageData, "base64"));
  } catch (error) {
    next(error);
  }
});

// Upload a new image for an existing product listing
sellerRouter.post("/products/:listingId/images", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      select: {
        productId: true,
        product: {
          select: {
            name: true,
            _count: { select: { images: true } }
          }
        }
      }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");

    const { imageBase64 } = z.object({ imageBase64: z.string() }).parse(req.body);
    const match = imageBase64.match(/^data:([a-zA-Z0-9.+/-]+\/[a-zA-Z0-9.+/-]+);base64,(.+)$/);
    if (!match) throw new HttpError(400, "INVALID_IMAGE", "Invalid image data format");
    const [, mimeType, b64data] = match;
    if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
      throw new HttpError(400, "INVALID_IMAGE_TYPE", `Image must be one of: ${ALLOWED_IMAGE_TYPES.join(", ")}`);
    }
    const imageBuffer = Buffer.from(b64data, "base64");
    if (imageBuffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw new HttpError(400, "IMAGE_TOO_LARGE", "Image must be under 500 KB");
    }

    const imageId = randomUUID();
    const publicUrl = `/api/v1/products/${listing.productId}/images/${imageId}`;
    const image = await prisma.productImage.create({
      data: {
        id: imageId,
        productId: listing.productId,
        url: publicUrl,
        altText: listing.product.name,
        sortOrder: listing.product._count.images,
        metadata: {
          imageData: imageBuffer.toString("base64"),
          mimeType,
          sizeBytes: imageBuffer.length
        }
      },
      select: { id: true, productId: true, url: true, altText: true, sortOrder: true }
    });
    return sendCreated(res, {
      id: image.id,
      productId: image.productId,
      url: image.url,
      altText: image.altText,
      sortOrder: image.sortOrder,
      sizeBytes: imageBuffer.length,
      mimeType
    });
  } catch (error) {
    next(error);
  }
});

// Delete a product image
sellerRouter.delete("/products/:listingId/images/:imageId", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      select: { productId: true }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Listing not found");
    const image = await prisma.productImage.findFirst({
      where: { id: req.params.imageId, productId: listing.productId }
    });
    if (!image) throw new HttpError(404, "IMAGE_NOT_FOUND", "Image not found");
    await prisma.productImage.delete({ where: { id: image.id } });
    return sendOk(res, { id: image.id });
  } catch (error) {
    next(error);
  }
});

async function getMergedSellerOrders(
  profile: { id: string; sellerId?: string | null },
  knownStoreIds?: string[]
): Promise<OrderRecord[]> {
  let storeIds = knownStoreIds;
  if (!storeIds) {
    try {
      storeIds = (
        await prisma.store.findMany({
          where: { sellerProfileId: profile.id },
          select: { id: true }
        })
      ).map((store) => store.id);
    } catch {
      storeIds = [];
    }
  }

  const orderMap = new Map<string, OrderRecord>();

  // 1. Primary: PostgreSQL orders for this partner's stores
  try {
    const dbOrders = await prisma.order.findMany({
      where: { store: { sellerProfileId: profile.id } },
      include: ORDER_DB_INCLUDE,
      orderBy: { createdAt: "desc" }
    });
    for (const ord of dbOrders) {
      const mapped = mapDbOrderToRecord(ord);
      orderMap.set(mapped.id, mapped);
    }
  } catch {}

  // 2. Fallback: file/memory orders strictly belonging to this partner (never leak other partners' orders)
  const fileOrders = loadOrders().filter((o) => orderMatchesSeller(o, profile, storeIds!));
  for (const ord of fileOrders) {
    if (!orderMap.has(ord.id)) {
      orderMap.set(ord.id, { ...ord, status: normalizeDeliveryStatus(ord.status) });
    }
  }

  return Array.from(orderMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

sellerRouter.get("/orders", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const orders = await getMergedSellerOrders(profile);
    return sendOk(res, orders);
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/orders/:id/tracking", async (req, res, next) => {
  try {
    const existing = await findOrderById(req.params.id);
    if (!existing) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    const isAdmin = req.user!.roles.includes(Role.ADMIN);
    if (!isAdmin) {
      const canManage = await canPartnerManageOrder(existing, req.user!);
      if (!canManage) {
        throw new HttpError(403, "FORBIDDEN", "You do not have permission to update this order");
      }
    }
    const input = orderTrackingUpdateSchema.parse(req.body);
    const updated = await updateOrderTracking(req.params.id, input, isAdmin ? "Admin" : "Partner", { isAdmin });
    if (!updated) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/orders/:id/status", async (req, res, next) => {
  try {
    const existing = await findOrderById(req.params.id);
    if (!existing) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    const isAdmin = req.user!.roles.includes(Role.ADMIN);
    if (!isAdmin) {
      const canManage = await canPartnerManageOrder(existing, req.user!);
      if (!canManage) {
        throw new HttpError(403, "FORBIDDEN", "You do not have permission to update this order");
      }
    }
    const parsed = orderTrackingUpdateSchema.parse({
      ...req.body,
      status: req.body?.status === "ACCEPTED" ? "CONFIRMED" : req.body?.status
    });
    const updated = await updateOrderTracking(req.params.id, parsed, isAdmin ? "Admin" : "Partner", { isAdmin });
    if (!updated) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

sellerRouter.get("/notifications", async (req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 30
    });
    return sendOk(res, notifications);
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/notifications/read", async (req, res, next) => {
  try {
    const { ids } = z.object({ ids: z.array(z.string()).optional() }).parse(req.body ?? {});
    await prisma.notification.updateMany({
      where: {
        userId: req.user!.id,
        readAt: null,
        ...(ids && ids.length > 0 ? { id: { in: ids } } : {})
      },
      data: { readAt: new Date() }
    });
    return sendOk(res, { success: true });
  } catch (error) {
    next(error);
  }
});

sellerRouter.get("/inventory", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id);
    const inventory = await prisma.storeProduct.findMany({ where: { store: { sellerProfileId: profile.id } }, include: { product: true, store: true } });
    return sendOk(res, inventory);
  } catch (error) {
    next(error);
  }
});

// ─── Tiles & Marbles Dual-Mode (TILE Box/SKU & MARBLE Lot/Slab) Endpoints ─────

function buildTileMarbleMetadataFromInput(
  input: SellerTileMarbleProductInput,
  urls: {
    flatImageUrl: string;
    roomViewImageUrl?: string | null;
    extraImages?: string[];
  }
): TileMarbleMetadata {
  const isTile = input.productMode === "TILE";
  const sqFtPerBox = isTile ? Number(input.sqFtPerBox ?? 16) : undefined;
  const pricePerBox =
    isTile && sqFtPerBox
      ? calcTilePricePerBox(input.pricePerSqFt, sqFtPerBox)
      : undefined;

  return {
    _kind: "tiles_marbles",
    productMode: input.productMode,
    brand: input.brand.trim(),
    designName: input.designName.trim(),
    bodyType: input.bodyType,
    application: input.application,
    finish: input.finish,
    sizeMm: input.sizeMm.trim(),
    sizeFt: input.sizeFt.trim(),
    thicknessMm: Number(input.thicknessMm || (isTile ? 9 : 18)),
    pricePerSqFt: Number(input.pricePerSqFt),
    gstIncluded: Boolean(input.gstIncluded),
    ...(isTile
      ? {
          sqFtPerBox,
          piecesPerBox: Number(input.piecesPerBox ?? 2),
          pricePerBox,
          weightPerBoxKg: Number(input.weightPerBoxKg ?? 30),
          stockBoxes: Number(input.stockBoxes ?? 0),
          batchCode: input.batchCode?.trim() || null,
          shadeVariation: input.shadeVariation ?? "V2",
          conceptGroupId: input.conceptGroupId?.trim() || null,
          conceptRole: input.conceptRole ?? null
        }
      : {
          lotNumber: input.lotNumber?.trim() || null,
          availableLotSqFt: Number(input.availableLotSqFt ?? 0),
          avgSlabSqFt: Number(input.avgSlabSqFt ?? 50),
          origin:
            input.origin ??
            (input.bodyType === "Italian Marble" ? "Italian / Imported" : "Indian")
        }),
    flatImageUrl: urls.flatImageUrl,
    roomViewImageUrl: urls.roomViewImageUrl ?? null,
    ...(urls.extraImages && urls.extraImages.length > 0
      ? { extraImages: urls.extraImages }
      : {}),
    updatedAt: new Date().toISOString()
  };
}

function buildTileMarbleListingPresentation(meta: TileMarbleMetadata) {
  const isTile = meta.productMode === "TILE";
  const productName = `${meta.brand} ${meta.designName}`;
  const priceMinor = isTile
    ? Math.max(100, Math.round((meta.pricePerBox ?? calcTilePricePerBox(meta.pricePerSqFt, meta.sqFtPerBox ?? 16)) * 100))
    : Math.max(100, Math.round(meta.pricePerSqFt * 100));
  const stockQuantity = isTile
    ? Math.max(0, Math.round(meta.stockBoxes ?? 0))
    : Math.max(0, Math.round(meta.availableLotSqFt ?? 0));
  const unit = isTile ? "box" : "sq. ft.";
  const description = isTile
    ? `${meta.brand} ${meta.designName} (${meta.bodyType}, ${meta.finish}, ${meta.sizeFt}). ${meta.sqFtPerBox} sq. ft./box.`
    : `${meta.brand} ${meta.designName} (${meta.origin ?? "Natural"} Marble, ${meta.finish}, ${meta.thicknessMm} mm). Lot ${meta.lotNumber || "Standard"}.`;
  return { productName, priceMinor, stockQuantity, unit, description };
}

sellerRouter.post("/tile-marble-products", async (req, res, next) => {
  try {
    const input = sellerTileMarbleProductSchema.parse(req.body);
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const profileStores = Array.isArray((profile as any).stores)
      ? (profile as any).stores
      : [];
    const store =
      profileStores[0] ??
      (await prisma.store.findFirst({
        where: { sellerProfileId: profile.id },
        orderBy: { createdAt: "asc" }
      }));
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");

    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    if (approved && !store.isActive) {
      throw new HttpError(
        409,
        "STORE_INACTIVE",
        "Your partner account is approved, but the store is inactive. Contact Etukas support."
      );
    }

    const parsedFlat = parseSellerBase64Image(input.flatImageBase64);
    const parsedRoom = parseSellerBase64Image(input.roomViewImageBase64);
    const parsedExtras = (input.extraImagesBase64 ?? [])
      .map((img) => parseSellerBase64Image(img))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const dbCategory = await prisma.category.upsert({
      where: { slug: TILES_MARBLES_CATEGORY_SLUG },
      update: { isActive: true },
      create: {
        name: "Tiles and flooring",
        slug: TILES_MARBLES_CATEGORY_SLUG,
        icon: "Layers",
        isActive: true
      }
    });

    const productId = randomUUID();
    const flatImageId = parsedFlat ? randomUUID() : undefined;
    const roomImageId = parsedRoom ? randomUUID() : undefined;

    const flatImageUrl =
      parsedFlat && flatImageId
        ? `/api/v1/products/${productId}/images/${flatImageId}`
        : input.flatImageUrl || "";
    const roomViewImageUrl =
      parsedRoom && roomImageId
        ? `/api/v1/products/${productId}/images/${roomImageId}`
        : null;

    const extraImageRecords = parsedExtras.map((parsed, idx) => {
      const id = randomUUID();
      return {
        id,
        url: `/api/v1/products/${productId}/images/${id}`,
        sortOrder: 2 + idx,
        parsed
      };
    });

    const tileMarbleMeta = buildTileMarbleMetadataFromInput(input, {
      flatImageUrl,
      roomViewImageUrl,
      extraImages: extraImageRecords.map((r) => r.url)
    });
    const { productName, priceMinor, stockQuantity, unit, description } =
      buildTileMarbleListingPresentation(tileMarbleMeta);

    const imageCreates: any[] = [];
    if (parsedFlat && flatImageId) {
      imageCreates.push({
        id: flatImageId,
        url: flatImageUrl,
        altText: `${productName} Flat View`,
        sortOrder: 0,
        metadata: {
          imageData: parsedFlat.buffer.toString("base64"),
          mimeType: parsedFlat.mimeType,
          sizeBytes: parsedFlat.sizeBytes
        }
      });
    } else if (flatImageUrl) {
      imageCreates.push({
        url: flatImageUrl,
        altText: `${productName} Flat View`,
        sortOrder: 0
      });
    }
    if (parsedRoom && roomImageId && roomViewImageUrl) {
      imageCreates.push({
        id: roomImageId,
        url: roomViewImageUrl,
        altText: `${productName} Room View`,
        sortOrder: 1,
        metadata: {
          imageData: parsedRoom.buffer.toString("base64"),
          mimeType: parsedRoom.mimeType,
          sizeBytes: parsedRoom.sizeBytes
        }
      });
    }
    for (const extra of extraImageRecords) {
      imageCreates.push({
        id: extra.id,
        url: extra.url,
        altText: `${productName} Extra View`,
        sortOrder: extra.sortOrder,
        metadata: {
          imageData: extra.parsed.buffer.toString("base64"),
          mimeType: extra.parsed.mimeType,
          sizeBytes: extra.parsed.sizeBytes
        }
      });
    }

    const skuPrefix = input.productMode === "MARBLE" ? "MRB" : "TIL";
    const sku = `${skuPrefix}-${input.brand.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "GEN"}-${randomUUID().slice(0, 5).toUpperCase()}`;
    const productSlug = `${input.brand}-${input.designName}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) + `-${randomUUID().slice(0, 6)}`;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? store.serviceRadiusKm ?? 30;
    const isListingActive = approved && input.inStock;

    let listing: any;
    try {
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          taxRateBps: input.gstIncluded ? 0 : 1800,
          stockQuantity,
          minOrderQuantity: 1,
          deliveryEta: input.deliveryEta,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: isListingActive,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: input.brand.trim(),
              description,
              unit,
              tmtMetadata: tileMarbleMeta as any,
              tileProductMode: input.productMode,
              tileApplication: input.application,
              tileFinish: input.finish,
              tileSizeFt: input.sizeFt.trim(),
              tileConceptGroupId: input.conceptGroupId?.trim() || null,
              tileMarbleAttributes: tileMarbleMeta as any,
              ...(imageCreates.length > 0 ? { images: { create: imageCreates } } : {})
            }
          }
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (
        !isMissingTilesSchemaError(err) &&
        !isMissingTmtSchemaError(err) &&
        !isMissingColumnError(err, "deliveryRadiusKm")
      ) {
        throw err;
      }
      listing = await prisma.storeProduct.create({
        data: {
          sku,
          priceMinor,
          discountMinor: 0,
          taxRateBps: input.gstIncluded ? 0 : 1800,
          stockQuantity,
          minOrderQuantity: 1,
          deliveryEta: input.deliveryEta,
          isActive: isListingActive,
          store: { connect: { id: store.id } },
          product: {
            create: {
              id: productId,
              categoryId: dbCategory.id,
              name: productName,
              slug: productSlug,
              brand: input.brand.trim(),
              description,
              unit,
              tmtMetadata: tileMarbleMeta as any,
              ...(imageCreates.length > 0 ? { images: { create: imageCreates } } : {})
            }
          }
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackTileMarbleListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: store.id,
      title: productName,
      description,
      priceMinor,
      stockQuantity,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: listing.isActive,
      metadata: tileMarbleMeta,
      updatedAt: new Date().toISOString()
    });

    return sendCreated(res, formatSellerListing(listing));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch("/tile-marble-products/:listingId", async (req, res, next) => {
  try {
    const input = sellerTileMarbleProductSchema.parse({
      ...(req.body ?? {}),
      isUpdate: true
    });
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const listing = await prisma.storeProduct.findFirst({
      where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
      include: {
        store: true,
        product: { include: { images: { orderBy: { sortOrder: "asc" } } } }
      }
    });
    if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Tile/Marble listing not found");

    const existingMeta = resolveTileMarbleListingMetadata(listing);
    const parsedFlat = parseSellerBase64Image(input.flatImageBase64);
    const parsedRoom = parseSellerBase64Image(input.roomViewImageBase64);
    const parsedExtras = (input.extraImagesBase64 ?? [])
      .map((img) => parseSellerBase64Image(img))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    let flatImageUrl = input.flatImageUrl || existingMeta?.flatImageUrl || "";
    if (parsedFlat) {
      const flatId = randomUUID();
      flatImageUrl = `/api/v1/products/${listing.productId}/images/${flatId}`;
      await prisma.productImage.deleteMany({
        where: { productId: listing.productId, sortOrder: 0 }
      });
      await prisma.productImage.create({
        data: {
          id: flatId,
          productId: listing.productId,
          url: flatImageUrl,
          altText: `${input.brand} ${input.designName} Flat View`,
          sortOrder: 0,
          metadata: {
            imageData: parsedFlat.buffer.toString("base64"),
            mimeType: parsedFlat.mimeType,
            sizeBytes: parsedFlat.sizeBytes
          }
        }
      });
    }

    let roomViewImageUrl: string | null = input.removeRoomViewImage
      ? null
      : existingMeta?.roomViewImageUrl ?? null;
    if (input.removeRoomViewImage) {
      await prisma.productImage.deleteMany({
        where: { productId: listing.productId, sortOrder: 1 }
      });
    } else if (parsedRoom) {
      const roomId = randomUUID();
      roomViewImageUrl = `/api/v1/products/${listing.productId}/images/${roomId}`;
      await prisma.productImage.deleteMany({
        where: { productId: listing.productId, sortOrder: 1 }
      });
      await prisma.productImage.create({
        data: {
          id: roomId,
          productId: listing.productId,
          url: roomViewImageUrl,
          altText: `${input.brand} ${input.designName} Room View`,
          sortOrder: 1,
          metadata: {
            imageData: parsedRoom.buffer.toString("base64"),
            mimeType: parsedRoom.mimeType,
            sizeBytes: parsedRoom.sizeBytes
          }
        }
      });
    }

    let extraImages = existingMeta?.extraImages ?? [];
    if (parsedExtras.length > 0) {
      await prisma.productImage.deleteMany({
        where: { productId: listing.productId, sortOrder: { gte: 2 } }
      });
      extraImages = [];
      for (let i = 0; i < parsedExtras.length; i++) {
        const extraId = randomUUID();
        const extraUrl = `/api/v1/products/${listing.productId}/images/${extraId}`;
        extraImages.push(extraUrl);
        await prisma.productImage.create({
          data: {
            id: extraId,
            productId: listing.productId,
            url: extraUrl,
            altText: `${input.brand} ${input.designName} Extra View`,
            sortOrder: 2 + i,
            metadata: {
              imageData: parsedExtras[i].buffer.toString("base64"),
              mimeType: parsedExtras[i].mimeType,
              sizeBytes: parsedExtras[i].sizeBytes
            }
          }
        });
      }
    }

    const tileMarbleMeta = buildTileMarbleMetadataFromInput(input, {
      flatImageUrl,
      roomViewImageUrl,
      extraImages
    });
    const { productName, priceMinor, stockQuantity, unit, description } =
      buildTileMarbleListingPresentation(tileMarbleMeta);
    const approved = profile.verificationStatus === VerificationStatus.APPROVED;
    const resolvedRadiusKm = input.deliveryRadiusKm ?? listing.deliveryRadiusKm ?? 30;
    const isListingActive = approved && input.inStock;

    try {
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          brand: input.brand.trim(),
          description,
          unit,
          tmtMetadata: tileMarbleMeta as any,
          tileProductMode: input.productMode,
          tileApplication: input.application,
          tileFinish: input.finish,
          tileSizeFt: input.sizeFt.trim(),
          tileConceptGroupId: input.conceptGroupId?.trim() || null,
          tileMarbleAttributes: tileMarbleMeta as any
        }
      });
    } catch (err) {
      if (!isMissingTilesSchemaError(err) && !isMissingTmtSchemaError(err)) throw err;
      await prisma.product.update({
        where: { id: listing.productId },
        data: {
          name: productName,
          brand: input.brand.trim(),
          description,
          unit,
          tmtMetadata: tileMarbleMeta as any
        }
      });
    }

    let updated: any;
    try {
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          taxRateBps: input.gstIncluded ? 0 : 1800,
          stockQuantity,
          deliveryEta: input.deliveryEta,
          deliveryRadiusKm: resolvedRadiusKm,
          isActive: isListingActive
        },
        include: SELLER_LISTING_INCLUDE
      });
    } catch (err) {
      if (!isMissingTilesSchemaError(err) && !isMissingColumnError(err, "deliveryRadiusKm")) {
        throw err;
      }
      updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          taxRateBps: input.gstIncluded ? 0 : 1800,
          stockQuantity,
          deliveryEta: input.deliveryEta,
          isActive: isListingActive
        },
        select: SELLER_LISTING_LEGACY_SELECT
      });
    }

    saveFallbackTileMarbleListing({
      listingId: listing.id,
      productId: listing.productId,
      sellerProfileId: profile.id,
      storeId: listing.storeId,
      title: productName,
      description,
      priceMinor,
      stockQuantity,
      deliveryRadiusKm: resolvedRadiusKm,
      isActive: updated.isActive,
      metadata: tileMarbleMeta,
      updatedAt: new Date().toISOString()
    });

    return sendOk(res, formatSellerListing(updated));
  } catch (error) {
    next(error);
  }
});

sellerRouter.patch(
  "/tile-marble-products/:listingId/quick-stock-price",
  async (req, res, next) => {
    try {
      const input = sellerTileMarbleQuickUpdateSchema.parse(req.body ?? {});
      const profile = await sellerProfile(req.user!.id, req.user?.email);
      const listing = await prisma.storeProduct.findFirst({
        where: { id: req.params.listingId, store: { sellerProfileId: profile.id } },
        include: {
          store: true,
          product: { include: { images: { orderBy: { sortOrder: "asc" } }, category: true } }
        }
      });
      if (!listing) throw new HttpError(404, "LISTING_NOT_FOUND", "Tile/Marble listing not found");

      const existingMeta = resolveTileMarbleListingMetadata(listing);
      if (!existingMeta) {
        throw new HttpError(400, "NOT_TILE_MARBLE_LISTING", "Listing is not a Tile or Marble product");
      }

      const nextPricePerSqFt = input.pricePerSqFt ?? existingMeta.pricePerSqFt;
      const nextGstIncluded = input.gstIncluded ?? existingMeta.gstIncluded;
      const isTile = existingMeta.productMode === "TILE";
      const nextMeta: TileMarbleMetadata = {
        ...existingMeta,
        pricePerSqFt: nextPricePerSqFt,
        gstIncluded: nextGstIncluded,
        ...(isTile
          ? {
              pricePerBox: calcTilePricePerBox(
                nextPricePerSqFt,
                existingMeta.sqFtPerBox ?? 16
              ),
              stockBoxes:
                input.stockBoxes !== undefined
                  ? input.stockBoxes
                  : existingMeta.stockBoxes ?? listing.stockQuantity
            }
          : {
              availableLotSqFt:
                input.availableLotSqFt !== undefined
                  ? input.availableLotSqFt
                  : existingMeta.availableLotSqFt ?? listing.stockQuantity
            }),
        updatedAt: new Date().toISOString()
      };

      const { priceMinor, stockQuantity } = buildTileMarbleListingPresentation(nextMeta);
      const approved = profile.verificationStatus === VerificationStatus.APPROVED;
      const nextActive =
        input.isActive !== undefined
          ? approved && input.isActive
          : listing.isActive;

      try {
        await prisma.product.update({
          where: { id: listing.productId },
          data: {
            tmtMetadata: nextMeta as any,
            tileMarbleAttributes: nextMeta as any
          }
        });
      } catch (err) {
        if (!isMissingTilesSchemaError(err) && !isMissingTmtSchemaError(err)) throw err;
        await prisma.product.update({
          where: { id: listing.productId },
          data: { tmtMetadata: nextMeta as any }
        });
      }

      const updated = await prisma.storeProduct.update({
        where: { id: listing.id },
        data: {
          priceMinor,
          taxRateBps: nextGstIncluded ? 0 : 1800,
          stockQuantity,
          isActive: nextActive
        },
        include: SELLER_LISTING_INCLUDE
      });

      saveFallbackTileMarbleListing({
        listingId: listing.id,
        productId: listing.productId,
        sellerProfileId: profile.id,
        storeId: listing.storeId,
        title: listing.product.name,
        description: listing.product.description,
        priceMinor,
        stockQuantity,
        deliveryRadiusKm: listing.deliveryRadiusKm ?? 30,
        isActive: updated.isActive,
        metadata: nextMeta,
        updatedAt: new Date().toISOString()
      });

      return sendOk(res, formatSellerListing(updated));
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/seller/visibility-score
 * Returns Seller Visibility Score (0-100) + 3 Red/Amber/Green indicators + subscription summary.
 */
sellerRouter.get("/visibility-score", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const primaryStoreId = profile.stores?.[0]?.id;
    const d7 = new Date(Date.now() - 7 * 86_400_000);

    let totalActiveListings = 0;
    let staleListingsCount = 0;
    let metrics = emptySellerMetrics(primaryStoreId || profile.id, profile.id);
    let subscriptionSummary: {
      tier: "BASIC" | "PRO" | "PRO_ULTRA" | "FREE";
      status: string;
      endsAt: string | null;
      impressionsCount: number;
      clicksCount: number;
    } = {
      tier: "FREE",
      status: "ORGANIC_ONLY",
      endsAt: null,
      impressionsCount: 0,
      clicksCount: 0
    };

    if (primaryStoreId && !(profile as any).isTechnician) {
      try {
        const [listings, metricsMap, activeSub, campaigns] = await Promise.all([
          prisma.storeProduct.findMany({
            where: { storeId: primaryStoreId, isActive: true, stockQuantity: { gt: 0 } },
            select: { rateConfirmedAt: true, updatedAt: true }
          }),
          loadSellerMetricsMap([primaryStoreId]),
          prisma.sellerSubscription.findFirst({
            where: {
              sellerProfileId: profile.id,
              status: "ACTIVE",
              endsAt: { gt: new Date() }
            },
            orderBy: { endsAt: "desc" }
          }),
          prisma.promotionCampaign.findMany({
            where: { sellerProfileId: profile.id },
            select: { impressionsCount: true, clicksCount: true }
          })
        ]);

        totalActiveListings = listings.length;
        staleListingsCount = listings.filter((l) => (l.rateConfirmedAt ?? l.updatedAt) < d7).length;
        metrics = metricsMap.get(primaryStoreId) ?? metrics;

        if (activeSub) {
          subscriptionSummary = {
            tier: activeSub.tier,
            status: activeSub.status,
            endsAt: activeSub.endsAt.toISOString(),
            impressionsCount: campaigns.reduce((s, c) => s + c.impressionsCount, 0),
            clicksCount: campaigns.reduce((s, c) => s + c.clicksCount, 0)
          };
        }
      } catch {
        // Fallback cleanly when new columns/tables are not yet migrated
      }
    }

    return sendOk(
      res,
      computeSellerVisibilitySummary({
        metrics,
        staleListingsCount,
        totalActiveListings,
        subscription: subscriptionSummary
      })
    );
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/seller/products/confirm-rates
 * One-tap daily rate & stock confirmation boosting Price & Stock Freshness.
 */
sellerRouter.post("/products/confirm-rates", async (req, res, next) => {
  try {
    const profile = await sellerProfile(req.user!.id, req.user?.email);
    const storeIds = (profile.stores ?? []).map((s: { id: string }) => s.id).filter(Boolean);
    if (storeIds.length === 0) {
      return sendOk(res, { updatedCount: 0, confirmedAt: new Date().toISOString() });
    }

    const now = new Date();
    let updatedCount = 0;
    try {
      const resUpdate = await prisma.storeProduct.updateMany({
        where: { storeId: { in: storeIds }, isActive: true },
        data: { rateConfirmedAt: now }
      });
      updatedCount = resUpdate.count;
      for (const sid of storeIds) {
        void refreshSellerMetricsSnapshot(sid);
      }
    } catch {
      const resFallback = await prisma.storeProduct.updateMany({
        where: { storeId: { in: storeIds }, isActive: true },
        data: { updatedAt: now }
      });
      updatedCount = resFallback.count;
    }

    return sendOk(res, { updatedCount, confirmedAt: now.toISOString() });
  } catch (error) {
    next(error);
  }
});
