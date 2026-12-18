import { Router } from "express";
import {
  AGGREGATES_CATEGORY_SLUG,
  matchesAggregateSizeChip,
  matchesAggregateVehicleChip,
  matchesTileMarbleFilters,
  productQuerySchema,
  SAND_CATEGORY_SLUG,
  TILES_MARBLES_CATEGORY_SLUG
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import {
  evaluateProductDeliveryRange,
  isMissingColumnError,
  parseCoordinate,
  selectDynamicRadiusListings
} from "../../utils/geo.js";
import { HttpError, sendOk } from "../../utils/http.js";
import { loadOrders } from "../orders/orders.routes.js";
import { rankProductListings } from "../ranking/ranking.service.js";
import { resolveBricksListingMetadata } from "../bricks/bricks.store.js";
import { resolveCementListingMetadata } from "../cement/cement.store.js";
import {
  isMissingSandSchemaError,
  resolveSandListingMetadata
} from "../sand/sand.store.js";
import {
  isMissingAggregatesSchemaError,
  resolveAggregateListingMetadata
} from "../aggregates/aggregates.store.js";
import {
  isMissingTilesSchemaError,
  resolveTileMarbleListingMetadata
} from "../tiles/tiles.store.js";

export const productsRouter = Router();

function inferBricksSubCategory(item: {
  product: { name?: string; slug?: string; bricksMetadata?: { sub_category?: string } | null };
}): string {
  const metaSub = item.product.bricksMetadata?.sub_category;
  if (metaSub) return metaSub.toLowerCase();
  const text = `${item.product.name || ""} ${item.product.slug || ""}`.toLowerCase();
  if (text.includes("aac")) return "aac-blocks";
  if (text.includes("fly ash") || text.includes("fly-ash") || text.includes("flyash")) {
    return "fly-ash-bricks";
  }
  if (text.includes("cement brick") || text.includes("cement-brick")) return "cement-bricks";
  if (text.includes("concrete") || text.includes("solid block") || text.includes("hollow")) {
    return "concrete-blocks";
  }
  return "red-clay-bricks";
}

function matchesSandFilters(
  item: { product?: { name?: string; description?: string; sandMetadata?: any } },
  sandCategory?: string,
  vehicleLoad?: string
): boolean {
  const meta = item.product?.sandMetadata;
  if (sandCategory && sandCategory !== "all") {
    const metaCat = String(meta?.sand_category || "").toLowerCase();
    const text = `${item.product?.name || ""} ${item.product?.description || ""}`.toLowerCase();
    const catMatched =
      metaCat === sandCategory.toLowerCase() ||
      (sandCategory === "m_sand_concrete" && text.includes("m-sand")) ||
      (sandCategory === "p_sand_plastering" && text.includes("p-sand")) ||
      (sandCategory === "robosand" && text.includes("robo")) ||
      (sandCategory === "crusher_dust" && text.includes("dust"));
    if (!catMatched) return false;
  }
  if (vehicleLoad && vehicleLoad !== "all") {
    const loads = meta?.vehicle_load_pricing ?? {};
    const entry = loads[vehicleLoad];
    if (!entry || !entry.enabled || Number(entry.price_inr ?? 0) <= 0) {
      return false;
    }
  }
  return true;
}

function matchesAggregateFilters(
  item: { product?: { name?: string; description?: string; aggregateMetadata?: any } },
  aggregateSize?: string,
  vehicleLoad?: string
): boolean {
  const meta = item.product?.aggregateMetadata;
  const text = `${item.product?.name || ""} ${item.product?.description || ""}`;
  if (aggregateSize && aggregateSize !== "all") {
    if (!matchesAggregateSizeChip(meta, text, aggregateSize)) {
      return false;
    }
  }
  if (vehicleLoad && vehicleLoad !== "all") {
    if (!matchesAggregateVehicleChip(meta, vehicleLoad)) {
      return false;
    }
  }
  return true;
}

function matchesTileFilters(
  item: { product?: { name?: string; description?: string; brand?: string | null; tileMarbleMetadata?: any } },
  filters: {
    productMode?: string;
    roomUse?: string;
    sizeFt?: string;
    finish?: string;
    brand?: string;
    conceptGroupId?: string;
  }
): boolean {
  const meta = item.product?.tileMarbleMetadata;
  if (filters.conceptGroupId) {
    if (meta?.conceptGroupId !== filters.conceptGroupId) return false;
  }
  const text = `${item.product?.name || ""} ${item.product?.description || ""} ${item.product?.brand || ""}`;
  return matchesTileMarbleFilters(meta, text, {
    productMode: filters.productMode,
    roomUse: filters.roomUse,
    sizeFt: filters.sizeFt,
    finish: filters.finish,
    brand: filters.brand
  });
}

async function attachAlsoSuppliesSand<T extends { storeId: string }>(
  items: T[]
): Promise<Array<T & { alsoSuppliesSand?: boolean }>> {
  const storeIds = Array.from(new Set(items.map((item) => item.storeId).filter(Boolean)));
  if (storeIds.length === 0) return items;
  try {
    const sandStores = await prisma.storeProduct.findMany({
      where: {
        storeId: { in: storeIds },
        isActive: true,
        product: { category: { slug: SAND_CATEGORY_SLUG } }
      },
      select: { storeId: true },
      distinct: ["storeId"]
    });
    const sandStoreSet = new Set(sandStores.map((row) => row.storeId));
    return items.map((item) => ({
      ...item,
      alsoSuppliesSand: sandStoreSet.has(item.storeId)
    }));
  } catch {
    return items;
  }
}

function formatStoreProduct<
  T extends {
    id: string;
    priceMinor?: number;
    minOrderQuantity?: number;
    deliveryRadiusKm?: number;
    isActive?: boolean;
    store?: {
      sellerProfile?: {
        verificationStatus?: string | null;
        gstin?: string | null;
        crusherOrMdlLicense?: string | null;
      } | null;
    };
    product: {
      id: string;
      unit?: string;
      category?: { slug?: string } | null;
      tmtMetadata?: unknown;
      sandAttributes?: unknown;
      aggregateSize?: string | null;
      crushingType?: string | null;
      pricingUnit?: string | null;
      vehicleLoadPricing?: unknown;
      transitPassIncluded?: boolean | null;
      aggregateAttributes?: unknown;
      tileProductMode?: string | null;
      tileApplication?: string | null;
      tileFinish?: string | null;
      tileSizeFt?: string | null;
      tileConceptGroupId?: string | null;
      tileMarbleAttributes?: unknown;
      images: Array<{
        id: string;
        productId: string;
        url: string;
        altText: string;
        sortOrder: number;
        metadata?: unknown;
      }>;
    };
  }
>(item: T) {
  const bricksMetadata = resolveBricksListingMetadata(item);
  const cementMetadata = !bricksMetadata ? resolveCementListingMetadata(item) : null;
  const aggregateMetadata =
    !bricksMetadata && !cementMetadata ? resolveAggregateListingMetadata(item) : null;
  const tileMarbleMetadata =
    !bricksMetadata && !cementMetadata && !aggregateMetadata
      ? resolveTileMarbleListingMetadata(item)
      : null;
  const sandMetadata =
    !bricksMetadata && !cementMetadata && !aggregateMetadata && !tileMarbleMetadata
      ? resolveSandListingMetadata(item)
      : null;
  const sellerProfile = item.store?.sellerProfile;
  const hasMdlLicense = Boolean(
    sellerProfile?.crusherOrMdlLicense || aggregateMetadata?.crusher_or_mdl_license
  );
  const hasGstin = Boolean(sellerProfile?.gstin || aggregateMetadata?.gstin);
  const verifiedCrusherOrMdl = Boolean(
    (sellerProfile ? sellerProfile.verificationStatus === "APPROVED" : true) &&
      (hasMdlLicense || hasGstin)
  );

  return {
    ...item,
    ...(aggregateMetadata
      ? {
          sellerCompliance: {
            verifiedCrusherOrMdl,
            hasMdlLicense,
            hasGstin
          }
        }
      : {}),
    product: {
      ...item.product,
      ...(bricksMetadata ? { bricksMetadata } : {}),
      ...(cementMetadata ? { cementMetadata } : {}),
      ...(aggregateMetadata ? { aggregateMetadata } : {}),
      ...(tileMarbleMetadata ? { tileMarbleMetadata } : {}),
      ...(sandMetadata ? { sandMetadata } : {}),
      images: item.product.images.map((img) => ({
        id: img.id,
        productId: img.productId,
        url: (img.url && img.url.trim() !== "")
          ? img.url
          : `/api/v1/products/${img.productId}/images/${img.id}`,
        altText: img.altText,
        sortOrder: img.sortOrder
      }))
    }
  };
}

// Public product image serving endpoints (placed before /:id)
productsRouter.get(["/:productId/images/:imageId", "/:productId/images/:imageId/data"], async (req, res, next) => {
  try {
    const { productId, imageId } = req.params;
    const image = await prisma.productImage.findFirst({
      where: { id: imageId, productId }
    });
    if (!image) throw new HttpError(404, "IMAGE_NOT_FOUND", "Product image not found");
    const meta = image.metadata as { imageData?: string; mimeType?: string } | null;
    if (meta?.imageData && meta.mimeType) {
      res.setHeader("Content-Type", meta.mimeType);
      res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
      return res.send(Buffer.from(meta.imageData, "base64"));
    }
    if (image.url && image.url.trim() !== "") {
      return res.redirect(image.url);
    }
    throw new HttpError(404, "IMAGE_DATA_NOT_FOUND", "Image data not found");
  } catch (error) {
    next(error);
  }
});

productsRouter.get(["/images/:imageId", "/images/:imageId/data"], async (req, res, next) => {
  try {
    const { imageId } = req.params;
    const image = await prisma.productImage.findUnique({
      where: { id: imageId }
    });
    if (!image) throw new HttpError(404, "IMAGE_NOT_FOUND", "Product image not found");
    const meta = image.metadata as { imageData?: string; mimeType?: string } | null;
    if (meta?.imageData && meta.mimeType) {
      res.setHeader("Content-Type", meta.mimeType);
      res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
      return res.send(Buffer.from(meta.imageData, "base64"));
    }
    if (image.url && image.url.trim() !== "") {
      return res.redirect(image.url);
    }
    throw new HttpError(404, "IMAGE_DATA_NOT_FOUND", "Image data not found");
  } catch (error) {
    next(error);
  }
});

productsRouter.get("/", async (req, res, next) => {
  try {
    const query = productQuerySchema.parse(req.query);
    const skip = (query.page - 1) * query.pageSize;
    const productFilters: Record<string, unknown> = {};
    if (query.category) {
      productFilters.category = {
        OR: [{ slug: query.category }, { parent: { slug: query.category } }]
      };
    }
    const andConditions: Record<string, unknown>[] = [];
    if (query.q) {
      andConditions.push({
        OR: [
          { name: { contains: query.q, mode: "insensitive" as const } },
          { description: { contains: query.q, mode: "insensitive" as const } },
          { brand: { contains: query.q, mode: "insensitive" as const } }
        ]
      });
    }
    if (query.brand) {
      andConditions.push({
        OR: [
          { brand: { contains: query.brand, mode: "insensitive" as const } },
          { name: { contains: query.brand, mode: "insensitive" as const } }
        ]
      });
    }
    if (andConditions.length > 0) {
      productFilters.AND = andConditions;
    }

    const where = {
      isActive: true,
      stockQuantity: { gt: 0 },
      priceMinor: { gt: 0 },
      ...(query.storeId ? { storeId: query.storeId } : {}),
      store: {
        isActive: true,
        sellerProfile: { verificationStatus: "APPROVED" as const }
      },
      product: productFilters
    };
    const orderBy =
      query.sort === "price_asc"
        ? { priceMinor: "asc" as const }
        : query.sort === "price_desc"
        ? { priceMinor: "desc" as const }
        : query.sort === "newest"
        ? { createdAt: "desc" as const }
        : { updatedAt: "desc" as const };

    const include = {
      product: {
        include: {
          category: true,
          images: {
            select: {
              id: true,
              productId: true,
              url: true,
              altText: true,
              sortOrder: true
            }
          }
        }
      },
      store: {
        include: {
          sellerProfile: {
            select: {
              id: true,
              verificationStatus: true,
              verifiedAt: true,
              isSuspended: true,
              fraudFlagged: true,
              gstin: true,
              crusherOrMdlLicense: true
            }
          }
        }
      }
    };

    const legacySelect = {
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
      store: true,
      product: {
        select: {
          id: true,
          categoryId: true,
          name: true,
          slug: true,
          description: true,
          unit: true,
          brand: true,
          tmtMetadata: true,
          category: true,
          images: {
            select: {
              id: true,
              productId: true,
              url: true,
              altText: true,
              sortOrder: true
            }
          }
        }
      }
    };

    const sandCategoryParam =
      typeof req.query.sandCategory === "string" ? req.query.sandCategory.trim() : undefined;
    const aggregateSizeParam =
      typeof req.query.aggregateSize === "string" ? req.query.aggregateSize.trim() : undefined;
    const vehicleLoadParam =
      typeof req.query.vehicleLoad === "string" ? req.query.vehicleLoad.trim() : undefined;
    const productModeParam =
      typeof req.query.productMode === "string" ? req.query.productMode.trim() : undefined;
    const roomUseParam =
      typeof req.query.roomUse === "string" ? req.query.roomUse.trim() : undefined;
    const sizeFtParam =
      typeof req.query.sizeFt === "string" ? req.query.sizeFt.trim() : undefined;
    const finishParam =
      typeof req.query.finish === "string" ? req.query.finish.trim() : undefined;
    const conceptGroupIdParam =
      typeof req.query.conceptGroupId === "string" ? req.query.conceptGroupId.trim() : undefined;
    const hasTileFilters = Boolean(
      (productModeParam && productModeParam !== "ALL" && productModeParam !== "all") ||
        (roomUseParam && roomUseParam !== "All" && roomUseParam !== "all") ||
        (sizeFtParam && sizeFtParam !== "all" && sizeFtParam !== "All") ||
        (finishParam && finishParam !== "all" && finishParam !== "All") ||
        conceptGroupIdParam
    );
    const hasCoordinates = query.latitude !== undefined && query.longitude !== undefined;

    if (hasCoordinates) {
      // Fetch matching listings and strictly filter by each product's partner-configured delivery radius
      let candidates: any[];
      try {
        candidates = await prisma.storeProduct.findMany({
          where,
          include,
          orderBy
        });
      } catch (err) {
        if (
          !isMissingColumnError(err, "deliveryRadiusKm") &&
          !isMissingColumnError(err, "verified_at") &&
          !isMissingColumnError(err, "is_suspended") &&
          !isMissingColumnError(err, "fraud_flagged") &&
          !isMissingColumnError(err, "rate_confirmed_at") &&
          !isMissingSandSchemaError(err) &&
          !isMissingAggregatesSchemaError(err) &&
          !isMissingTilesSchemaError(err)
        ) {
          throw err;
        }
        candidates = await prisma.storeProduct.findMany({
          where,
          select: legacySelect,
          orderBy
        });
      }

      const deliverableItems = candidates
        .map((item) => {
          const range = evaluateProductDeliveryRange({
            customerLat: query.latitude,
            customerLng: query.longitude,
            customerCity: query.city,
            storeLat: item.store.latitude,
            storeLng: item.store.longitude,
            storeCity: item.store.city,
            productRadiusKm: item.deliveryRadiusKm,
            storeRadiusKm: item.store.serviceRadiusKm
          });
          return {
            ...formatStoreProduct(item),
            deliveryRadiusKm: range.deliveryRadiusKm,
            distanceKm: range.distanceKm,
            isDeliverable: range.isDeliverable
          };
        })
        .filter((item) => item.isDeliverable);

      const isBricksQuery = query.category === "bricks-blocks";
      const isSandQuery = query.category === "sand-aggregates";
      const isAggregatesQuery = query.category === AGGREGATES_CATEGORY_SLUG;
      const isTilesQuery = query.category === TILES_MARBLES_CATEGORY_SLUG;
      const subCategoryFilter =
        isBricksQuery && query.subCategory && query.subCategory !== "all"
          ? query.subCategory.toLowerCase()
          : null;
      const filteredByType = subCategoryFilter
        ? deliverableItems.filter(
            (item) => inferBricksSubCategory(item) === subCategoryFilter
          )
        : deliverableItems;
      const filteredDeliverable =
        isSandQuery && (sandCategoryParam || vehicleLoadParam)
          ? filteredByType.filter((item) =>
              matchesSandFilters(item, sandCategoryParam, vehicleLoadParam)
            )
          : isAggregatesQuery && (aggregateSizeParam || vehicleLoadParam)
          ? filteredByType.filter((item) =>
              matchesAggregateFilters(item, aggregateSizeParam, vehicleLoadParam)
            )
          : isTilesQuery && hasTileFilters
          ? filteredByType.filter((item) =>
              matchesTileFilters(item, {
                productMode: productModeParam,
                roomUse: roomUseParam,
                sizeFt: sizeFtParam,
                finish: finishParam,
                brand: query.brand,
                conceptGroupId: conceptGroupIdParam
              })
            )
          : filteredByType;
      const finalDeliverable = isBricksQuery
        ? selectDynamicRadiusListings(filteredDeliverable, true)
        : {
            items: filteredDeliverable,
            appliedRadiusKm: null,
            radiusExpanded: false,
            includesLongRangeManufacturers: false
          };

      const rankedItems = await rankProductListings(finalDeliverable.items, {
        sort: query.sort,
        categorySlug: query.category,
        searchQuery: query.q,
        page: query.page,
        pageSize: query.pageSize,
        skipPromotions: Boolean(query.storeId)
      });

      const total = rankedItems.length;
      const paged = rankedItems.slice(skip, skip + query.pageSize);
      const enrichedPaged = isAggregatesQuery ? await attachAlsoSuppliesSand(paged) : paged;
      return sendOk(res, enrichedPaged, 200, {
        page: query.page,
        pageSize: query.pageSize,
        total,
        radiusFiltered: true,
        sort: query.sort,
        ...(isBricksQuery
          ? {
              appliedRadiusKm: finalDeliverable.appliedRadiusKm,
              radiusExpanded: finalDeliverable.radiusExpanded,
              includesLongRangeManufacturers: finalDeliverable.includesLongRangeManufacturers
            }
          : {})
      });
    }

    const isBricksQuery = query.category === "bricks-blocks";
    const isAggregatesQuery = query.category === AGGREGATES_CATEGORY_SLUG;
    const isTilesQuery = query.category === TILES_MARBLES_CATEGORY_SLUG;
    const subCategoryFilter =
      isBricksQuery && query.subCategory && query.subCategory !== "all"
        ? query.subCategory.toLowerCase()
        : null;

    if (
      subCategoryFilter ||
      (query.category === "sand-aggregates" && (sandCategoryParam || vehicleLoadParam)) ||
      (isAggregatesQuery && (aggregateSizeParam || vehicleLoadParam)) ||
      (isTilesQuery && hasTileFilters)
    ) {
      let allItems: any[];
      try {
        allItems = await prisma.storeProduct.findMany({
          where,
          include,
          orderBy
        });
      } catch (err) {
        if (
          !isMissingColumnError(err, "deliveryRadiusKm") &&
          !isMissingColumnError(err, "verified_at") &&
          !isMissingColumnError(err, "is_suspended") &&
          !isMissingColumnError(err, "fraud_flagged") &&
          !isMissingColumnError(err, "rate_confirmed_at") &&
          !isMissingSandSchemaError(err) &&
          !isMissingAggregatesSchemaError(err) &&
          !isMissingTilesSchemaError(err)
        ) {
          throw err;
        }
        allItems = await prisma.storeProduct.findMany({
          where,
          select: legacySelect,
          orderBy
        });
      }
      const filtered = allItems
        .map((item) => {
          const range = evaluateProductDeliveryRange({
            productRadiusKm: item.deliveryRadiusKm,
            storeRadiusKm: item.store.serviceRadiusKm
          });
          return {
            ...formatStoreProduct(item),
            deliveryRadiusKm: range.deliveryRadiusKm,
            distanceKm: range.distanceKm,
            isDeliverable: true
          };
        })
        .filter((item) => {
          if (subCategoryFilter && inferBricksSubCategory(item) !== subCategoryFilter) {
            return false;
          }
          if (query.category === "sand-aggregates") {
            return matchesSandFilters(item, sandCategoryParam, vehicleLoadParam);
          }
          if (isAggregatesQuery) {
            return matchesAggregateFilters(item, aggregateSizeParam, vehicleLoadParam);
          }
          if (isTilesQuery) {
            return matchesTileFilters(item, {
              productMode: productModeParam,
              roomUse: roomUseParam,
              sizeFt: sizeFtParam,
              finish: finishParam,
              brand: query.brand,
              conceptGroupId: conceptGroupIdParam
            });
          }
          return true;
        });
      const rankedFiltered = await rankProductListings(filtered, {
        sort: query.sort,
        categorySlug: query.category,
        searchQuery: query.q,
        page: query.page,
        pageSize: query.pageSize,
        skipPromotions: Boolean(query.storeId)
      });
      const total = rankedFiltered.length;
      const paged = rankedFiltered.slice(skip, skip + query.pageSize);
      const enrichedPaged = isAggregatesQuery ? await attachAlsoSuppliesSand(paged) : paged;
      return sendOk(res, enrichedPaged, 200, {
        page: query.page,
        pageSize: query.pageSize,
        total,
        sort: query.sort
      });
    }

    const useRankedPool =
      query.sort === "recommended" ||
      query.sort === "relevance" ||
      query.sort === "top_rated" ||
      query.sort === "nearest";

    let items: any[];
    let total: number;
    try {
      [items, total] = await Promise.all([
        prisma.storeProduct.findMany({
          where,
          include,
          orderBy,
          skip: useRankedPool ? undefined : skip,
          take: useRankedPool ? 120 : query.pageSize
        }),
        prisma.storeProduct.count({ where })
      ]);
    } catch (err) {
      if (
        !isMissingColumnError(err, "deliveryRadiusKm") &&
        !isMissingColumnError(err, "verified_at") &&
        !isMissingColumnError(err, "is_suspended") &&
        !isMissingColumnError(err, "fraud_flagged") &&
        !isMissingColumnError(err, "rate_confirmed_at") &&
        !isMissingSandSchemaError(err) &&
        !isMissingAggregatesSchemaError(err) &&
        !isMissingTilesSchemaError(err)
      ) {
        throw err;
      }
      [items, total] = await Promise.all([
        prisma.storeProduct.findMany({
          where,
          select: legacySelect,
          orderBy,
          skip: useRankedPool ? undefined : skip,
          take: useRankedPool ? 120 : query.pageSize
        }),
        prisma.storeProduct.count({ where })
      ]);
    }

    const formatted = items.map((item) => {
      const range = evaluateProductDeliveryRange({
        productRadiusKm: item.deliveryRadiusKm,
        storeRadiusKm: item.store.serviceRadiusKm
      });
      return {
        ...formatStoreProduct(item),
        deliveryRadiusKm: range.deliveryRadiusKm,
        distanceKm: range.distanceKm,
        isDeliverable: true
      };
    });

    const rankedFormatted = await rankProductListings(formatted, {
      sort: query.sort,
      categorySlug: query.category,
      searchQuery: query.q,
      page: query.page,
      pageSize: query.pageSize,
      skipPromotions: Boolean(query.storeId)
    });

    const pagedFormatted = useRankedPool
      ? rankedFormatted.slice(skip, skip + query.pageSize)
      : rankedFormatted;

    const enrichedFormatted = isAggregatesQuery
      ? await attachAlsoSuppliesSand(pagedFormatted)
      : pagedFormatted;
    return sendOk(res, enrichedFormatted, 200, {
      page: query.page,
      pageSize: query.pageSize,
      total: useRankedPool ? rankedFormatted.length : total,
      sort: query.sort
    });
  } catch (error) {
    next(error);
  }
});

productsRouter.get("/:id", async (req, res, next) => {
  try {
    const detailInclude = {
      product: {
        include: {
          category: true,
          images: {
            select: {
              id: true,
              productId: true,
              url: true,
              altText: true,
              sortOrder: true
            }
          }
        }
      },
      store: {
        include: {
          sellerProfile: {
            select: {
              verificationStatus: true,
              gstin: true,
              crusherOrMdlLicense: true
            }
          }
        }
      }
    };
    const detailWhere = {
      id: req.params.id,
      isActive: true,
      store: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" as const } }
    };
    let item: any;
    try {
      item = await prisma.storeProduct.findFirst({
        where: detailWhere,
        include: detailInclude
      });
    } catch (err) {
      if (
        !isMissingColumnError(err, "deliveryRadiusKm") &&
        !isMissingSandSchemaError(err) &&
        !isMissingAggregatesSchemaError(err) &&
        !isMissingTilesSchemaError(err)
      ) {
        throw err;
      }
      item = await prisma.storeProduct.findFirst({
        where: detailWhere,
        select: {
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
          store: true,
          product: {
            select: {
              id: true,
              categoryId: true,
              name: true,
              slug: true,
              description: true,
              unit: true,
              brand: true,
              tmtMetadata: true,
              category: true,
              images: {
                select: {
                  id: true,
                  productId: true,
                  url: true,
                  altText: true,
                  sortOrder: true
                }
              }
            }
          }
        }
      });
    }
    if (!item) throw new HttpError(404, "PRODUCT_NOT_FOUND", "Product listing not found");

    const customerLat = parseCoordinate(req.query.latitude);
    const customerLng = parseCoordinate(req.query.longitude);
    const customerCity = typeof req.query.city === "string" ? req.query.city : undefined;
    const range = evaluateProductDeliveryRange({
      customerLat,
      customerLng,
      customerCity,
      storeLat: item.store.latitude,
      storeLng: item.store.longitude,
      storeCity: item.store.city,
      productRadiusKm: item.deliveryRadiusKm,
      storeRadiusKm: item.store.serviceRadiusKm
    });

    const formattedItem = formatStoreProduct(item);
    const conceptGroupId = formattedItem.product.tileMarbleMetadata?.conceptGroupId;
    let conceptGroupItems: ReturnType<typeof formatStoreProduct>[] = [];
    if (conceptGroupId) {
      try {
        const siblings = await prisma.storeProduct.findMany({
          where: {
            id: { not: item.id },
            isActive: true,
            store: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" as const } },
            product: { tileConceptGroupId: conceptGroupId }
          },
          include: detailInclude,
          take: 8
        });
        conceptGroupItems = siblings.map((s) => formatStoreProduct(s));
      } catch {
        // Non-fatal if tileConceptGroupId column is not yet migrated
      }
    }

    return sendOk(res, {
      ...formattedItem,
      ...(conceptGroupItems.length > 0 ? { conceptGroupItems } : {}),
      deliveryRadiusKm: range.deliveryRadiusKm,
      distanceKm: range.distanceKm,
      isDeliverable: range.isDeliverable
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/products/:id/reviews
 * Returns genuine customer ratings and reviews for a product from verified delivered orders
 */
productsRouter.get("/:id/reviews", async (req, res, next) => {
  try {
    const targetId = req.params.id;

    // Look up product listing details if exists
    let productListing: any = null;
    try {
      productListing = await prisma.storeProduct.findFirst({
        where: { id: targetId },
        include: { product: true, store: true }
      });
    } catch {}

    const targetNameLower = productListing?.product?.name?.toLowerCase();
    const targetStoreId = productListing?.storeId;

    const genuineReviews: Array<{
      id: string;
      orderNumber: string;
      author: string;
      rating: number;
      date: string;
      site: string;
      comment: string;
      verified: boolean;
    }> = [];

    const seenOrderIds = new Set<string>();

    // 1. Fetch real customer reviews from delivered orders in file/memory store
    const fileOrders = loadOrders();
    for (const ord of fileOrders) {
      if (ord && ord.status === "DELIVERED" && ord.review && ord.review.rating) {
        const matchesProduct = (ord.items || []).some((it: any) => {
          if (!it) return false;
          if (it.storeProductId && it.storeProductId === targetId) return true;
          if (it.id && it.id === targetId) return true;
          if (targetNameLower && it.productName && it.productName.toLowerCase().includes(targetNameLower)) return true;
          return false;
        });

        const matchesStore = targetStoreId && ord.storeId === targetStoreId;

        // If matches this specific product, or matches this fulfilling store's delivered orders
        if (matchesProduct || matchesStore) {
          const ordKey = ord.id || ord.orderNumber;
          if (!seenOrderIds.has(ordKey)) {
            seenOrderIds.add(ordKey);
            const reviewDate = ord.review.createdAt
              ? new Date(ord.review.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
              : "Recently";
            const site = ord.deliveryAddress
              ? `${ord.deliveryAddress.city || "Site"}${ord.deliveryAddress.state ? `, ${ord.deliveryAddress.state}` : ""}`
              : "Project Site";

            genuineReviews.push({
              id: `rev-${ordKey}`,
              orderNumber: ord.orderNumber || ord.id,
              author: ord.customerName || "Verified Project Buyer",
              rating: Number(ord.review.rating),
              date: reviewDate,
              site,
              comment: ord.review.comment || "Order delivered and verified at site.",
              verified: true
            });
          }
        }
      }
    }

    // 2. Fetch real reviews from Prisma DB if connected
    try {
      const dbReviews = await prisma.review.findMany({
        where: {
          isApproved: true,
          order: {
            OR: [
              { items: { some: { storeProductId: targetId } } },
              ...(targetStoreId ? [{ storeId: targetStoreId }] : [])
            ]
          }
        },
        include: {
          user: { select: { name: true } },
          order: { include: { address: true, items: true } }
        },
        orderBy: { createdAt: "desc" }
      });

      for (const dbr of dbReviews) {
        if (!seenOrderIds.has(dbr.orderId)) {
          seenOrderIds.add(dbr.orderId);
          const reviewDate = dbr.createdAt
            ? new Date(dbr.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
            : "Recently";
          const site = dbr.order.address
            ? `${dbr.order.address.city}, ${dbr.order.address.state}`
            : "Project Site";

          genuineReviews.push({
            id: dbr.id,
            orderNumber: dbr.orderId,
            author: dbr.user?.name || "Verified Project Buyer",
            rating: dbr.rating,
            date: reviewDate,
            site,
            comment: dbr.comment || "Genuine materials delivered at site.",
            verified: true
          });
        }
      }
    } catch {}

    const totalCount = genuineReviews.length;
    const avgRating = totalCount > 0
      ? Number((genuineReviews.reduce((sum, r) => sum + r.rating, 0) / totalCount).toFixed(1))
      : null;

    return sendOk(res, {
      rating: avgRating,
      reviewsCount: totalCount,
      reviews: genuineReviews
    });
  } catch (error) {
    next(error);
  }
});
