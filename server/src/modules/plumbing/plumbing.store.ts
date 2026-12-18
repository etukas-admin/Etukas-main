import {
  computeEffectivePlumbingPrice,
  PLUMBING_CATEGORY_SLUG,
  type PartnerPlumbingRuleDto,
  type PartnerPlumbingSetupResponse,
  type PartnerSkuOverrideDto,
  type PlumbingFamilyCatalogCard,
  type PlumbingFamilyDetailResponse,
  type PlumbingMode,
  type PlumbingPartnerOfferSummary,
  type PlumbingPartnerSkuPrice,
  type PlumbingQuoteRequestDto,
  type PlumbingQuoteResponseDto,
  type PlumbingSizeTier,
  type PlumbingSkuDto,
  type PlumbingSpecsJson,
  type PlumbingSubCategory,
  type PlumbingSystemType
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { calculateDistanceKm, parseCoordinate } from "../../utils/geo.js";
import { computeSellerOrganicScore, emptySellerMetrics } from "../ranking/ranking.math.js";
import { loadSellerMetricsMap } from "../ranking/seller-metrics.service.js";

function toNum(v: unknown, fallback = 0): number {
  if (v === null || v === undefined) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function toNullableNum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function mapPlumbingSku(row: any): PlumbingSkuDto {
  return {
    id: row.id,
    familyId: row.familyId,
    skuCode: row.skuCode,
    variantLabel: row.variantLabel,
    sizeInch: row.sizeInch ?? null,
    sizeMm: row.sizeMm ?? null,
    pressureClass: row.pressureClass ?? "NA",
    lengthM: toNullableNum(row.lengthM),
    capacityLiters: row.capacityLiters ?? null,
    layersCount: row.layersCount ?? null,
    unitLabel: row.unitLabel,
    mrp: toNum(row.mrp),
    weightKg: toNullableNum(row.weightKg),
    isResidentialStandard: Boolean(row.isResidentialStandard),
    sortOrder: row.sortOrder ?? 0
  };
}

export function mapPlumbingRule(row: any): PartnerPlumbingRuleDto {
  return {
    id: row.id,
    partnerId: row.partnerId,
    brandName: row.brandName,
    subCategory: row.subCategory,
    systemType: row.systemType,
    defaultDiscountPct: toNum(row.defaultDiscountPct),
    activeSizeTier: row.activeSizeTier,
    isActive: Boolean(row.isActive),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}

export function mapPlumbingOverride(row: any): PartnerSkuOverrideDto {
  return {
    id: row.id,
    partnerId: row.partnerId,
    masterSkuId: row.masterSkuId,
    customPrice: toNullableNum(row.customPrice),
    isInStock: Boolean(row.isInStock),
    leadTimeHours: Number(row.leadTimeHours ?? 0),
    deliveryAvailable: Boolean(row.deliveryAvailable),
    pickupAvailable: Boolean(row.pickupAvailable),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}

function ruleKey(brandName: string, subCategory: string, systemType: string): string {
  return `${brandName.trim().toLowerCase()}::${subCategory}::${systemType}`;
}

export async function getPlumbingCatalog(params: {
  mode?: PlumbingMode;
  subCategory?: PlumbingSubCategory;
  brand?: string;
  systemType?: PlumbingSystemType;
  trapType?: string;
  mountType?: string;
  finish?: string;
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  sort?: "recommended" | "nearest" | "price_asc" | "price_desc";
}): Promise<{ items: PlumbingFamilyCatalogCard[]; brands: string[] }> {
  const familyWhere: any = { isActive: true };
  if (params.mode) familyWhere.mode = params.mode;
  if (params.subCategory) familyWhere.subCategory = params.subCategory;
  if (params.brand && params.brand !== "all") {
    familyWhere.brandName = { equals: params.brand, mode: "insensitive" };
  }
  if (params.systemType) familyWhere.systemType = params.systemType;

  const [families, activeRules, activeOverrides] = await Promise.all([
    prisma.plumbingMasterFamily.findMany({
      where: familyWhere,
      include: {
        skus: { orderBy: [{ sortOrder: "asc" }, { mrp: "asc" }] }
      },
      orderBy: [{ mode: "asc" }, { subCategory: "asc" }, { brandName: "asc" }, { name: "asc" }]
    }),
    prisma.partnerPlumbingRule.findMany({
      where: {
        isActive: true,
        partner: {
          verificationStatus: "APPROVED",
          isSuspended: false
        }
      },
      include: {
        partner: {
          include: {
            stores: { where: { isActive: true }, take: 1 }
          }
        }
      }
    }),
    prisma.partnerSkuOverride.findMany({
      where: {
        partner: {
          verificationStatus: "APPROVED",
          isSuspended: false
        }
      }
    })
  ]);

  const overrideMap = new Map<string, any>();
  for (const ov of activeOverrides) {
    overrideMap.set(`${ov.partnerId}::${ov.masterSkuId}`, ov);
  }

  const storeIds = Array.from(
    new Set(
      activeRules
        .map((r) => r.partner?.stores?.[0]?.id)
        .filter((id): id is string => Boolean(id))
    )
  );
  const metricsMap = storeIds.length > 0 ? await loadSellerMetricsMap(storeIds) : new Map();

  // Group rules by brand + subCategory + systemType
  const rulesByCombo = new Map<string, typeof activeRules>();
  for (const r of activeRules) {
    const key = ruleKey(r.brandName, r.subCategory, r.systemType);
    const list = rulesByCombo.get(key) ?? [];
    list.push(r);
    rulesByCombo.set(key, list);
  }

  const queryLower = (params.q ?? "").trim().toLowerCase();
  const cityLower = (params.city ?? "").trim().toLowerCase();
  const buyerLat = parseCoordinate(params.latitude);
  const buyerLng = parseCoordinate(params.longitude);

  const cards: PlumbingFamilyCatalogCard[] = [];
  const brandSet = new Set<string>();

  for (const fam of families) {
    const specs = (fam.specsJson ?? null) as PlumbingSpecsJson | null;
    if (params.trapType && params.trapType !== "all") {
      if ((specs?.trap_type ?? "").toLowerCase() !== params.trapType.toLowerCase()) continue;
    }
    if (params.mountType && params.mountType !== "all") {
      if ((specs?.mount_type ?? "").toLowerCase() !== params.mountType.toLowerCase()) continue;
    }
    if (params.finish && params.finish !== "all") {
      if ((specs?.finish ?? "").toLowerCase() !== params.finish.toLowerCase()) continue;
    }
    if (queryLower) {
      const hay = `${fam.name} ${fam.brandName} ${fam.collectionSeries ?? ""} ${fam.standardCode ?? ""} ${fam.systemType} ${fam.subCategory} ${fam.skus.map((s) => s.variantLabel).join(" ")}`.toLowerCase();
      if (!hay.includes(queryLower)) continue;
    }

    brandSet.add(fam.brandName);
    const skus = fam.skus.map(mapPlumbingSku);
    if (skus.length === 0) continue;

    const minMrp = Math.min(...skus.map((s) => s.mrp));
    const maxMrp = Math.max(...skus.map((s) => s.mrp));

    const comboRules = rulesByCombo.get(ruleKey(fam.brandName, fam.subCategory, fam.systemType)) ?? [];
    const offers: PlumbingPartnerOfferSummary[] = [];

    for (const rule of comboRules) {
      // Custom partner family is visible only from its owner partner
      if (fam.partnerId && fam.partnerId !== rule.partnerId) continue;
      const store = rule.partner?.stores?.[0];
      if (!store) continue;

      const storeLat = parseCoordinate(store.latitude);
      const storeLng = parseCoordinate(store.longitude);
      let distanceKm: number | null = null;
      if (buyerLat !== null && buyerLng !== null && storeLat !== null && storeLng !== null) {
        distanceKm = Number(calculateDistanceKm(buyerLat, buyerLng, storeLat, storeLng).toFixed(1));
        const maxRadius = Math.max(25, Number(store.serviceRadiusKm ?? 25));
        if (distanceKm > maxRadius) continue;
      } else if (cityLower && store.city && !store.city.toLowerCase().includes(cityLower) && !cityLower.includes(store.city.toLowerCase())) {
        // Still allow if no GPS coordinates matched city precisely? Keep soft fallback so catalog stays visible.
      }

      const eligibleSkus =
        rule.activeSizeTier === "residential"
          ? skus.filter((s) => s.isResidentialStandard)
          : skus;
      const pool = eligibleSkus.length > 0 ? eligibleSkus : skus;

      let startingPrice = Number.POSITIVE_INFINITY;
      let startingMrp = pool[0].mrp;
      let maxDiscountPct = toNum(rule.defaultDiscountPct);
      let anyInStock = false;
      let minLeadTime = Number.POSITIVE_INFINITY;
      let deliveryAvailable = false;
      let pickupAvailable = false;

      for (const sku of pool) {
        const ov = overrideMap.get(`${rule.partnerId}::${sku.id}`);
        if (ov && ov.isInStock === false) continue;
        anyInStock = true;
        const priced = computeEffectivePlumbingPrice(
          sku.mrp,
          toNum(rule.defaultDiscountPct),
          ov ? toNullableNum(ov.customPrice) : null
        );
        if (priced.effectivePrice < startingPrice) {
          startingPrice = priced.effectivePrice;
          startingMrp = sku.mrp;
        }
        if (priced.discountPct > maxDiscountPct) maxDiscountPct = priced.discountPct;
        const lt = ov ? Number(ov.leadTimeHours ?? 0) : 0;
        if (lt < minLeadTime) minLeadTime = lt;
        if (!ov || ov.deliveryAvailable) deliveryAvailable = true;
        if (!ov || ov.pickupAvailable) pickupAvailable = true;
      }

      if (!anyInStock || !Number.isFinite(startingPrice)) continue;

      const metrics = metricsMap.get(store.id) ?? emptySellerMetrics(store.id, rule.partnerId);
      const sellerScore = computeSellerOrganicScore({
        distanceKm,
        verifiedAt: rule.partner.verifiedAt,
        isSuspended: rule.partner.isSuspended,
        fraudFlagged: rule.partner.fraudFlagged,
        metrics
      });

      offers.push({
        partnerId: rule.partnerId,
        storeId: store.id,
        storeName: store.name,
        storeCity: store.city,
        storePhone: store.phone ?? null,
        distanceKm,
        defaultDiscountPct: toNum(rule.defaultDiscountPct),
        activeSizeTier: rule.activeSizeTier,
        organicScore: sellerScore.organicScore,
        verifiedRating: sellerScore.verifiedRating,
        reviewsCount: sellerScore.reviewsCount,
        deliveryAvailable,
        pickupAvailable,
        leadTimeHours: Number.isFinite(minLeadTime) ? minLeadTime : 0,
        startingPrice,
        startingMrp,
        maxDiscountPct
      });
    }

    offers.sort((a, b) => {
      if (params.sort === "nearest") {
        return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
      }
      if (params.sort === "price_asc") {
        return a.startingPrice - b.startingPrice;
      }
      if (b.organicScore !== a.organicScore) return b.organicScore - a.organicScore;
      return a.startingPrice - b.startingPrice;
    });

    const bestOffer = offers[0] ?? null;

    cards.push({
      id: fam.id,
      slug: fam.slug,
      mode: fam.mode,
      subCategory: fam.subCategory,
      brandName: fam.brandName,
      systemType: fam.systemType,
      name: fam.name,
      collectionSeries: fam.collectionSeries ?? null,
      standardCode: fam.standardCode ?? null,
      imageUrl: fam.imageUrl ?? null,
      specsJson: specs,
      isCustomPartnerItem: Boolean(fam.partnerId),
      skuCount: skus.length,
      minMrp,
      maxMrp,
      startingEffectivePrice: bestOffer ? bestOffer.startingPrice : minMrp,
      maxDiscountPct: bestOffer ? bestOffer.maxDiscountPct : 0,
      localSellersCount: offers.length,
      hasLocalOffer: offers.length > 0,
      bestOffer
    });
  }

  cards.sort((a, b) => {
    if (params.sort === "price_asc") return a.startingEffectivePrice - b.startingEffectivePrice;
    if (params.sort === "price_desc") return b.startingEffectivePrice - a.startingEffectivePrice;
    if (params.sort === "nearest") {
      return (a.bestOffer?.distanceKm ?? 9999) - (b.bestOffer?.distanceKm ?? 9999);
    }
    // Recommended: prioritize families with local verified partners, then organic score
    if (a.hasLocalOffer !== b.hasLocalOffer) return a.hasLocalOffer ? -1 : 1;
    const scoreDiff = (b.bestOffer?.organicScore ?? 0) - (a.bestOffer?.organicScore ?? 0);
    if (Math.abs(scoreDiff) > 0.01) return scoreDiff;
    return a.name.localeCompare(b.name);
  });

  return {
    items: cards,
    brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b))
  };
}

export async function getPlumbingFamilyDetail(
  slug: string,
  params: { latitude?: number; longitude?: number }
): Promise<PlumbingFamilyDetailResponse | null> {
  const family = await prisma.plumbingMasterFamily.findUnique({
    where: { slug },
    include: {
      skus: { orderBy: [{ sortOrder: "asc" }, { mrp: "asc" }] }
    }
  });
  if (!family || !family.isActive) return null;

  const skus = family.skus.map(mapPlumbingSku);
  const rules = await prisma.partnerPlumbingRule.findMany({
    where: {
      brandName: family.brandName,
      subCategory: family.subCategory,
      systemType: family.systemType,
      isActive: true,
      ...(family.partnerId ? { partnerId: family.partnerId } : {}),
      partner: {
        verificationStatus: "APPROVED",
        isSuspended: false
      }
    },
    include: {
      partner: {
        include: {
          stores: { where: { isActive: true }, take: 1 }
        }
      }
    }
  });

  const partnerIds = rules.map((r) => r.partnerId);
  const skuIds = skus.map((s) => s.id);
  const overrides =
    partnerIds.length > 0 && skuIds.length > 0
      ? await prisma.partnerSkuOverride.findMany({
          where: {
            partnerId: { in: partnerIds },
            masterSkuId: { in: skuIds }
          }
        })
      : [];

  const ovMap = new Map<string, any>();
  for (const ov of overrides) {
    ovMap.set(`${ov.partnerId}::${ov.masterSkuId}`, ov);
  }

  const storeIds = rules.map((r) => r.partner?.stores?.[0]?.id).filter((id): id is string => Boolean(id));
  const metricsMap = storeIds.length > 0 ? await loadSellerMetricsMap(storeIds) : new Map();
  const buyerLat = parseCoordinate(params.latitude);
  const buyerLng = parseCoordinate(params.longitude);

  const partnerOffers: PlumbingFamilyDetailResponse["partnerOffers"] = [];

  for (const rule of rules) {
    const store = rule.partner?.stores?.[0];
    if (!store) continue;

    const storeLat = parseCoordinate(store.latitude);
    const storeLng = parseCoordinate(store.longitude);
    let distanceKm: number | null = null;
    if (buyerLat !== null && buyerLng !== null && storeLat !== null && storeLng !== null) {
      distanceKm = Number(calculateDistanceKm(buyerLat, buyerLng, storeLat, storeLng).toFixed(1));
    }

    const pricedSkus: PlumbingPartnerSkuPrice[] = skus.map((sku) => {
      const ov = ovMap.get(`${rule.partnerId}::${sku.id}`);
      const priced = computeEffectivePlumbingPrice(
        sku.mrp,
        toNum(rule.defaultDiscountPct),
        ov ? toNullableNum(ov.customPrice) : null
      );
      const hiddenByTier = rule.activeSizeTier === "residential" && !sku.isResidentialStandard;
      return {
        ...sku,
        effectivePrice: priced.effectivePrice,
        discountPct: priced.discountPct,
        savingsPerUnit: priced.savingsPerUnit,
        isCustomOverride: priced.isCustomOverride,
        isInStock: hiddenByTier ? false : ov ? Boolean(ov.isInStock) : true,
        leadTimeHours: ov ? Number(ov.leadTimeHours ?? 0) : 0,
        deliveryAvailable: ov ? Boolean(ov.deliveryAvailable) : true,
        pickupAvailable: ov ? Boolean(ov.pickupAvailable) : true
      };
    });

    const inStockSkus = pricedSkus.filter((s) => s.isInStock);
    if (inStockSkus.length === 0) continue;

    const startingSku = inStockSkus.reduce((best, curr) =>
      curr.effectivePrice < best.effectivePrice ? curr : best
    );
    const maxDiscountPct = Math.max(...inStockSkus.map((s) => s.discountPct));
    const minLeadTime = Math.min(...inStockSkus.map((s) => s.leadTimeHours));
    const metrics = metricsMap.get(store.id) ?? emptySellerMetrics(store.id, rule.partnerId);
    const score = computeSellerOrganicScore({
      distanceKm,
      verifiedAt: rule.partner.verifiedAt,
      isSuspended: rule.partner.isSuspended,
      fraudFlagged: rule.partner.fraudFlagged,
      metrics
    });

    partnerOffers.push({
      partnerId: rule.partnerId,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storePhone: store.phone ?? null,
      distanceKm,
      defaultDiscountPct: toNum(rule.defaultDiscountPct),
      activeSizeTier: rule.activeSizeTier,
      organicScore: score.organicScore,
      verifiedRating: score.verifiedRating,
      reviewsCount: score.reviewsCount,
      deliveryAvailable: inStockSkus.some((s) => s.deliveryAvailable),
      pickupAvailable: inStockSkus.some((s) => s.pickupAvailable),
      leadTimeHours: minLeadTime,
      startingPrice: startingSku.effectivePrice,
      startingMrp: startingSku.mrp,
      maxDiscountPct,
      skus: pricedSkus
    });
  }

  partnerOffers.sort((a, b) => {
    if (b.organicScore !== a.organicScore) return b.organicScore - a.organicScore;
    return a.startingPrice - b.startingPrice;
  });

  return {
    family: {
      id: family.id,
      slug: family.slug,
      mode: family.mode,
      subCategory: family.subCategory,
      brandName: family.brandName,
      systemType: family.systemType,
      name: family.name,
      collectionSeries: family.collectionSeries ?? null,
      standardCode: family.standardCode ?? null,
      imageUrl: family.imageUrl ?? null,
      specsJson: (family.specsJson ?? null) as PlumbingSpecsJson | null,
      partnerId: family.partnerId ?? null
    },
    skus,
    partnerOffers
  };
}

export async function getPartnerPlumbingSetup(partnerId: string): Promise<PartnerPlumbingSetupResponse> {
  const [families, rules, overrides] = await Promise.all([
    prisma.plumbingMasterFamily.findMany({
      where: {
        isActive: true,
        OR: [{ partnerId: null }, { partnerId }]
      },
      include: {
        skus: { orderBy: [{ sortOrder: "asc" }, { mrp: "asc" }] }
      },
      orderBy: [{ mode: "asc" }, { subCategory: "asc" }, { brandName: "asc" }]
    }),
    prisma.partnerPlumbingRule.findMany({
      where: { partnerId },
      orderBy: [{ brandName: "asc" }, { subCategory: "asc" }]
    }),
    prisma.partnerSkuOverride.findMany({
      where: { partnerId }
    })
  ]);

  const comboMap = new Map<
    string,
    PartnerPlumbingSetupResponse["matrixCombos"][number]
  >();
  for (const fam of families) {
    if (fam.partnerId) continue; // Only master catalog combos in discount matrix
    const key = ruleKey(fam.brandName, fam.subCategory, fam.systemType);
    const existing = comboMap.get(key);
    if (existing) {
      existing.skuCount += fam.skus.length;
    } else {
      comboMap.set(key, {
        brandName: fam.brandName,
        subCategory: fam.subCategory,
        systemType: fam.systemType,
        mode: fam.mode,
        skuCount: fam.skus.length,
        sampleMrp: fam.skus[0] ? toNum(fam.skus[0].mrp) : 0
      });
    }
  }

  return {
    matrixCombos: Array.from(comboMap.values()),
    rules: rules.map(mapPlumbingRule),
    overrides: overrides.map(mapPlumbingOverride),
    masterFamilies: families.map((f) => ({
      id: f.id,
      slug: f.slug,
      mode: f.mode,
      subCategory: f.subCategory,
      brandName: f.brandName,
      systemType: f.systemType,
      name: f.name,
      collectionSeries: f.collectionSeries ?? null,
      standardCode: f.standardCode ?? null,
      partnerId: f.partnerId ?? null,
      skus: f.skus.map(mapPlumbingSku)
    }))
  };
}

export function mapQuoteRequest(row: any, distanceKm?: number | null): PlumbingQuoteRequestDto {
  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customer?.name ?? undefined,
    imageUrl: row.imageUrl,
    notes: row.notes ?? null,
    locationText: row.locationText,
    lat: toNullableNum(row.lat),
    lng: toNullableNum(row.lng),
    status: row.status,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    ...(distanceKm !== undefined ? { distanceKm } : {}),
    responses: (row.responses ?? []).map((resp: any): PlumbingQuoteResponseDto => ({
      id: resp.id,
      requestId: resp.requestId,
      partnerId: resp.partnerId,
      storeName: resp.partner?.stores?.[0]?.name ?? resp.partner?.businessName ?? undefined,
      storeCity: resp.partner?.stores?.[0]?.city ?? undefined,
      storePhone: resp.partner?.stores?.[0]?.phone ?? undefined,
      totalQuoteAmount: toNum(resp.totalQuoteAmount),
      estimateImageUrl: resp.estimateImageUrl ?? null,
      partnerNotes: resp.partnerNotes ?? null,
      deliveryEta: resp.deliveryEta ?? "Same / Next Day",
      createdAt: resp.createdAt instanceof Date ? resp.createdAt.toISOString() : String(resp.createdAt)
    }))
  };
}

/**
 * Ensures 1 shared anchor Product + 1 anchor StoreProduct per store so OrderItem FK
 * works for any master-catalog Plumbing SKU without creating 100s of StoreProduct rows.
 */
export async function ensurePlumbingAnchorStoreProduct(storeId: string) {
  const category = await prisma.category.upsert({
    where: { slug: PLUMBING_CATEGORY_SLUG },
    update: {},
    create: { name: "Plumbing", slug: PLUMBING_CATEGORY_SLUG, icon: "Pipes" }
  });

  const anchorProduct = await prisma.product.upsert({
    where: { slug: "plumbing-catalog-fulfillment" },
    update: {},
    create: {
      categoryId: category.id,
      name: "Plumbing & Bathware Catalog Order",
      slug: "plumbing-catalog-fulfillment",
      description: "Anchor fulfillment product for master-catalog Plumbing & Bathware SKU orders.",
      unit: "unit",
      brand: "Etukas Plumbing"
    }
  });

  const anchorSku = `PLUMB-CAT-${storeId.slice(-12)}`;
  const anchorSp = await prisma.storeProduct.upsert({
    where: {
      storeId_productId: {
        storeId,
        productId: anchorProduct.id
      }
    },
    update: { isActive: true },
    create: {
      storeId,
      productId: anchorProduct.id,
      sku: anchorSku,
      priceMinor: 100,
      taxRateBps: 1800,
      stockQuantity: 999999,
      minOrderQuantity: 1,
      deliveryEta: "Same / Next Day",
      deliveryRadiusKm: 100,
      isActive: true
    },
    include: {
      product: {
        include: {
          category: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
          variants: true
        }
      },
      store: {
        include: {
          sellerProfile: {
            select: {
              id: true,
              sellerId: true,
              verificationStatus: true,
              user: { select: { mobile: true } }
            }
          }
        }
      }
    }
  });

  return anchorSp;
}

export async function resolveAuthoritativePlumbingLine(params: {
  plumbingSkuId: string;
  storeId: string;
  quantity: number;
}): Promise<{
  effectiveUnitPriceMinor: number;
  productName: string;
  skuCode: string;
  unitLabel: string;
  leadTimeHours: number;
  partnerId: string;
  storeId: string;
}> {
  const sku = await prisma.plumbingMasterSku.findUnique({
    where: { id: params.plumbingSkuId },
    include: { family: true }
  });
  if (!sku || !sku.family.isActive) {
    throw new Error("PLUMBING_SKU_NOT_FOUND");
  }

  const store = await prisma.store.findUnique({
    where: { id: params.storeId },
    include: {
      sellerProfile: {
        select: { id: true, verificationStatus: true, isSuspended: true }
      }
    }
  });
  if (!store || !store.isActive || store.sellerProfile?.verificationStatus !== "APPROVED" || store.sellerProfile?.isSuspended) {
    throw new Error("PLUMBING_STORE_UNAVAILABLE");
  }

  const partnerId = store.sellerProfile.id;
  const [rule, override] = await Promise.all([
    prisma.partnerPlumbingRule.findUnique({
      where: {
        partnerId_brandName_subCategory_systemType: {
          partnerId,
          brandName: sku.family.brandName,
          subCategory: sku.family.subCategory,
          systemType: sku.family.systemType
        }
      }
    }),
    prisma.partnerSkuOverride.findUnique({
      where: {
        partnerId_masterSkuId: {
          partnerId,
          masterSkuId: sku.id
        }
      }
    })
  ]);

  if (!rule?.isActive && !override) {
    throw new Error("PLUMBING_OFFER_NOT_ACTIVE");
  }
  if (override && override.isInStock === false) {
    throw new Error("PLUMBING_SKU_OUT_OF_STOCK");
  }

  const priced = computeEffectivePlumbingPrice(
    toNum(sku.mrp),
    rule?.isActive ? toNum(rule.defaultDiscountPct) : 0,
    override ? toNullableNum(override.customPrice) : null
  );

  return {
    effectiveUnitPriceMinor: Math.round(priced.effectivePrice * 100),
    productName: `${sku.family.name} — ${sku.variantLabel}`,
    skuCode: sku.skuCode,
    unitLabel: sku.unitLabel,
    leadTimeHours: override ? Number(override.leadTimeHours ?? 0) : 0,
    partnerId,
    storeId: store.id
  };
}
