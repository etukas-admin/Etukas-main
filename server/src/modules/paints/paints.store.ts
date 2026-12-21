import {
  computeEffectivePaintPrice,
  PAINTS_CATEGORY_SLUG,
  type PaintBaseType,
  type PaintFamilyCatalogCard,
  type PaintFamilyDetailResponse,
  type PaintFinishType,
  type PaintMode,
  type PaintPartnerOfferSummary,
  type PaintPartnerSkuPrice,
  type PaintShadeConfirmationDto,
  type PaintSkuDto,
  type PaintSpecsJson,
  type PaintSubCategory,
  type PaintTier,
  type PartnerPaintRuleDto,
  type PartnerPaintSetupResponse,
  type PartnerPaintSkuOverrideDto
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

export function mapPaintSku(row: any): PaintSkuDto {
  return {
    id: row.id,
    familyId: row.familyId,
    skuCode: row.skuCode,
    variantLabel: row.variantLabel,
    packSizeValue: toNum(row.packSizeValue, 1),
    packUnit: row.packUnit,
    mrp: toNum(row.mrp),
    weightKg: toNullableNum(row.weightKg),
    sortOrder: row.sortOrder ?? 0
  };
}

export function mapPaintRule(row: any): PartnerPaintRuleDto {
  return {
    id: row.id,
    partnerId: row.partnerId,
    brandName: row.brandName,
    subCategory: row.subCategory,
    defaultDiscountPct: toNum(row.defaultDiscountPct),
    hasTintingMachine: Boolean(row.hasTintingMachine),
    isActive: Boolean(row.isActive),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}

export function mapPaintOverride(row: any): PartnerPaintSkuOverrideDto {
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

export function mapShadeConfirmation(row: any): PaintShadeConfirmationDto {
  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customer?.name ?? undefined,
    partnerId: row.partnerId,
    storeId: row.partner?.stores?.[0]?.id ?? undefined,
    storeName: row.partner?.stores?.[0]?.name ?? row.partner?.businessName ?? undefined,
    storeCity: row.partner?.stores?.[0]?.city ?? undefined,
    masterSkuId: row.masterSkuId,
    familyId: row.masterSku?.family?.id ?? undefined,
    familyName: row.masterSku?.family?.name ?? undefined,
    brandName: row.masterSku?.family?.brandName ?? undefined,
    variantLabel: row.masterSku?.variantLabel ?? undefined,
    packUnit: row.masterSku?.packUnit ?? undefined,
    quantity: Number(row.quantity),
    shadeCode: row.shadeCode,
    shadeName: row.shadeName ?? null,
    shadeTier: row.shadeTier,
    baseUnitPrice: toNum(row.baseUnitPrice),
    tintChargePerUnit: toNullableNum(row.tintChargePerUnit),
    finalTotalAmount: toNullableNum(row.finalTotalAmount),
    status: row.status,
    nonReturnableAck: Boolean(row.nonReturnableAck),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}

function ruleKey(brandName: string, subCategory: string): string {
  return `${brandName.trim().toLowerCase()}::${subCategory}`;
}

export async function getPaintsCatalog(params: {
  mode?: PaintMode;
  subCategory?: PaintSubCategory;
  brand?: string;
  tier?: PaintTier;
  finishType?: PaintFinishType;
  baseType?: PaintBaseType;
  waterproofingProblem?: string;
  tintingOnly?: boolean;
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  sort?: "recommended" | "nearest" | "price_asc" | "unit_price_asc";
}): Promise<{ items: PaintFamilyCatalogCard[]; brands: string[] }> {
  const where: any = { domain: "paints", isActive: true };
  if (params.mode) where.mode = params.mode;
  if (params.subCategory) where.subCategory = params.subCategory;
  if (params.brand && params.brand !== "all") {
    where.brandName = { equals: params.brand, mode: "insensitive" };
  }
  if (params.tier) where.tier = params.tier;
  if (params.finishType) where.finishType = params.finishType;
  if (params.baseType) where.baseType = params.baseType;

  const [families, activeRules, activeOverrides] = await Promise.all([
    prisma.tradeMasterFamily.findMany({
      where,
      include: { skus: { orderBy: [{ sortOrder: "asc" }, { packSizeValue: "asc" }] } },
      orderBy: [{ mode: "asc" }, { subCategory: "asc" }, { brandName: "asc" }, { name: "asc" }]
    }),
    prisma.partnerTradeRule.findMany({
      where: {
        domain: "paints",
        isActive: true,
        ...(params.tintingOnly ? { hasTintingMachine: true } : {}),
        partner: { verificationStatus: "APPROVED", isSuspended: false }
      },
      include: {
        partner: { include: { stores: { where: { isActive: true }, take: 1 } } }
      }
    }),
    prisma.partnerTradeSkuOverride.findMany({
      where: { partner: { verificationStatus: "APPROVED", isSuspended: false } },
      include: {
        partner: { include: { stores: { where: { isActive: true }, take: 1 } } }
      }
    })
  ]);

  const overrideMap = new Map<string, any>();
  const overridesBySkuId = new Map<string, any[]>();
  for (const ov of activeOverrides) {
    overrideMap.set(`${ov.partnerId}::${ov.masterSkuId}`, ov);
    const list = overridesBySkuId.get(ov.masterSkuId) ?? [];
    list.push(ov);
    overridesBySkuId.set(ov.masterSkuId, list);
  }

  const customPartnerIds = Array.from(
    new Set(families.map((f) => f.partnerId).filter((id): id is string => Boolean(id)))
  );
  const customPartnerMap = new Map<string, any>();
  if (customPartnerIds.length > 0) {
    const customPartners = await prisma.sellerProfile.findMany({
      where: {
        id: { in: customPartnerIds },
        verificationStatus: "APPROVED",
        isSuspended: false
      },
      include: { stores: { where: { isActive: true }, take: 1 } }
    });
    for (const p of customPartners) customPartnerMap.set(p.id, p);
  }

  const storeIds = Array.from(
    new Set(
      [
        ...activeRules.map((r) => r.partner?.stores?.[0]?.id),
        ...activeOverrides.map((ov: any) => ov.partner?.stores?.[0]?.id),
        ...Array.from(customPartnerMap.values()).map((p: any) => p.stores?.[0]?.id)
      ].filter((id): id is string => Boolean(id))
    )
  );
  const metricsMap = storeIds.length > 0 ? await loadSellerMetricsMap(storeIds) : new Map();

  const rulesByCombo = new Map<string, typeof activeRules>();
  for (const r of activeRules) {
    const key = ruleKey(r.brandName, r.subCategory);
    const list = rulesByCombo.get(key) ?? [];
    list.push(r);
    rulesByCombo.set(key, list);
  }

  const queryLower = (params.q ?? "").trim().toLowerCase();
  const buyerLat = parseCoordinate(params.latitude);
  const buyerLng = parseCoordinate(params.longitude);

  const cards: PaintFamilyCatalogCard[] = [];
  const brandSet = new Set<string>();

  const buildPartnerOffer = (args: {
    partner: any;
    partnerId: string;
    defaultDiscountPct: number;
    hasTintingMachine: boolean;
    skusToConsider: PaintSkuDto[];
    largestSku: PaintSkuDto;
  }): PaintPartnerOfferSummary | null => {
    const store = args.partner?.stores?.[0];
    if (!store) return null;

    const storeLat = parseCoordinate(store.latitude);
    const storeLng = parseCoordinate(store.longitude);
    let distanceKm: number | null = null;
    if (buyerLat !== null && buyerLng !== null && storeLat !== null && storeLng !== null) {
      distanceKm = Number(calculateDistanceKm(buyerLat, buyerLng, storeLat, storeLng).toFixed(1));
      if (distanceKm > Math.max(1, Number(store.serviceRadiusKm ?? 25))) return null;
    }

    let startingBasePrice = Number.POSITIVE_INFINITY;
    let startingMrp = args.skusToConsider[0]?.mrp ?? 0;
    let startingPricePerUnit: number | null = null;
    let maxDiscountPct = args.defaultDiscountPct;
    let anyInStock = false;
    let minLeadTime = Number.POSITIVE_INFINITY;
    let deliveryAvailable = false;
    let pickupAvailable = false;

    for (const sku of args.skusToConsider) {
      const ov = overrideMap.get(`${args.partnerId}::${sku.id}`);
      if (ov && ov.isInStock === false) continue;
      anyInStock = true;
      const priced = computeEffectivePaintPrice(
        sku.mrp,
        sku.packSizeValue,
        args.defaultDiscountPct,
        ov ? toNullableNum(ov.customPrice) : null
      );
      if (priced.effectiveBasePrice < startingBasePrice) {
        startingBasePrice = priced.effectiveBasePrice;
        startingMrp = sku.mrp;
      }
      if (
        priced.pricePerUnitMeasure !== null &&
        (startingPricePerUnit === null || priced.pricePerUnitMeasure < startingPricePerUnit)
      ) {
        startingPricePerUnit = priced.pricePerUnitMeasure;
      }
      if (priced.discountPct > maxDiscountPct) maxDiscountPct = priced.discountPct;
      const lt = ov ? Number(ov.leadTimeHours ?? 0) : 0;
      if (lt < minLeadTime) minLeadTime = lt;
      if (!ov || ov.deliveryAvailable) deliveryAvailable = true;
      if (!ov || ov.pickupAvailable) pickupAvailable = true;
    }

    if (!anyInStock || !Number.isFinite(startingBasePrice)) return null;

    const metrics = metricsMap.get(store.id) ?? emptySellerMetrics(store.id, args.partnerId);
    const score = computeSellerOrganicScore({
      distanceKm,
      verifiedAt: args.partner.verifiedAt,
      isSuspended: args.partner.isSuspended,
      fraudFlagged: args.partner.fraudFlagged,
      metrics
    });

    return {
      partnerId: args.partnerId,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storePhone: store.phone ?? null,
      distanceKm,
      defaultDiscountPct: args.defaultDiscountPct,
      hasTintingMachine: args.hasTintingMachine,
      organicScore: score.organicScore,
      verifiedRating: score.verifiedRating,
      reviewsCount: score.reviewsCount,
      deliveryAvailable,
      pickupAvailable,
      leadTimeHours: Number.isFinite(minLeadTime) ? minLeadTime : 0,
      startingBasePrice,
      startingMrp,
      startingPricePerUnit,
      packUnit: args.largestSku.packUnit,
      maxDiscountPct
    };
  };

  for (const fam of families) {
    const specs = (fam.specsJson ?? null) as PaintSpecsJson | null;
    if (params.waterproofingProblem && params.waterproofingProblem !== "all") {
      const probs = specs?.waterproofing_problems ?? [];
      if (!probs.includes(params.waterproofingProblem as any)) continue;
    }
    if (queryLower) {
      const hay = `${fam.name} ${fam.brandName} ${fam.seriesName ?? ""} ${fam.tier} ${fam.finishType} ${fam.subCategory} ${fam.skus.map((s) => s.variantLabel).join(" ")}`.toLowerCase();
      if (!hay.includes(queryLower)) continue;
    }

    const skus = fam.skus.map(mapPaintSku);
    if (skus.length === 0) continue;

    const minMrp = Math.min(...skus.map((s) => s.mrp));
    const largestSku = skus.reduce((a, b) => (b.packSizeValue > a.packSizeValue ? b : a), skus[0]);

    const offers: PaintPartnerOfferSummary[] = [];
    const seenPartnerIds = new Set<string>();

    if (fam.partnerId) {
      // Custom partner-created family: ONLY evaluate its owning approved partner
      const ownerPartner = customPartnerMap.get(fam.partnerId);
      if (ownerPartner && !params.tintingOnly) {
        const offer = buildPartnerOffer({
          partner: ownerPartner,
          partnerId: fam.partnerId,
          defaultDiscountPct: 0,
          hasTintingMachine: false,
          skusToConsider: skus,
          largestSku
        });
        if (offer) offers.push(offer);
      }
    } else {
      // 1. Partners with an active blanket brand rule
      const comboRules = rulesByCombo.get(ruleKey(fam.brandName, fam.subCategory)) ?? [];
      for (const rule of comboRules) {
        seenPartnerIds.add(rule.partnerId);
        const offer = buildPartnerOffer({
          partner: rule.partner,
          partnerId: rule.partnerId,
          defaultDiscountPct: toNum(rule.defaultDiscountPct),
          hasTintingMachine: Boolean(rule.hasTintingMachine),
          skusToConsider: skus,
          largestSku
        });
        if (offer) offers.push(offer);
      }

      // 2. Override-only partners (explicitly priced in-stock SKUs without a blanket brand rule)
      if (!params.tintingOnly) {
        const overridePartnerSkus = new Map<string, { partner: any; skus: PaintSkuDto[] }>();
        for (const sku of skus) {
          const ovs = overridesBySkuId.get(sku.id) ?? [];
          for (const ov of ovs) {
            if (seenPartnerIds.has(ov.partnerId)) continue;
            if (!ov.partner?.stores?.[0]) continue;
            if (ov.isInStock === false || ov.customPrice === null || ov.customPrice === undefined) {
              continue;
            }
            const entry = overridePartnerSkus.get(ov.partnerId) ?? { partner: ov.partner, skus: [] };
            entry.skus.push(sku);
            overridePartnerSkus.set(ov.partnerId, entry);
          }
        }
        for (const [pid, entry] of overridePartnerSkus.entries()) {
          const offer = buildPartnerOffer({
            partner: entry.partner,
            partnerId: pid,
            defaultDiscountPct: 0,
            hasTintingMachine: false,
            skusToConsider: entry.skus,
            largestSku
          });
          if (offer) offers.push(offer);
        }
      }
    }

    // Strict partner-only gate: NEVER show unpriced default master catalog products or MRP fallbacks
    if (offers.length === 0) continue;
    if (params.tintingOnly && !offers.some((o) => o.hasTintingMachine)) continue;

    offers.sort((a, b) => {
      if (params.sort === "nearest") return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
      if (params.sort === "price_asc") return a.startingBasePrice - b.startingBasePrice;
      if (params.sort === "unit_price_asc") {
        return (a.startingPricePerUnit ?? 999999) - (b.startingPricePerUnit ?? 999999);
      }
      if (b.organicScore !== a.organicScore) return b.organicScore - a.organicScore;
      return a.startingBasePrice - b.startingBasePrice;
    });

    const bestOffer = offers[0];
    brandSet.add(fam.brandName);

    cards.push({
      id: fam.id,
      slug: fam.slug,
      mode: fam.mode,
      subCategory: fam.subCategory,
      brandName: fam.brandName,
      seriesName: fam.seriesName ?? null,
      tier: fam.tier,
      finishType: fam.finishType,
      baseType: fam.baseType,
      coverageSqftPerUnit: toNullableNum(fam.coverageSqftPerUnit),
      recommendedCoats: fam.recommendedCoats ?? 2,
      warrantyYears: fam.warrantyYears ?? null,
      shadePricingMode: fam.shadePricingMode,
      isSealedFactoryPack: Boolean(fam.isSealedFactoryPack),
      name: fam.name,
      imageUrl: fam.imageUrl ?? null,
      specsJson: specs,
      isCustomPartnerItem: Boolean(fam.partnerId),
      skuCount: skus.length,
      packUnit: largestSku.packUnit,
      minMrp,
      startingEffectivePrice: bestOffer.startingBasePrice,
      startingPricePerUnit: bestOffer.startingPricePerUnit,
      maxDiscountPct: bestOffer.maxDiscountPct,
      localSellersCount: offers.length,
      hasTintingDealer: offers.some((o) => o.hasTintingMachine),
      hasLocalOffer: true,
      bestOffer
    });
  }

  cards.sort((a, b) => {
    if (params.sort === "price_asc") return a.startingEffectivePrice - b.startingEffectivePrice;
    if (params.sort === "unit_price_asc") {
      return (a.startingPricePerUnit ?? 999999) - (b.startingPricePerUnit ?? 999999);
    }
    if (params.sort === "nearest") {
      return (a.bestOffer?.distanceKm ?? 9999) - (b.bestOffer?.distanceKm ?? 9999);
    }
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

export async function getPaintFamilyDetail(
  slug: string,
  params: { latitude?: number; longitude?: number }
): Promise<PaintFamilyDetailResponse | null> {
  const family = await prisma.tradeMasterFamily.findUnique({
    where: { slug },
    include: { skus: { orderBy: [{ sortOrder: "asc" }, { packSizeValue: "asc" }] } }
  });
  if (!family || !family.isActive || family.domain !== "paints") return null;

  const skus = family.skus.map(mapPaintSku);
  const largestSku = skus.reduce((a, b) => (b.packSizeValue > a.packSizeValue ? b : a), skus[0]);

  const rules = await prisma.partnerTradeRule.findMany({
    where: {
      domain: "paints",
      brandName: family.brandName,
      subCategory: family.subCategory,
      isActive: true,
      ...(family.partnerId ? { partnerId: family.partnerId } : {}),
      partner: { verificationStatus: "APPROVED", isSuspended: false }
    },
    include: {
      partner: { include: { stores: { where: { isActive: true }, take: 1 } } }
    }
  });

  const skuIds = skus.map((s) => s.id);
  const allFamilyOverrides =
    skuIds.length > 0
      ? await prisma.partnerTradeSkuOverride.findMany({
          where: {
            masterSkuId: { in: skuIds },
            partner: { verificationStatus: "APPROVED", isSuspended: false }
          },
          include: {
            partner: { include: { stores: { where: { isActive: true }, take: 1 } } }
          }
        })
      : [];
  const ovMap = new Map<string, any>();
  for (const ov of allFamilyOverrides) ovMap.set(`${ov.partnerId}::${ov.masterSkuId}`, ov);

  type CandidatePartner = {
    partnerId: string;
    partner: any;
    defaultDiscountPct: number;
    hasTintingMachine: boolean;
    skusToPrice: PaintSkuDto[];
  };
  const candidates: CandidatePartner[] = [];
  const seenPartnerIds = new Set<string>();

  if (family.partnerId) {
    const ownerProfile = await prisma.sellerProfile.findFirst({
      where: {
        id: family.partnerId,
        verificationStatus: "APPROVED",
        isSuspended: false
      },
      include: { stores: { where: { isActive: true }, take: 1 } }
    });
    if (ownerProfile) {
      seenPartnerIds.add(ownerProfile.id);
      candidates.push({
        partnerId: ownerProfile.id,
        partner: ownerProfile,
        defaultDiscountPct: 0,
        hasTintingMachine: false,
        skusToPrice: skus
      });
    }
  } else {
    for (const rule of rules) {
      seenPartnerIds.add(rule.partnerId);
      candidates.push({
        partnerId: rule.partnerId,
        partner: rule.partner,
        defaultDiscountPct: toNum(rule.defaultDiscountPct),
        hasTintingMachine: Boolean(rule.hasTintingMachine),
        skusToPrice: skus
      });
    }

    const overrideByPartner = new Map<string, { partner: any; skus: PaintSkuDto[] }>();
    for (const ov of allFamilyOverrides) {
      if (seenPartnerIds.has(ov.partnerId)) continue;
      if (!(ov as any).partner?.stores?.[0]) continue;
      if (ov.isInStock === false || ov.customPrice === null || ov.customPrice === undefined) continue;
      const sku = skus.find((s) => s.id === ov.masterSkuId);
      if (!sku) continue;
      const entry = overrideByPartner.get(ov.partnerId) ?? { partner: (ov as any).partner, skus: [] };
      entry.skus.push(sku);
      overrideByPartner.set(ov.partnerId, entry);
    }
    for (const [pid, entry] of overrideByPartner.entries()) {
      candidates.push({
        partnerId: pid,
        partner: entry.partner,
        defaultDiscountPct: 0,
        hasTintingMachine: false,
        skusToPrice: entry.skus
      });
    }
  }

  const storeIds = candidates
    .map((c) => c.partner?.stores?.[0]?.id)
    .filter((id): id is string => Boolean(id));
  const metricsMap = storeIds.length > 0 ? await loadSellerMetricsMap(storeIds) : new Map();
  const buyerLat = parseCoordinate(params.latitude);
  const buyerLng = parseCoordinate(params.longitude);

  const partnerOffers: PaintFamilyDetailResponse["partnerOffers"] = [];

  for (const cand of candidates) {
    const store = cand.partner?.stores?.[0];
    if (!store) continue;
    const storeLat = parseCoordinate(store.latitude);
    const storeLng = parseCoordinate(store.longitude);
    let distanceKm: number | null = null;
    if (buyerLat !== null && buyerLng !== null && storeLat !== null && storeLng !== null) {
      distanceKm = Number(calculateDistanceKm(buyerLat, buyerLng, storeLat, storeLng).toFixed(1));
      if (distanceKm > Math.max(1, Number(store.serviceRadiusKm ?? 25))) continue;
    }

    const pricedSkus: PaintPartnerSkuPrice[] = cand.skusToPrice.map((sku) => {
      const ov = ovMap.get(`${cand.partnerId}::${sku.id}`);
      const priced = computeEffectivePaintPrice(
        sku.mrp,
        sku.packSizeValue,
        cand.defaultDiscountPct,
        ov ? toNullableNum(ov.customPrice) : null
      );
      return {
        ...sku,
        effectiveBasePrice: priced.effectiveBasePrice,
        pricePerUnitMeasure: priced.pricePerUnitMeasure,
        discountPct: priced.discountPct,
        savingsPerUnit: priced.savingsPerUnit,
        isCustomOverride: priced.isCustomOverride,
        isInStock: ov ? Boolean(ov.isInStock) : true,
        leadTimeHours: ov ? Number(ov.leadTimeHours ?? 0) : 0,
        deliveryAvailable: ov ? Boolean(ov.deliveryAvailable) : true,
        pickupAvailable: ov ? Boolean(ov.pickupAvailable) : true
      };
    });

    const inStockSkus = pricedSkus.filter((s) => s.isInStock);
    if (inStockSkus.length === 0) continue;

    const startingSku = inStockSkus.reduce((best, curr) =>
      curr.effectiveBasePrice < best.effectiveBasePrice ? curr : best
    );
    const bestUnit = inStockSkus.reduce<number | null>(
      (best, curr) =>
        curr.pricePerUnitMeasure !== null && (best === null || curr.pricePerUnitMeasure < best)
          ? curr.pricePerUnitMeasure
          : best,
      null
    );
    const maxDiscountPct = Math.max(...inStockSkus.map((s) => s.discountPct));
    const minLeadTime = Math.min(...inStockSkus.map((s) => s.leadTimeHours));
    const metrics = metricsMap.get(store.id) ?? emptySellerMetrics(store.id, cand.partnerId);
    const score = computeSellerOrganicScore({
      distanceKm,
      verifiedAt: cand.partner.verifiedAt,
      isSuspended: cand.partner.isSuspended,
      fraudFlagged: cand.partner.fraudFlagged,
      metrics
    });

    partnerOffers.push({
      partnerId: cand.partnerId,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storePhone: store.phone ?? null,
      distanceKm,
      defaultDiscountPct: cand.defaultDiscountPct,
      hasTintingMachine: cand.hasTintingMachine,
      organicScore: score.organicScore,
      verifiedRating: score.verifiedRating,
      reviewsCount: score.reviewsCount,
      deliveryAvailable: inStockSkus.some((s) => s.deliveryAvailable),
      pickupAvailable: inStockSkus.some((s) => s.pickupAvailable),
      leadTimeHours: minLeadTime,
      startingBasePrice: startingSku.effectiveBasePrice,
      startingMrp: startingSku.mrp,
      startingPricePerUnit: bestUnit,
      packUnit: largestSku?.packUnit ?? "L",
      maxDiscountPct,
      skus: pricedSkus
    });
  }

  partnerOffers.sort((a, b) => {
    if (b.organicScore !== a.organicScore) return b.organicScore - a.organicScore;
    return a.startingBasePrice - b.startingBasePrice;
  });

  return {
    family: {
      id: family.id,
      slug: family.slug,
      mode: family.mode,
      subCategory: family.subCategory,
      brandName: family.brandName,
      seriesName: family.seriesName ?? null,
      tier: family.tier,
      finishType: family.finishType,
      baseType: family.baseType,
      coverageSqftPerUnit: toNullableNum(family.coverageSqftPerUnit),
      recommendedCoats: family.recommendedCoats ?? 2,
      warrantyYears: family.warrantyYears ?? null,
      shadePricingMode: family.shadePricingMode,
      isSealedFactoryPack: Boolean(family.isSealedFactoryPack),
      name: family.name,
      imageUrl: family.imageUrl ?? null,
      specsJson: (family.specsJson ?? null) as PaintSpecsJson | null,
      partnerId: family.partnerId ?? null
    },
    skus,
    partnerOffers
  };
}

export async function getPartnerPaintSetup(partnerId: string): Promise<PartnerPaintSetupResponse> {
  const [families, rules, overrides] = await Promise.all([
    prisma.tradeMasterFamily.findMany({
      where: {
        domain: "paints",
        isActive: true,
        OR: [{ partnerId: null }, { partnerId }]
      },
      include: { skus: { orderBy: [{ sortOrder: "asc" }, { packSizeValue: "asc" }] } },
      orderBy: [{ mode: "asc" }, { subCategory: "asc" }, { brandName: "asc" }]
    }),
    prisma.partnerTradeRule.findMany({
      where: { partnerId, domain: "paints" },
      orderBy: [{ brandName: "asc" }, { subCategory: "asc" }]
    }),
    prisma.partnerTradeSkuOverride.findMany({ where: { partnerId } })
  ]);

  const comboMap = new Map<string, PartnerPaintSetupResponse["matrixCombos"][number]>();
  for (const fam of families) {
    if (fam.partnerId) continue;
    const key = ruleKey(fam.brandName, fam.subCategory);
    const existing = comboMap.get(key);
    if (existing) {
      existing.familyCount += 1;
      existing.skuCount += fam.skus.length;
      if (fam.shadePricingMode === "tint_quote_required") existing.isTintable = true;
    } else {
      comboMap.set(key, {
        brandName: fam.brandName,
        subCategory: fam.subCategory,
        mode: fam.mode,
        familyCount: 1,
        skuCount: fam.skus.length,
        sampleMrp: fam.skus[0] ? toNum(fam.skus[0].mrp) : 0,
        isTintable: fam.shadePricingMode === "tint_quote_required"
      });
    }
  }

  return {
    matrixCombos: Array.from(comboMap.values()),
    rules: rules.map(mapPaintRule),
    overrides: overrides.map(mapPaintOverride),
    masterFamilies: families.map((f) => ({
      id: f.id,
      slug: f.slug,
      mode: f.mode,
      subCategory: f.subCategory,
      brandName: f.brandName,
      seriesName: f.seriesName ?? null,
      tier: f.tier,
      finishType: f.finishType,
      shadePricingMode: f.shadePricingMode,
      name: f.name,
      partnerId: f.partnerId ?? null,
      skus: f.skus.map(mapPaintSku)
    }))
  };
}

export async function ensurePaintAnchorStoreProduct(storeId: string) {
  const category = await prisma.category.upsert({
    where: { slug: PAINTS_CATEGORY_SLUG },
    update: {},
    create: { name: "Paints", slug: PAINTS_CATEGORY_SLUG, icon: "Paintbrush" }
  });

  const anchorProduct = await prisma.product.upsert({
    where: { slug: "paint-catalog-fulfillment" },
    update: {},
    create: {
      categoryId: category.id,
      name: "Paints, Putty & Waterproofing Catalog Order",
      slug: "paint-catalog-fulfillment",
      description: "Anchor fulfillment product for trade master-catalog Paints SKU orders.",
      unit: "unit",
      brand: "Etukas Paints"
    }
  });

  const anchorSku = `PAINT-CAT-${storeId.slice(-12)}`;
  return prisma.storeProduct.upsert({
    where: { storeId_productId: { storeId, productId: anchorProduct.id } },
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
}

export async function resolveAuthoritativePaintLine(params: {
  paintSkuId: string;
  storeId: string;
  customerId: string;
  shadeCode?: string;
  shadeName?: string;
  shadeConfirmationId?: string;
}): Promise<{
  effectiveUnitPriceMinor: number;
  productName: string;
  skuCode: string;
  unitLabel: string;
  leadTimeHours: number;
  partnerId: string;
  storeId: string;
}> {
  const sku = await prisma.tradeMasterSku.findUnique({
    where: { id: params.paintSkuId },
    include: { family: true }
  });
  if (!sku || !sku.family.isActive || sku.family.domain !== "paints") {
    throw new Error("PAINT_SKU_NOT_FOUND");
  }

  const store = await prisma.store.findUnique({
    where: { id: params.storeId },
    include: {
      sellerProfile: { select: { id: true, verificationStatus: true, isSuspended: true } }
    }
  });
  if (
    !store ||
    !store.isActive ||
    store.sellerProfile?.verificationStatus !== "APPROVED" ||
    store.sellerProfile?.isSuspended
  ) {
    throw new Error("PAINT_STORE_UNAVAILABLE");
  }

  const partnerId = store.sellerProfile.id;

  // Custom tinted shade locked order
  if (params.shadeConfirmationId) {
    const conf = await prisma.paintShadeConfirmation.findUnique({
      where: { id: params.shadeConfirmationId }
    });
    if (
      !conf ||
      conf.customerId !== params.customerId ||
      conf.partnerId !== partnerId ||
      conf.masterSkuId !== sku.id ||
      conf.status !== "buyer_confirmed_locked" ||
      !conf.nonReturnableAck
    ) {
      throw new Error("SHADE_CONFIRMATION_INVALID");
    }
    const unitInr = toNum(conf.baseUnitPrice) + toNum(conf.tintChargePerUnit);
    return {
      effectiveUnitPriceMinor: Math.round(unitInr * 100),
      productName: `${sku.family.name} — ${sku.variantLabel} [Shade: ${conf.shadeCode}${conf.shadeName ? ` ${conf.shadeName}` : ""} • Non-Returnable]`,
      skuCode: sku.skuCode,
      unitLabel: sku.variantLabel,
      leadTimeHours: 24,
      partnerId,
      storeId: store.id
    };
  }

  const [rule, override] = await Promise.all([
    prisma.partnerTradeRule.findUnique({
      where: {
        partnerId_domain_brandName_subCategory: {
          partnerId,
          domain: "paints",
          brandName: sku.family.brandName,
          subCategory: sku.family.subCategory
        }
      }
    }),
    prisma.partnerTradeSkuOverride.findUnique({
      where: { partnerId_masterSkuId: { partnerId, masterSkuId: sku.id } }
    })
  ]);

  if (!rule?.isActive && !override && sku.family.partnerId !== partnerId) {
    throw new Error("PAINT_OFFER_NOT_ACTIVE");
  }
  if (override && override.isInStock === false) {
    throw new Error("PAINT_SKU_OUT_OF_STOCK");
  }

  const priced = computeEffectivePaintPrice(
    toNum(sku.mrp),
    toNum(sku.packSizeValue, 1),
    rule?.isActive ? toNum(rule.defaultDiscountPct) : 0,
    override ? toNullableNum(override.customPrice) : null
  );

  const shadeSuffix = params.shadeCode?.trim()
    ? ` [Shade: ${params.shadeCode.trim()}${params.shadeName?.trim() ? ` ${params.shadeName.trim()}` : ""}]`
    : sku.family.shadePricingMode === "tint_quote_required"
    ? " [Base White]"
    : "";

  return {
    effectiveUnitPriceMinor: Math.round(priced.effectiveBasePrice * 100),
    productName: `${sku.family.name} — ${sku.variantLabel}${shadeSuffix}`,
    skuCode: sku.skuCode,
    unitLabel: sku.variantLabel,
    leadTimeHours: override ? Number(override.leadTimeHours ?? 0) : 0,
    partnerId,
    storeId: store.id
  };
}
