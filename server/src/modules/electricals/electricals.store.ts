import {
  computeEffectiveElectricalPrice,
  ELECTRICALS_CATEGORY_SLUG,
  type ElectricalFamilyCatalogCard,
  type ElectricalFamilyDetailResponse,
  type ElectricalMode,
  type ElectricalPartnerOfferSummary,
  type ElectricalPartnerSkuPrice,
  type ElectricalSkuDto,
  type ElectricalSpecsJson,
  type ElectricalSubCategory,
  type PartnerElectricalRuleDto,
  type PartnerElectricalSetupResponse,
  type PartnerElectricalSkuOverrideDto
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

function parseStockedOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function mapElectricalSku(row: any): ElectricalSkuDto {
  return {
    id: row.id,
    familyId: row.familyId,
    skuCode: row.skuCode,
    variantLabel: row.variantLabel,
    sizeSqmm: toNullableNum(row.sizeSqmm),
    conduitSizeMm: row.conduitSizeMm ?? null,
    ampRating: row.ampRating ?? null,
    poles: row.poles ?? null,
    moduleCount: row.moduleCount ?? null,
    wattage: row.wattage ?? null,
    sweepMm: row.sweepMm ?? null,
    coilLengthM: row.coilLengthM ?? null,
    unitLabel: row.unitLabel,
    usageHint: row.usageHint ?? null,
    mrp: toNum(row.mrp),
    isResidentialStandard: Boolean(row.isResidentialStandard),
    sortOrder: row.sortOrder ?? 0
  };
}

export function mapElectricalRule(row: any): PartnerElectricalRuleDto {
  return {
    id: row.id,
    partnerId: row.partnerId,
    brandName: row.brandName,
    subCategory: row.subCategory,
    seriesOrGrade: row.seriesOrGrade,
    defaultDiscountPct: toNum(row.defaultDiscountPct),
    stockedOptions: parseStockedOptions(row.stockedOptionsJson),
    activeSizeTier: row.activeSizeTier,
    isActive: Boolean(row.isActive),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}

export function mapElectricalOverride(row: any): PartnerElectricalSkuOverrideDto {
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

function ruleKey(brandName: string, subCategory: string, seriesOrGrade: string): string {
  return `${brandName.trim().toLowerCase()}::${subCategory}::${seriesOrGrade.trim().toLowerCase()}`;
}

export async function getElectricalCatalog(params: {
  mode?: ElectricalMode;
  subCategory?: ElectricalSubCategory;
  brand?: string;
  series?: string;
  grade?: string;
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  sort?: "recommended" | "nearest" | "price_asc" | "price_desc";
}): Promise<{ items: ElectricalFamilyCatalogCard[]; brands: string[]; grades: string[] }> {
  const familyWhere: any = { domain: "electricals", isActive: true };
  if (params.mode) familyWhere.mode = params.mode;
  if (params.subCategory) familyWhere.subCategory = params.subCategory;
  if (params.brand && params.brand !== "all") {
    familyWhere.brandName = { equals: params.brand, mode: "insensitive" };
  }
  if (params.grade && params.grade !== "all") {
    familyWhere.insulationOrGrade = { equals: params.grade, mode: "insensitive" };
  }
  if (params.series && params.series !== "all") {
    familyWhere.seriesName = { contains: params.series, mode: "insensitive" };
  }

  const [families, activeRules, activeOverrides] = await Promise.all([
    prisma.electricalMasterFamily.findMany({
      where: familyWhere,
      include: { skus: { orderBy: [{ sortOrder: "asc" }, { mrp: "asc" }] } },
      orderBy: [{ mode: "asc" }, { subCategory: "asc" }, { brandName: "asc" }, { name: "asc" }]
    }),
    prisma.partnerElectricalRule.findMany({
      where: {
        domain: "electricals",
        isActive: true,
        partner: { verificationStatus: "APPROVED", isSuspended: false }
      },
      include: {
        partner: { include: { stores: { where: { isActive: true }, take: 1 } } }
      }
    }),
    prisma.partnerElectricalSkuOverride.findMany({
      where: { partner: { verificationStatus: "APPROVED", isSuspended: false } }
    })
  ]);

  const overrideMap = new Map<string, any>();
  for (const ov of activeOverrides) {
    overrideMap.set(`${ov.partnerId}::${ov.masterSkuId}`, ov);
  }

  const storeIds = Array.from(
    new Set(activeRules.map((r) => r.partner?.stores?.[0]?.id).filter((id): id is string => Boolean(id)))
  );
  const metricsMap = storeIds.length > 0 ? await loadSellerMetricsMap(storeIds) : new Map();

  const rulesByCombo = new Map<string, typeof activeRules>();
  for (const r of activeRules) {
    const key = ruleKey(r.brandName, r.subCategory, r.seriesOrGrade);
    const list = rulesByCombo.get(key) ?? [];
    list.push(r);
    rulesByCombo.set(key, list);
  }

  const queryLower = (params.q ?? "").trim().toLowerCase();
  const buyerLat = parseCoordinate(params.latitude);
  const buyerLng = parseCoordinate(params.longitude);

  const cards: ElectricalFamilyCatalogCard[] = [];
  const brandSet = new Set<string>();
  const gradeSet = new Set<string>();

  for (const fam of families) {
    const specs = (fam.specsJson ?? null) as ElectricalSpecsJson | null;
    if (queryLower) {
      const hay = `${fam.name} ${fam.brandName} ${fam.seriesName ?? ""} ${fam.insulationOrGrade} ${fam.standardCode ?? ""} ${fam.subCategory} ${fam.skus.map((s) => `${s.variantLabel} ${s.usageHint ?? ""}`).join(" ")}`.toLowerCase();
      if (!hay.includes(queryLower)) continue;
    }

    brandSet.add(fam.brandName);
    if (fam.insulationOrGrade) gradeSet.add(fam.insulationOrGrade);
    const skus = fam.skus.map(mapElectricalSku);
    if (skus.length === 0) continue;

    const minMrp = Math.min(...skus.map((s) => s.mrp));
    const maxMrp = Math.max(...skus.map((s) => s.mrp));
    const familyOptions = [...(specs?.color_variants ?? []), ...(specs?.cct_options ?? [])];

    const comboRules =
      rulesByCombo.get(ruleKey(fam.brandName, fam.subCategory, fam.insulationOrGrade)) ?? [];
    const offers: ElectricalPartnerOfferSummary[] = [];

    for (const rule of comboRules) {
      if (fam.partnerId && fam.partnerId !== rule.partnerId) continue;
      const store = rule.partner?.stores?.[0];
      if (!store) continue;

      const storeLat = parseCoordinate(store.latitude);
      const storeLng = parseCoordinate(store.longitude);
      let distanceKm: number | null = null;
      if (buyerLat !== null && buyerLng !== null && storeLat !== null && storeLng !== null) {
        distanceKm = Number(calculateDistanceKm(buyerLat, buyerLng, storeLat, storeLng).toFixed(1));
        if (distanceKm > Math.max(25, Number(store.serviceRadiusKm ?? 25))) continue;
      }

      const eligibleSkus =
        rule.activeSizeTier === "residential" ? skus.filter((s) => s.isResidentialStandard) : skus;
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
        const priced = computeEffectiveElectricalPrice(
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

      const ruleStocked = parseStockedOptions(rule.stockedOptionsJson);
      offers.push({
        partnerId: rule.partnerId,
        storeId: store.id,
        storeName: store.name,
        storeCity: store.city,
        storePhone: store.phone ?? null,
        distanceKm,
        defaultDiscountPct: toNum(rule.defaultDiscountPct),
        activeSizeTier: rule.activeSizeTier,
        stockedOptions: ruleStocked.length > 0 ? ruleStocked : familyOptions,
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
      if (params.sort === "nearest") return (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999);
      if (params.sort === "price_asc") return a.startingPrice - b.startingPrice;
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
      seriesName: fam.seriesName ?? null,
      insulationOrGrade: fam.insulationOrGrade,
      standardCode: fam.standardCode ?? null,
      name: fam.name,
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
    if (a.hasLocalOffer !== b.hasLocalOffer) return a.hasLocalOffer ? -1 : 1;
    const scoreDiff = (b.bestOffer?.organicScore ?? 0) - (a.bestOffer?.organicScore ?? 0);
    if (Math.abs(scoreDiff) > 0.01) return scoreDiff;
    return a.name.localeCompare(b.name);
  });

  return {
    items: cards,
    brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b)),
    grades: Array.from(gradeSet).sort((a, b) => a.localeCompare(b))
  };
}

export async function getElectricalFamilyDetail(
  slug: string,
  params: { latitude?: number; longitude?: number }
): Promise<ElectricalFamilyDetailResponse | null> {
  const family = await prisma.electricalMasterFamily.findUnique({
    where: { slug },
    include: { skus: { orderBy: [{ sortOrder: "asc" }, { mrp: "asc" }] } }
  });
  if (!family || !family.isActive) return null;

  const skus = family.skus.map(mapElectricalSku);
  const specs = (family.specsJson ?? null) as ElectricalSpecsJson | null;
  const familyOptions = [...(specs?.color_variants ?? []), ...(specs?.cct_options ?? [])];

  const rules = await prisma.partnerElectricalRule.findMany({
    where: {
      domain: "electricals",
      brandName: family.brandName,
      subCategory: family.subCategory,
      seriesOrGrade: family.insulationOrGrade,
      isActive: true,
      ...(family.partnerId ? { partnerId: family.partnerId } : {}),
      partner: { verificationStatus: "APPROVED", isSuspended: false }
    },
    include: {
      partner: { include: { stores: { where: { isActive: true }, take: 1 } } }
    }
  });

  const partnerIds = rules.map((r) => r.partnerId);
  const skuIds = skus.map((s) => s.id);
  const overrides =
    partnerIds.length > 0 && skuIds.length > 0
      ? await prisma.partnerElectricalSkuOverride.findMany({
          where: { partnerId: { in: partnerIds }, masterSkuId: { in: skuIds } }
        })
      : [];
  const ovMap = new Map<string, any>();
  for (const ov of overrides) ovMap.set(`${ov.partnerId}::${ov.masterSkuId}`, ov);

  const storeIds = rules.map((r) => r.partner?.stores?.[0]?.id).filter((id): id is string => Boolean(id));
  const metricsMap = storeIds.length > 0 ? await loadSellerMetricsMap(storeIds) : new Map();
  const buyerLat = parseCoordinate(params.latitude);
  const buyerLng = parseCoordinate(params.longitude);

  const partnerOffers: ElectricalFamilyDetailResponse["partnerOffers"] = [];

  for (const rule of rules) {
    const store = rule.partner?.stores?.[0];
    if (!store) continue;

    const storeLat = parseCoordinate(store.latitude);
    const storeLng = parseCoordinate(store.longitude);
    const distanceKm =
      buyerLat !== null && buyerLng !== null && storeLat !== null && storeLng !== null
        ? Number(calculateDistanceKm(buyerLat, buyerLng, storeLat, storeLng).toFixed(1))
        : null;

    const pricedSkus: ElectricalPartnerSkuPrice[] = skus.map((sku) => {
      const ov = ovMap.get(`${rule.partnerId}::${sku.id}`);
      const priced = computeEffectiveElectricalPrice(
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
    const ruleStocked = parseStockedOptions(rule.stockedOptionsJson);

    partnerOffers.push({
      partnerId: rule.partnerId,
      storeId: store.id,
      storeName: store.name,
      storeCity: store.city,
      storePhone: store.phone ?? null,
      distanceKm,
      defaultDiscountPct: toNum(rule.defaultDiscountPct),
      activeSizeTier: rule.activeSizeTier,
      stockedOptions: ruleStocked.length > 0 ? ruleStocked : familyOptions,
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
      seriesName: family.seriesName ?? null,
      insulationOrGrade: family.insulationOrGrade,
      standardCode: family.standardCode ?? null,
      name: family.name,
      imageUrl: family.imageUrl ?? null,
      specsJson: specs,
      partnerId: family.partnerId ?? null
    },
    skus,
    partnerOffers
  };
}

export async function getPartnerElectricalSetup(
  partnerId: string
): Promise<PartnerElectricalSetupResponse> {
  const [families, rules, overrides] = await Promise.all([
    prisma.electricalMasterFamily.findMany({
      where: {
        domain: "electricals",
        isActive: true,
        OR: [{ partnerId: null }, { partnerId }]
      },
      include: { skus: { orderBy: [{ sortOrder: "asc" }, { mrp: "asc" }] } },
      orderBy: [{ mode: "asc" }, { subCategory: "asc" }, { brandName: "asc" }]
    }),
    prisma.partnerElectricalRule.findMany({
      where: { partnerId, domain: "electricals" },
      orderBy: [{ brandName: "asc" }, { subCategory: "asc" }]
    }),
    prisma.partnerElectricalSkuOverride.findMany({ where: { partnerId } })
  ]);

  const comboMap = new Map<string, PartnerElectricalSetupResponse["matrixCombos"][number]>();
  for (const fam of families) {
    if (fam.partnerId) continue;
    const key = ruleKey(fam.brandName, fam.subCategory, fam.insulationOrGrade);
    const specs = (fam.specsJson ?? null) as ElectricalSpecsJson | null;
    const opts = [...(specs?.color_variants ?? []), ...(specs?.cct_options ?? [])];
    const existing = comboMap.get(key);
    if (existing) {
      existing.skuCount += fam.skus.length;
    } else {
      comboMap.set(key, {
        brandName: fam.brandName,
        subCategory: fam.subCategory,
        seriesOrGrade: fam.insulationOrGrade,
        mode: fam.mode,
        skuCount: fam.skus.length,
        sampleMrp: fam.skus[0] ? toNum(fam.skus[0].mrp) : 0,
        availableOptions: opts
      });
    }
  }

  return {
    matrixCombos: Array.from(comboMap.values()),
    rules: rules.map(mapElectricalRule),
    overrides: overrides.map(mapElectricalOverride),
    masterFamilies: families.map((f) => ({
      id: f.id,
      slug: f.slug,
      mode: f.mode,
      subCategory: f.subCategory,
      brandName: f.brandName,
      seriesName: f.seriesName ?? null,
      insulationOrGrade: f.insulationOrGrade,
      standardCode: f.standardCode ?? null,
      name: f.name,
      partnerId: f.partnerId ?? null,
      skus: f.skus.map(mapElectricalSku)
    }))
  };
}

export async function ensureElectricalAnchorStoreProduct(storeId: string) {
  const category = await prisma.category.upsert({
    where: { slug: ELECTRICALS_CATEGORY_SLUG },
    update: {},
    create: { name: "Electrical materials", slug: ELECTRICALS_CATEGORY_SLUG, icon: "Cable" }
  });

  const anchorProduct = await prisma.product.upsert({
    where: { slug: "electrical-catalog-fulfillment" },
    update: {},
    create: {
      categoryId: category.id,
      name: "Electricals & Lighting Catalog Order",
      slug: "electrical-catalog-fulfillment",
      description: "Anchor fulfillment product for master-catalog Electricals SKU orders.",
      unit: "unit",
      brand: "Etukas Electricals"
    }
  });

  const anchorSku = `ELEC-CAT-${storeId.slice(-12)}`;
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

export async function resolveAuthoritativeElectricalLine(params: {
  electricalSkuId: string;
  storeId: string;
  selectedVariantOption?: string;
}): Promise<{
  effectiveUnitPriceMinor: number;
  productName: string;
  skuCode: string;
  unitLabel: string;
  leadTimeHours: number;
  partnerId: string;
  storeId: string;
}> {
  const sku = await prisma.electricalMasterSku.findUnique({
    where: { id: params.electricalSkuId },
    include: { family: true }
  });
  if (!sku || !sku.family.isActive) {
    throw new Error("ELECTRICAL_SKU_NOT_FOUND");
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
    throw new Error("ELECTRICAL_STORE_UNAVAILABLE");
  }

  const partnerId = store.sellerProfile.id;
  const [rule, override] = await Promise.all([
    prisma.partnerElectricalRule.findUnique({
      where: {
        partnerId_domain_brandName_subCategory_seriesOrGrade: {
          partnerId,
          domain: "electricals",
          brandName: sku.family.brandName,
          subCategory: sku.family.subCategory,
          seriesOrGrade: sku.family.insulationOrGrade
        }
      }
    }),
    prisma.partnerElectricalSkuOverride.findUnique({
      where: {
        partnerId_masterSkuId: {
          partnerId,
          masterSkuId: sku.id
        }
      }
    })
  ]);

  if (!rule?.isActive && !override) {
    throw new Error("ELECTRICAL_OFFER_NOT_ACTIVE");
  }
  if (override && override.isInStock === false) {
    throw new Error("ELECTRICAL_SKU_OUT_OF_STOCK");
  }

  const priced = computeEffectiveElectricalPrice(
    toNum(sku.mrp),
    rule?.isActive ? toNum(rule.defaultDiscountPct) : 0,
    override ? toNullableNum(override.customPrice) : null
  );

  const optionSuffix = params.selectedVariantOption?.trim()
    ? ` [${params.selectedVariantOption.trim()}]`
    : "";

  return {
    effectiveUnitPriceMinor: Math.round(priced.effectivePrice * 100),
    productName: `${sku.family.name} — ${sku.variantLabel}${optionSuffix}`,
    skuCode: sku.skuCode,
    unitLabel: sku.unitLabel,
    leadTimeHours: override ? Number(override.leadTimeHours ?? 0) : 0,
    partnerId,
    storeId: store.id
  };
}
