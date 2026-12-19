import { z } from "zod";
import { computeEffectiveTradePrice, computeUnitMeasurePrice } from "./tradePricing.js";

export const PAINTS_CATEGORY_SLUG = "paints";

export const PAINT_MODES = ["finishes", "prep_waterproofing"] as const;
export type PaintMode = (typeof PAINT_MODES)[number];

export const PAINT_SUBCATEGORIES = [
  "interior_paints",
  "exterior_paints",
  "wood_metal",
  "putty_primers",
  "waterproofing",
  "tools_sundries"
] as const;
export type PaintSubCategory = (typeof PAINT_SUBCATEGORIES)[number];

export const PAINT_TIERS = ["economy", "mid", "luxury", "standard"] as const;
export type PaintTier = (typeof PAINT_TIERS)[number];

export const PAINT_FINISH_TYPES = [
  "matte",
  "soft_sheen",
  "high_sheen",
  "gloss",
  "satin",
  "primer",
  "putty",
  "coating"
] as const;
export type PaintFinishType = (typeof PAINT_FINISH_TYPES)[number];

export const PAINT_BASE_TYPES = [
  "water_based",
  "solvent_based",
  "cement_based",
  "accessory"
] as const;
export type PaintBaseType = (typeof PAINT_BASE_TYPES)[number];

export const SHADE_PRICING_MODES = [
  "fixed_white",
  "one_price",
  "tint_quote_required"
] as const;
export type ShadePricingMode = (typeof SHADE_PRICING_MODES)[number];

export const SHADE_TIERS = ["light", "mid", "dark", "custom"] as const;
export type ShadeTier = (typeof SHADE_TIERS)[number];

export const SHADE_CONFIRMATION_STATUSES = [
  "pending_dealer",
  "quoted_awaiting_buyer",
  "buyer_confirmed_locked",
  "mixed_dispatched",
  "rejected",
  "expired"
] as const;
export type ShadeConfirmationStatus = (typeof SHADE_CONFIRMATION_STATUSES)[number];

export const WATERPROOFING_PROBLEMS = [
  { id: "terrace_roof", label: "Terrace / Roof Heat & Seepage" },
  { id: "damp_exterior", label: "Damp Exterior Walls" },
  { id: "bathroom_seepage", label: "Bathroom / Tile Seepage" },
  { id: "hairline_cracks", label: "Hairline Cracks & Damp Patches" }
] as const;
export type WaterproofingProblemId = (typeof WATERPROOFING_PROBLEMS)[number]["id"];

export type PaintSubCategoryMeta = {
  id: PaintSubCategory;
  mode: PaintMode;
  label: string;
  shortLabel: string;
  description: string;
};

export const PAINT_SUBCATEGORY_META: readonly PaintSubCategoryMeta[] = [
  {
    id: "interior_paints",
    mode: "finishes",
    label: "Interior Wall Paints",
    shortLabel: "Interior Paints",
    description: "Distemper, economy, washable mid-range & luxury sheen emulsions"
  },
  {
    id: "exterior_paints",
    mode: "finishes",
    label: "Exterior Wall Paints",
    shortLabel: "Exterior Paints",
    description: "Anti-algal weatherproof & elastomeric coatings (3–12 yr warranty)"
  },
  {
    id: "wood_metal",
    mode: "finishes",
    label: "Wood & Metal Finishes",
    shortLabel: "Wood & Metal",
    description: "Synthetic enamels, red oxide/wood primers, melamine & PU polish"
  },
  {
    id: "putty_primers",
    mode: "prep_waterproofing",
    label: "Wall Putty & Primers",
    shortLabel: "Putty & Primers",
    description: "White cement putty (20/30/40 kg), acrylic putty & water/solvent primers"
  },
  {
    id: "waterproofing",
    mode: "prep_waterproofing",
    label: "Waterproofing & Chemicals",
    shortLabel: "Waterproofing",
    description: "Roof coatings, damp-proof basecoats, LW+ admixtures & crack fillers"
  },
  {
    id: "tools_sundries",
    mode: "prep_waterproofing",
    label: "Painting Tools & Sundries",
    shortLabel: "Rollers & Tools",
    description: "Rollers, brushes, putty blades, emery paper, masking tape & thinner"
  }
];

export type PaintSpecsJson = {
  waterproofing_problems?: WaterproofingProblemId[];
  vehicle_note?: string | null;
  application_area?: string | null;
  dilution_note?: string | null;
  washability?: string | null;
  drying_time?: string | null;
  included_parts?: string[];
  excluded_parts?: string[];
};

export function computeEffectivePaintPrice(
  mrp: number,
  packSizeValue?: number | null,
  defaultDiscountPct?: number | null,
  customPrice?: number | null
): {
  effectiveBasePrice: number;
  pricePerUnitMeasure: number | null;
  discountPct: number;
  savingsPerUnit: number;
  isCustomOverride: boolean;
} {
  const base = computeEffectiveTradePrice(mrp, defaultDiscountPct, customPrice, 75);
  return {
    effectiveBasePrice: base.effectivePrice,
    pricePerUnitMeasure: computeUnitMeasurePrice(base.effectivePrice, packSizeValue),
    discountPct: base.discountPct,
    savingsPerUnit: base.savingsPerUnit,
    isCustomOverride: base.isCustomOverride
  };
}

/**
 * DB-driven Paint & Putty Coverage Calculator:
 * Recommends optimal bucket/bag split from available SKU pack sizes.
 */
export function computePaintCoverageEstimate(params: {
  areaSqft: number;
  coverageSqftPerUnit: number;
  coats?: number;
  recommendedCoats?: number;
  availablePacks: Array<{ skuId: string; packSizeValue: number; packUnit: string; variantLabel: string }>;
}): {
  requiredUnits: number;
  packUnit: string;
  recommendedSplit: Array<{ skuId: string; variantLabel: string; packSizeValue: number; count: number }>;
  totalProvidedUnits: number;
} {
  const coats = Math.max(1, Number(params.coats ?? params.recommendedCoats ?? 2));
  const baseCoats = Math.max(1, Number(params.recommendedCoats ?? 2));
  const perCoatCoverage = Math.max(0.5, (Number(params.coverageSqftPerUnit) || 1) * baseCoats);
  const rawNeeded = (Math.max(0, Number(params.areaSqft) || 0) * coats) / perCoatCoverage;
  const requiredUnits = Number(Math.max(0, rawNeeded).toFixed(1));
  const packUnit = params.availablePacks[0]?.packUnit ?? "L";

  const sortedPacks = [...params.availablePacks]
    .filter((p) => p.packSizeValue > 0)
    .sort((a, b) => b.packSizeValue - a.packSizeValue);

  if (requiredUnits <= 0 || sortedPacks.length === 0) {
    return { requiredUnits, packUnit, recommendedSplit: [], totalProvidedUnits: 0 };
  }

  let remaining = requiredUnits;
  const counts = new Map<string, { skuId: string; variantLabel: string; packSizeValue: number; count: number }>();

  for (const pack of sortedPacks) {
    if (remaining >= pack.packSizeValue) {
      const cnt = Math.floor(remaining / pack.packSizeValue);
      if (cnt > 0) {
        counts.set(pack.skuId, { ...pack, count: cnt });
        remaining = Number((remaining - cnt * pack.packSizeValue).toFixed(2));
      }
    }
  }

  if (remaining > 0.05) {
    const smallest = sortedPacks[sortedPacks.length - 1];
    // Pick the smallest single pack that covers remaining cleanly
    const bestFit =
      [...sortedPacks].reverse().find((p) => p.packSizeValue >= remaining) ?? smallest;
    const prev = counts.get(bestFit.skuId);
    if (prev) prev.count += 1;
    else counts.set(bestFit.skuId, { ...bestFit, count: 1 });
  }

  const recommendedSplit = Array.from(counts.values());
  const totalProvidedUnits = Number(
    recommendedSplit.reduce((sum, p) => sum + p.packSizeValue * p.count, 0).toFixed(2)
  );

  return { requiredUnits, packUnit, recommendedSplit, totalProvidedUnits };
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const partnerPaintRuleSchema = z.object({
  brandName: z.string().trim().min(2).max(80),
  subCategory: z.enum(PAINT_SUBCATEGORIES),
  defaultDiscountPct: z.coerce.number().min(0).max(75),
  hasTintingMachine: z.boolean().default(false),
  isActive: z.boolean().default(true)
});

export const partnerPaintRulesBatchSchema = z.object({
  rules: z.array(partnerPaintRuleSchema).min(1).max(120)
});

export const partnerPaintSkuOverrideSchema = z.object({
  masterSkuId: z.string().min(1).optional(),
  customPrice: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  isInStock: z.boolean().default(true),
  leadTimeHours: z.coerce.number().int().min(0).max(720).default(0),
  deliveryAvailable: z.boolean().default(true),
  pickupAvailable: z.boolean().default(true)
});

export const partnerPaintSkuOverridesBatchSchema = z.object({
  overrides: z
    .array(
      partnerPaintSkuOverrideSchema.extend({
        masterSkuId: z.string().min(1)
      })
    )
    .min(1)
    .max(50)
});

export const partnerCustomPaintFamilySchema = z.object({
  mode: z.enum(PAINT_MODES),
  subCategory: z.enum(PAINT_SUBCATEGORIES),
  brandName: z.string().trim().min(2).max(80),
  seriesName: z.string().trim().max(80).optional().nullable(),
  tier: z.enum(PAINT_TIERS).default("standard"),
  finishType: z.enum(PAINT_FINISH_TYPES).default("matte"),
  baseType: z.enum(PAINT_BASE_TYPES).default("water_based"),
  coverageSqftPerUnit: z.coerce.number().min(0).max(1000).optional().nullable(),
  recommendedCoats: z.coerce.number().int().min(1).max(5).default(2),
  warrantyYears: z.coerce.number().int().min(0).max(25).optional().nullable(),
  shadePricingMode: z.enum(SHADE_PRICING_MODES).default("fixed_white"),
  isSealedFactoryPack: z.boolean().default(true),
  name: z.string().trim().min(3).max(140),
  imageUrl: z.string().trim().max(2_000_000).optional().nullable(),
  specsJson: z.record(z.unknown()).optional(),
  skus: z
    .array(
      z.object({
        variantLabel: z.string().trim().min(1).max(100),
        packSizeValue: z.coerce.number().positive().max(5000),
        packUnit: z.string().trim().min(1).max(20).default("L"),
        mrp: z.coerce.number().positive().max(10_000_000),
        customPrice: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
        weightKg: z.coerce.number().min(0).max(5000).optional().nullable(),
        leadTimeHours: z.coerce.number().int().min(0).max(720).default(0)
      })
    )
    .min(1)
    .max(20)
});

export const createShadeConfirmationSchema = z.object({
  partnerId: z.string().min(1),
  masterSkuId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(500),
  shadeCode: z.string().trim().min(2).max(40),
  shadeName: z.string().trim().max(80).optional().nullable(),
  shadeTier: z.enum(SHADE_TIERS).default("light")
});

export const dealerQuoteShadeSchema = z.object({
  tintChargePerUnit: z.coerce.number().min(0).max(100_000)
});

export const buyerConfirmShadeSchema = z.object({
  nonReturnableAck: z.literal(true, {
    errorMap: () => ({
      message: "You must acknowledge that custom-tinted paint cannot be cancelled or returned after mixing."
    })
  })
});

export const dealerShadeStatusSchema = z.object({
  status: z.enum(["mixed_dispatched", "rejected"])
});

// ─── DTO Types ────────────────────────────────────────────────────────────────

export type PaintSkuDto = {
  id: string;
  familyId: string;
  skuCode: string;
  variantLabel: string;
  packSizeValue: number;
  packUnit: string;
  mrp: number;
  weightKg: number | null;
  sortOrder: number;
};

export type PaintPartnerOfferSummary = {
  partnerId: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  storePhone: string | null;
  distanceKm: number | null;
  defaultDiscountPct: number;
  hasTintingMachine: boolean;
  organicScore: number;
  verifiedRating: number | null;
  reviewsCount: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  leadTimeHours: number;
  startingBasePrice: number;
  startingMrp: number;
  startingPricePerUnit: number | null;
  packUnit: string;
  maxDiscountPct: number;
};

export type PaintFamilyCatalogCard = {
  id: string;
  slug: string;
  mode: PaintMode;
  subCategory: PaintSubCategory;
  brandName: string;
  seriesName: string | null;
  tier: PaintTier;
  finishType: PaintFinishType;
  baseType: PaintBaseType;
  coverageSqftPerUnit: number | null;
  recommendedCoats: number;
  warrantyYears: number | null;
  shadePricingMode: ShadePricingMode;
  isSealedFactoryPack: boolean;
  name: string;
  imageUrl: string | null;
  specsJson: PaintSpecsJson | null;
  isCustomPartnerItem: boolean;
  skuCount: number;
  packUnit: string;
  minMrp: number;
  startingEffectivePrice: number;
  startingPricePerUnit: number | null;
  maxDiscountPct: number;
  localSellersCount: number;
  hasTintingDealer: boolean;
  hasLocalOffer: boolean;
  bestOffer: PaintPartnerOfferSummary | null;
};

export type PaintPartnerSkuPrice = PaintSkuDto & {
  effectiveBasePrice: number;
  pricePerUnitMeasure: number | null;
  discountPct: number;
  savingsPerUnit: number;
  isCustomOverride: boolean;
  isInStock: boolean;
  leadTimeHours: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
};

export type PaintFamilyDetailResponse = {
  family: {
    id: string;
    slug: string;
    mode: PaintMode;
    subCategory: PaintSubCategory;
    brandName: string;
    seriesName: string | null;
    tier: PaintTier;
    finishType: PaintFinishType;
    baseType: PaintBaseType;
    coverageSqftPerUnit: number | null;
    recommendedCoats: number;
    warrantyYears: number | null;
    shadePricingMode: ShadePricingMode;
    isSealedFactoryPack: boolean;
    name: string;
    imageUrl: string | null;
    specsJson: PaintSpecsJson | null;
    partnerId: string | null;
  };
  skus: PaintSkuDto[];
  partnerOffers: Array<
    PaintPartnerOfferSummary & {
      skus: PaintPartnerSkuPrice[];
    }
  >;
};

export type PaintShadeConfirmationDto = {
  id: string;
  customerId: string;
  customerName?: string;
  partnerId: string;
  storeId?: string;
  storeName?: string;
  storeCity?: string;
  masterSkuId: string;
  familyId?: string;
  familyName?: string;
  brandName?: string;
  variantLabel?: string;
  packUnit?: string;
  quantity: number;
  shadeCode: string;
  shadeName: string | null;
  shadeTier: ShadeTier;
  baseUnitPrice: number;
  tintChargePerUnit: number | null;
  finalTotalAmount: number | null;
  status: ShadeConfirmationStatus;
  nonReturnableAck: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PartnerPaintRuleDto = {
  id: string;
  partnerId: string;
  brandName: string;
  subCategory: PaintSubCategory;
  defaultDiscountPct: number;
  hasTintingMachine: boolean;
  isActive: boolean;
  updatedAt: string;
};

export type PartnerPaintSkuOverrideDto = {
  id: string;
  partnerId: string;
  masterSkuId: string;
  customPrice: number | null;
  isInStock: boolean;
  leadTimeHours: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  updatedAt: string;
};

export type PartnerPaintSetupResponse = {
  matrixCombos: Array<{
    brandName: string;
    subCategory: PaintSubCategory;
    mode: PaintMode;
    familyCount: number;
    skuCount: number;
    sampleMrp: number;
    isTintable: boolean;
  }>;
  rules: PartnerPaintRuleDto[];
  overrides: PartnerPaintSkuOverrideDto[];
  masterFamilies: Array<{
    id: string;
    slug: string;
    mode: PaintMode;
    subCategory: PaintSubCategory;
    brandName: string;
    seriesName: string | null;
    tier: PaintTier;
    finishType: PaintFinishType;
    shadePricingMode: ShadePricingMode;
    name: string;
    partnerId: string | null;
    skus: PaintSkuDto[];
  }>;
};

// ─── Master Seed Catalog (National + AP/TS Leaders, Zero Shade Row Bloat) ────

export type PaintSeedSku = {
  skuCode: string;
  variantLabel: string;
  packSizeValue: number;
  packUnit: string;
  mrp: number;
  weightKg?: number;
};

export type PaintSeedFamily = {
  slug: string;
  mode: PaintMode;
  subCategory: PaintSubCategory;
  brandName: string;
  seriesName?: string;
  tier: PaintTier;
  finishType: PaintFinishType;
  baseType: PaintBaseType;
  coverageSqftPerUnit?: number;
  recommendedCoats?: number;
  warrantyYears?: number;
  shadePricingMode: ShadePricingMode;
  isSealedFactoryPack?: boolean;
  name: string;
  specsJson: PaintSpecsJson;
  skus: PaintSeedSku[];
};

function pCode(s: string): string {
  return s.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
}
function pSlug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function emulsionPacks(code: string, prefix: string, mrp1L: number, include20L = true): PaintSeedSku[] {
  const packs: PaintSeedSku[] = [
    { skuCode: `${code}-${prefix}-1L`, variantLabel: "1 Litre Tin", packSizeValue: 1, packUnit: "L", mrp: Math.round(mrp1L), weightKg: 1.35 },
    { skuCode: `${code}-${prefix}-4L`, variantLabel: "4 Litre Bucket", packSizeValue: 4, packUnit: "L", mrp: Math.round(mrp1L * 3.85), weightKg: 5.3 },
    { skuCode: `${code}-${prefix}-10L`, variantLabel: "10 Litre Bucket", packSizeValue: 10, packUnit: "L", mrp: Math.round(mrp1L * 9.2), weightKg: 13.1 }
  ];
  if (include20L) {
    packs.push({
      skuCode: `${code}-${prefix}-20L`,
      variantLabel: "20 Litre Drum",
      packSizeValue: 20,
      packUnit: "L",
      mrp: Math.round(mrp1L * 17.9),
      weightKg: 26.2
    });
  }
  return packs;
}

function puttyPacks(code: string, prefix: string, mrp20kg: number): PaintSeedSku[] {
  return [
    { skuCode: `${code}-${prefix}-20KG`, variantLabel: "20 kg Bag", packSizeValue: 20, packUnit: "kg", mrp: Math.round(mrp20kg), weightKg: 20 },
    { skuCode: `${code}-${prefix}-30KG`, variantLabel: "30 kg Bag", packSizeValue: 30, packUnit: "kg", mrp: Math.round(mrp20kg * 1.44), weightKg: 30 },
    { skuCode: `${code}-${prefix}-40KG`, variantLabel: "40 kg Bag", packSizeValue: 40, packUnit: "kg", mrp: Math.round(mrp20kg * 1.86), weightKg: 40 }
  ];
}

function buildInteriorFamilies(): PaintSeedFamily[] {
  const specs: Array<{
    brand: string;
    series: string;
    tier: PaintTier;
    finish: PaintFinishType;
    mrp1L: number;
    cov: number;
    war: number;
    shadeMode?: ShadePricingMode;
  }> = [
    { brand: "Asian Paints", series: "Tractor Emulsion", tier: "economy", finish: "matte", mrp1L: 245, cov: 120, war: 3 },
    { brand: "Asian Paints", series: "Tractor Shyne", tier: "economy", finish: "soft_sheen", mrp1L: 310, cov: 125, war: 4 },
    { brand: "Asian Paints", series: "Apcolite Advanced", tier: "mid", finish: "soft_sheen", mrp1L: 495, cov: 135, war: 6 },
    { brand: "Asian Paints", series: "Royale Shyne", tier: "luxury", finish: "high_sheen", mrp1L: 780, cov: 145, war: 8 },
    { brand: "Berger", series: "Bison Acrylic", tier: "economy", finish: "matte", mrp1L: 235, cov: 118, war: 3 },
    { brand: "Berger", series: "Easy Clean", tier: "mid", finish: "soft_sheen", mrp1L: 485, cov: 135, war: 6 },
    { brand: "Berger", series: "Silk Glamor", tier: "luxury", finish: "high_sheen", mrp1L: 745, cov: 145, war: 8 },
    { brand: "Birla Opus", series: "Style Color Fresh", tier: "economy", finish: "matte", mrp1L: 230, cov: 120, war: 3 },
    { brand: "Birla Opus", series: "Calista Ever Clear", tier: "mid", finish: "soft_sheen", mrp1L: 470, cov: 135, war: 6 },
    { brand: "Birla Opus", series: "One Pure Elegance", tier: "luxury", finish: "high_sheen", mrp1L: 760, cov: 145, war: 8 },
    { brand: "Kansai Nerolac", series: "Beauty Gold", tier: "mid", finish: "soft_sheen", mrp1L: 430, cov: 130, war: 5 },
    { brand: "JSW Paints", series: "Halo Interior", tier: "luxury", finish: "high_sheen", mrp1L: 640, cov: 140, war: 7, shadeMode: "one_price" },
    { brand: "JSW Paints", series: "Pixa Classic", tier: "mid", finish: "soft_sheen", mrp1L: 410, cov: 130, war: 5, shadeMode: "one_price" },
    { brand: "Dulux", series: "SuperCover", tier: "mid", finish: "matte", mrp1L: 440, cov: 130, war: 5 },
    { brand: "Dulux", series: "Velvet Touch", tier: "luxury", finish: "high_sheen", mrp1L: 760, cov: 140, war: 8 },
    { brand: "Nippon Paint", series: "Breeze Silk", tier: "mid", finish: "soft_sheen", mrp1L: 465, cov: 135, war: 6 },
    { brand: "Indigo Paints", series: "Silver Series Interior", tier: "mid", finish: "soft_sheen", mrp1L: 445, cov: 132, war: 5 }
  ];

  return specs.map((s) => {
    const code = pCode(s.brand);
    const pref = pCode(s.series) + "IN";
    return {
      slug: `${pSlug(s.brand)}-${pSlug(s.series)}-interior`,
      mode: "finishes",
      subCategory: "interior_paints",
      brandName: s.brand,
      seriesName: s.series,
      tier: s.tier,
      finishType: s.finish,
      baseType: "water_based",
      coverageSqftPerUnit: s.cov,
      recommendedCoats: 2,
      warrantyYears: s.war,
      shadePricingMode: s.shadeMode ?? "tint_quote_required",
      isSealedFactoryPack: true,
      name: `${s.brand} ${s.series} Interior Emulsion`,
      specsJson: {
        washability: s.tier === "luxury" ? "High Stain Washable" : s.tier === "mid" ? "Washable" : "Wipeable",
        drying_time: "30–45 mins touch dry",
        dilution_note: "Mix 400–500 ml clean water per 1L",
        included_parts: ["Sealed Factory Tin / Bucket"]
      },
      skus: emulsionPacks(code, pref, s.mrp1L)
    };
  });
}

function buildExteriorFamilies(): PaintSeedFamily[] {
  const specs: Array<{
    brand: string;
    series: string;
    tier: PaintTier;
    finish: PaintFinishType;
    mrp1L: number;
    cov: number;
    war: number;
    shadeMode?: ShadePricingMode;
  }> = [
    { brand: "Asian Paints", series: "Ace Exterior", tier: "economy", finish: "matte", mrp1L: 280, cov: 55, war: 4 },
    { brand: "Asian Paints", series: "Apex Ultima", tier: "luxury", finish: "soft_sheen", mrp1L: 585, cov: 65, war: 10 },
    { brand: "Berger", series: "Walmasta", tier: "economy", finish: "matte", mrp1L: 265, cov: 55, war: 4 },
    { brand: "Berger", series: "WeatherCoat LongLife 10", tier: "luxury", finish: "soft_sheen", mrp1L: 615, cov: 65, war: 10 },
    { brand: "Birla Opus", series: "Style Power Bright", tier: "mid", finish: "matte", mrp1L: 340, cov: 60, war: 6 },
    { brand: "Birla Opus", series: "One True Life", tier: "luxury", finish: "soft_sheen", mrp1L: 625, cov: 65, war: 12 },
    { brand: "Kansai Nerolac", series: "Excel Total", tier: "luxury", finish: "soft_sheen", mrp1L: 575, cov: 62, war: 9 },
    { brand: "Dulux", series: "Weathershield Powerflexx", tier: "luxury", finish: "soft_sheen", mrp1L: 610, cov: 65, war: 10 },
    { brand: "JSW Paints", series: "Halo Exterior", tier: "luxury", finish: "soft_sheen", mrp1L: 560, cov: 60, war: 8, shadeMode: "one_price" },
    { brand: "Nippon Paint", series: "Weatherbond Pro", tier: "mid", finish: "matte", mrp1L: 490, cov: 60, war: 7 }
  ];

  return specs.map((s) => {
    const code = pCode(s.brand);
    const pref = pCode(s.series) + "EX";
    return {
      slug: `${pSlug(s.brand)}-${pSlug(s.series)}-exterior`,
      mode: "finishes",
      subCategory: "exterior_paints",
      brandName: s.brand,
      seriesName: s.series,
      tier: s.tier,
      finishType: s.finish,
      baseType: "water_based",
      coverageSqftPerUnit: s.cov,
      recommendedCoats: 2,
      warrantyYears: s.war,
      shadePricingMode: s.shadeMode ?? "tint_quote_required",
      isSealedFactoryPack: true,
      name: `${s.brand} ${s.series} Exterior Emulsion`,
      specsJson: {
        washability: "Anti-Algal & UV Dust-Proof",
        drying_time: "40 mins touch dry • 4 hrs recoat",
        vehicle_note: "20L drums ship conveniently on auto / mini-truck",
        included_parts: ["Sealed UV-Shield Bucket"]
      },
      skus: emulsionPacks(code, pref, s.mrp1L)
    };
  });
}

export const PAINTS_MASTER_SEED_CATALOG: readonly PaintSeedFamily[] = [
  ...buildInteriorFamilies(),
  ...buildExteriorFamilies(),
  // Wood & Metal Finishes
  ...[
    { brand: "Asian Paints", series: "Apcolite WoodTech", mrp1L: 460 },
    { brand: "Berger", series: "Luxol Hi-Gloss", mrp1L: 440 },
    { brand: "Birla Opus", series: "Allwood PU Enamel", mrp1L: 480 },
    { brand: "Sheenlac", series: "Melamine & Wood Polish", mrp1L: 520 }
  ].map((w) => {
    const code = pCode(w.brand);
    return {
      slug: `${pSlug(w.brand)}-${pSlug(w.series)}-wood-metal`,
      mode: "finishes" as const,
      subCategory: "wood_metal" as const,
      brandName: w.brand,
      seriesName: w.series,
      tier: "standard" as const,
      finishType: "gloss" as const,
      baseType: "solvent_based" as const,
      coverageSqftPerUnit: 110,
      recommendedCoats: 2,
      warrantyYears: 3,
      shadePricingMode: "fixed_white" as const,
      isSealedFactoryPack: true,
      name: `${w.brand} ${w.series} Wood & Metal Finish`,
      specsJson: {
        dilution_note: "Dilute with MTO / Turpentine or PU Thinner",
        excluded_parts: ["Thinner", "Brushes"]
      },
      skus: [
        { skuCode: `${code}-WM-500ML`, variantLabel: "500 ml Tin", packSizeValue: 0.5, packUnit: "L", mrp: Math.round(w.mrp1L * 0.55), weightKg: 0.6 },
        { skuCode: `${code}-WM-1L`, variantLabel: "1 Litre Tin", packSizeValue: 1, packUnit: "L", mrp: w.mrp1L, weightKg: 1.15 },
        { skuCode: `${code}-WM-4L`, variantLabel: "4 Litre Tin", packSizeValue: 4, packUnit: "L", mrp: Math.round(w.mrp1L * 3.8), weightKg: 4.5 },
        { skuCode: `${code}-WM-20L`, variantLabel: "20 Litre Drum", packSizeValue: 20, packUnit: "L", mrp: Math.round(w.mrp1L * 17.5), weightKg: 22 }
      ]
    };
  }),
  // Wall Putty & Primers
  ...[
    { brand: "Birla White", series: "WallCare Putty", mrp20: 660, cov: 18 },
    { brand: "Birla White", series: "WallSeal Waterproof Putty", mrp20: 920, cov: 17 },
    { brand: "JK WallMaxX", series: "White Cement Putty", mrp20: 645, cov: 18 },
    { brand: "Asian Paints", series: "TruCare Wall Putty", mrp20: 685, cov: 18 },
    { brand: "Indigo Paints", series: "Waterproof Polymer Putty", mrp20: 890, cov: 17 }
  ].map((p) => {
    const code = pCode(p.brand);
    const pref = pCode(p.series);
    return {
      slug: `${pSlug(p.brand)}-${pSlug(p.series)}`,
      mode: "prep_waterproofing" as const,
      subCategory: "putty_primers" as const,
      brandName: p.brand,
      seriesName: p.series,
      tier: "standard" as const,
      finishType: "putty" as const,
      baseType: "cement_based" as const,
      coverageSqftPerUnit: p.cov,
      recommendedCoats: 2,
      warrantyYears: 5,
      shadePricingMode: "fixed_white" as const,
      isSealedFactoryPack: true,
      name: `${p.brand} ${p.series}`,
      specsJson: {
        vehicle_note: "Heavy 40kg bags — mini-truck recommended for 10+ bags",
        included_parts: ["Moisture-Proof Factory Bag"]
      },
      skus: puttyPacks(code, pref, p.mrp20)
    };
  }),
  {
    slug: "asian-paints-trucare-interior-primer",
    mode: "prep_waterproofing",
    subCategory: "putty_primers",
    brandName: "Asian Paints",
    seriesName: "TruCare Water-Based Primer",
    tier: "standard",
    finishType: "primer",
    baseType: "water_based",
    coverageSqftPerUnit: 130,
    recommendedCoats: 1,
    warrantyYears: 3,
    shadePricingMode: "fixed_white",
    isSealedFactoryPack: true,
    name: "Asian Paints TruCare Interior Wall Primer",
    specsJson: { dilution_note: "Dilute 1:1 with clean water" },
    skus: emulsionPacks("AP", "TRPR", 215)
  },
  // Waterproofing & Construction Chemicals
  ...[
    { brand: "Dr. Fixit", series: "Roofseal Classic", mrp1L: 495, cov: 16, war: 5, probs: ["terrace_roof", "hairline_cracks"] as WaterproofingProblemId[] },
    { brand: "Dr. Fixit", series: "Raincoat Neo", mrp1L: 590, cov: 20, war: 7, probs: ["damp_exterior", "hairline_cracks"] as WaterproofingProblemId[] },
    { brand: "Dr. Fixit", series: "Pidiproof LW+", mrp1L: 185, cov: 50, war: 10, probs: ["bathroom_seepage", "terrace_roof"] as WaterproofingProblemId[] },
    { brand: "Asian Paints", series: "SmartCare Damp Proof", mrp1L: 525, cov: 10, war: 8, probs: ["terrace_roof", "damp_exterior"] as WaterproofingProblemId[] },
    { brand: "Birla Opus", series: "Alldry Wall Fix 4", mrp1L: 430, cov: 22, war: 4, probs: ["damp_exterior", "bathroom_seepage"] as WaterproofingProblemId[] },
    { brand: "Birla Opus", series: "Alldry Wall n Roof 10", mrp1L: 580, cov: 12, war: 10, probs: ["terrace_roof", "damp_exterior", "hairline_cracks"] as WaterproofingProblemId[] },
    { brand: "Berger", series: "Homeshield Dampstop", mrp1L: 470, cov: 18, war: 6, probs: ["damp_exterior", "bathroom_seepage"] as WaterproofingProblemId[] }
  ].map((wp) => {
    const code = pCode(wp.brand);
    const pref = pCode(wp.series) + "WP";
    return {
      slug: `${pSlug(wp.brand)}-${pSlug(wp.series)}`,
      mode: "prep_waterproofing" as const,
      subCategory: "waterproofing" as const,
      brandName: wp.brand,
      seriesName: wp.series,
      tier: "standard" as const,
      finishType: "coating" as const,
      baseType: "water_based" as const,
      coverageSqftPerUnit: wp.cov,
      recommendedCoats: 2,
      warrantyYears: wp.war,
      shadePricingMode: "fixed_white" as const,
      isSealedFactoryPack: true,
      name: `${wp.brand} ${wp.series} Waterproofing`,
      specsJson: {
        waterproofing_problems: wp.probs,
        washability: "Fiber-Reinforced Waterproof Barrier"
      },
      skus: emulsionPacks(code, pref, wp.mrp1L)
    };
  }),
  // Tools & Sundries
  {
    slug: "asian-paints-trucare-painting-tools-sundries",
    mode: "prep_waterproofing",
    subCategory: "tools_sundries",
    brandName: "Asian Paints",
    seriesName: "TruCare Tools & Sundries",
    tier: "standard",
    finishType: "coating",
    baseType: "accessory",
    shadePricingMode: "fixed_white",
    isSealedFactoryPack: true,
    name: "Painting Rollers, Brushes, Putty Blades & Masking Tape",
    specsJson: { included_parts: ["Pro Painter Grade Tools"] },
    skus: [
      { skuCode: "TOOL-ROL-9IN", variantLabel: '9" Felt Paint Roller + Handle', packSizeValue: 1, packUnit: "Piece", mrp: 295, weightKg: 0.3 },
      { skuCode: "TOOL-BRS-2IN", variantLabel: '2" Flat Bristle Brush', packSizeValue: 1, packUnit: "Piece", mrp: 120, weightKg: 0.1 },
      { skuCode: "TOOL-BRS-4IN", variantLabel: '4" Wide Wall Brush', packSizeValue: 1, packUnit: "Piece", mrp: 245, weightKg: 0.18 },
      { skuCode: "TOOL-BLD-6IN", variantLabel: '6" SS Putty Blade', packSizeValue: 1, packUnit: "Piece", mrp: 140, weightKg: 0.15 },
      { skuCode: "TOOL-EMR-120", variantLabel: "Sanding Emery Paper #120 (Pack of 10)", packSizeValue: 10, packUnit: "Set", mrp: 160, weightKg: 0.2 },
      { skuCode: "TOOL-TAPE-24", variantLabel: "Painter Masking Tape 24mm (Pack of 3)", packSizeValue: 3, packUnit: "Set", mrp: 195, weightKg: 0.22 },
      { skuCode: "TOOL-THN-1L", variantLabel: "MTO / NC Thinner • 1 Litre", packSizeValue: 1, packUnit: "L", mrp: 240, weightKg: 0.85 }
    ]
  }
];
