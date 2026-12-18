import { z } from "zod";

export const PLUMBING_CATEGORY_SLUG = "plumbing";

export const PLUMBING_MODES = ["rough_in", "bathware"] as const;
export type PlumbingMode = (typeof PLUMBING_MODES)[number];

export const PLUMBING_SUBCATEGORIES = [
  "pipes",
  "fittings",
  "tanks",
  "adhesives_pumps",
  "sanitaryware",
  "cp_fittings",
  "sinks_drains"
] as const;
export type PlumbingSubCategory = (typeof PLUMBING_SUBCATEGORIES)[number];

export const PLUMBING_SYSTEM_TYPES = ["CPVC", "uPVC", "SWR", "NA"] as const;
export type PlumbingSystemType = (typeof PLUMBING_SYSTEM_TYPES)[number];

export const PLUMBING_SIZE_TIERS = ["residential", "all"] as const;
export type PlumbingSizeTier = (typeof PLUMBING_SIZE_TIERS)[number];

export const PLUMBING_QUOTE_STATUSES = ["open", "quoted", "accepted", "closed"] as const;
export type PlumbingQuoteStatus = (typeof PLUMBING_QUOTE_STATUSES)[number];

export type PlumbingSubCategoryMeta = {
  id: PlumbingSubCategory;
  mode: PlumbingMode;
  label: string;
  shortLabel: string;
  description: string;
};

export const PLUMBING_SUBCATEGORY_META: readonly PlumbingSubCategoryMeta[] = [
  {
    id: "pipes",
    mode: "rough_in",
    label: "Pipes (CPVC / uPVC / SWR)",
    shortLabel: "Pipes",
    description: "IS 15778 CPVC, Sch 40/80 uPVC & IS 13592 SWR drainage pipes"
  },
  {
    id: "fittings",
    mode: "rough_in",
    label: "Pipe Fittings & Valves",
    shortLabel: "Fittings",
    description: "Elbows, tees, brass FTA/MTA, reducers, ball valves & unions"
  },
  {
    id: "tanks",
    mode: "rough_in",
    label: "Water Storage Tanks",
    shortLabel: "Tanks",
    description: "300L–5000L UV & multi-layer vertical / loft tanks"
  },
  {
    id: "adhesives_pumps",
    mode: "rough_in",
    label: "Adhesives, Accessories & Pumps",
    shortLabel: "Solvents & Pumps",
    description: "Solvent cement, Teflon tape, clamps & 0.5HP–2HP pumps"
  },
  {
    id: "sanitaryware",
    mode: "bathware",
    label: "Sanitaryware (WCs & Basins)",
    shortLabel: "Sanitaryware",
    description: "Wall-hung & floor-mounted WCs, Indian pans, basins & cisterns"
  },
  {
    id: "cp_fittings",
    mode: "bathware",
    label: "CP Fittings & Bathware",
    shortLabel: "Taps & Showers",
    description: "Bib/pillar cocks, mixers, concealed diverters & showers"
  },
  {
    id: "sinks_drains",
    mode: "bathware",
    label: "Kitchen Sinks & Drains",
    shortLabel: "Sinks & Drains",
    description: "SS 304 / Quartz sinks, floor traps, waste couplings & bottle traps"
  }
];

export const PLUMBING_BRAND_GROUPS = {
  pipesAndFittings: [
    "Sudhakar Group",
    "Ashirvad",
    "Astral",
    "Supreme",
    "Prince",
    "Finolex"
  ],
  tanks: ["Sintex", "Vectus", "Sudhakar Group", "Ashirvad"],
  sanitaryware: ["Parryware", "Hindware", "CERA", "Kohler"],
  cpFittings: ["Jaquar", "Essco", "Hindware", "Parryware", "Kohler"],
  sinksAndPumps: ["Nirali", "Carysil", "Astral", "Ashirvad", "Sudhakar Group", "Texmo", "Crompton"]
} as const;

export const PLUMBING_TRAP_TYPES = ["S-Trap", "P-Trap", "Floor Trap"] as const;
export const PLUMBING_MOUNT_TYPES = ["Wall-Hung", "Floor-Mounted", "Table-Top", "Under-Counter"] as const;
export const PLUMBING_FINISHES = ["Chrome", "Matte Black", "Brushed Gold", "SS Satin", "White Ceramic", "Quartz Black"] as const;

export type PlumbingSpecsJson = {
  trap_type?: string | null;
  mount_type?: string | null;
  finish?: string | null;
  material?: string | null;
  gauge?: string | null;
  dimensions?: string | null;
  included_parts?: string[];
  excluded_parts?: string[];
  warranty_years?: number | null;
  vehicle_note?: string | null;
  component_type?: "Concealed Body" | "Exposed Trim" | "Complete Set" | null;
  joint_type?: "Ring-fit" | "Selfit" | "Solvent Weld" | "Threaded" | null;
};

/**
 * Canonical runtime & SQL effective pricing rule:
 * COALESCE(custom_price, ROUND(mrp * (1 - COALESCE(default_discount_pct, 0) / 100.0)))
 */
export function computeEffectivePlumbingPrice(
  mrp: number,
  defaultDiscountPct?: number | null,
  customPrice?: number | null
): { effectivePrice: number; discountPct: number; savingsPerUnit: number; isCustomOverride: boolean } {
  const safeMrp = Math.max(0, Number(mrp) || 0);
  if (customPrice !== null && customPrice !== undefined && Number.isFinite(Number(customPrice)) && Number(customPrice) >= 0) {
    const eff = Math.round(Number(customPrice));
    const savings = Math.max(0, Math.round(safeMrp - eff));
    const pct = safeMrp > 0 ? Number((((safeMrp - eff) / safeMrp) * 100).toFixed(1)) : 0;
    return {
      effectivePrice: eff,
      discountPct: Math.max(0, pct),
      savingsPerUnit: savings,
      isCustomOverride: true
    };
  }
  const disc = Math.min(80, Math.max(0, Number(defaultDiscountPct ?? 0) || 0));
  const eff = Math.round(safeMrp * (1 - disc / 100));
  const savings = Math.max(0, Math.round(safeMrp - eff));
  return {
    effectivePrice: eff,
    discountPct: Number(disc.toFixed(1)),
    savingsPerUnit: savings,
    isCustomOverride: false
  };
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const partnerPlumbingRuleSchema = z.object({
  brandName: z.string().trim().min(2).max(80),
  subCategory: z.enum(PLUMBING_SUBCATEGORIES),
  systemType: z.enum(PLUMBING_SYSTEM_TYPES).default("NA"),
  defaultDiscountPct: z.coerce.number().min(0).max(80),
  activeSizeTier: z.enum(PLUMBING_SIZE_TIERS).default("residential"),
  isActive: z.boolean().default(true)
});

export const partnerPlumbingRulesBatchSchema = z.object({
  rules: z.array(partnerPlumbingRuleSchema).min(1).max(100)
});

export const partnerSkuOverrideSchema = z.object({
  customPrice: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  isInStock: z.boolean().default(true),
  leadTimeHours: z.coerce.number().int().min(0).max(720).default(0),
  deliveryAvailable: z.boolean().default(true),
  pickupAvailable: z.boolean().default(true)
});

export const partnerCustomPlumbingFamilySchema = z.object({
  mode: z.enum(PLUMBING_MODES),
  subCategory: z.enum(PLUMBING_SUBCATEGORIES),
  brandName: z.string().trim().min(2).max(80),
  systemType: z.enum(PLUMBING_SYSTEM_TYPES).default("NA"),
  name: z.string().trim().min(3).max(140),
  collectionSeries: z.string().trim().max(80).optional().nullable(),
  standardCode: z.string().trim().max(60).optional().nullable(),
  imageUrl: z.string().trim().max(2_000_000).optional().nullable(),
  specsJson: z
    .object({
      trap_type: z.string().max(60).optional().nullable(),
      mount_type: z.string().max(60).optional().nullable(),
      finish: z.string().max(60).optional().nullable(),
      material: z.string().max(80).optional().nullable(),
      gauge: z.string().max(40).optional().nullable(),
      dimensions: z.string().max(80).optional().nullable(),
      included_parts: z.array(z.string().max(80)).max(15).optional(),
      excluded_parts: z.array(z.string().max(80)).max(15).optional(),
      warranty_years: z.coerce.number().int().min(0).max(50).optional().nullable(),
      vehicle_note: z.string().max(160).optional().nullable(),
      component_type: z.enum(["Concealed Body", "Exposed Trim", "Complete Set"]).optional().nullable(),
      joint_type: z.enum(["Ring-fit", "Selfit", "Solvent Weld", "Threaded"]).optional().nullable()
    })
    .optional(),
  skus: z
    .array(
      z.object({
        variantLabel: z.string().trim().min(1).max(100),
        sizeInch: z.string().trim().max(30).optional().nullable(),
        sizeMm: z.string().trim().max(30).optional().nullable(),
        pressureClass: z.string().trim().max(30).default("NA"),
        unitLabel: z.string().trim().min(1).max(40).default("Piece"),
        mrp: z.coerce.number().positive().max(10_000_000),
        customPrice: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
        weightKg: z.coerce.number().min(0).max(5000).optional().nullable(),
        leadTimeHours: z.coerce.number().int().min(0).max(720).default(0),
        isResidentialStandard: z.boolean().default(true)
      })
    )
    .min(1)
    .max(30)
});

export const plumbingQuoteRequestSchema = z.object({
  imageUrl: z.string().trim().min(10).max(7_000_000),
  notes: z.string().trim().max(1000).optional().nullable(),
  locationText: z.string().trim().min(2).max(200),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable()
});

export const plumbingQuoteResponseSchema = z.object({
  totalQuoteAmount: z.coerce.number().positive().max(50_000_000),
  estimateImageUrl: z.string().trim().max(7_000_000).optional().nullable(),
  partnerNotes: z.string().trim().max(1000).optional().nullable(),
  deliveryEta: z.string().trim().min(2).max(80).default("Same / Next Day")
});

// ─── DTO Types ────────────────────────────────────────────────────────────────

export type PlumbingSkuDto = {
  id: string;
  familyId: string;
  skuCode: string;
  variantLabel: string;
  sizeInch: string | null;
  sizeMm: string | null;
  pressureClass: string;
  lengthM: number | null;
  capacityLiters: number | null;
  layersCount: number | null;
  unitLabel: string;
  mrp: number;
  weightKg: number | null;
  isResidentialStandard: boolean;
  sortOrder: number;
};

export type PlumbingPartnerOfferSummary = {
  partnerId: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  storePhone: string | null;
  distanceKm: number | null;
  defaultDiscountPct: number;
  activeSizeTier: PlumbingSizeTier;
  organicScore: number;
  verifiedRating: number | null;
  reviewsCount: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
  leadTimeHours: number;
  startingPrice: number;
  startingMrp: number;
  maxDiscountPct: number;
};

export type PlumbingFamilyCatalogCard = {
  id: string;
  slug: string;
  mode: PlumbingMode;
  subCategory: PlumbingSubCategory;
  brandName: string;
  systemType: PlumbingSystemType;
  name: string;
  collectionSeries: string | null;
  standardCode: string | null;
  imageUrl: string | null;
  specsJson: PlumbingSpecsJson | null;
  isCustomPartnerItem: boolean;
  skuCount: number;
  minMrp: number;
  maxMrp: number;
  startingEffectivePrice: number;
  maxDiscountPct: number;
  localSellersCount: number;
  hasLocalOffer: boolean;
  bestOffer: PlumbingPartnerOfferSummary | null;
};

export type PlumbingPartnerSkuPrice = PlumbingSkuDto & {
  effectivePrice: number;
  discountPct: number;
  savingsPerUnit: number;
  isCustomOverride: boolean;
  isInStock: boolean;
  leadTimeHours: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
};

export type PlumbingFamilyDetailResponse = {
  family: {
    id: string;
    slug: string;
    mode: PlumbingMode;
    subCategory: PlumbingSubCategory;
    brandName: string;
    systemType: PlumbingSystemType;
    name: string;
    collectionSeries: string | null;
    standardCode: string | null;
    imageUrl: string | null;
    specsJson: PlumbingSpecsJson | null;
    partnerId: string | null;
  };
  skus: PlumbingSkuDto[];
  partnerOffers: Array<
    PlumbingPartnerOfferSummary & {
      skus: PlumbingPartnerSkuPrice[];
    }
  >;
};

export type PlumbingQuoteResponseDto = {
  id: string;
  requestId: string;
  partnerId: string;
  storeName?: string;
  storeCity?: string;
  storePhone?: string | null;
  totalQuoteAmount: number;
  estimateImageUrl: string | null;
  partnerNotes: string | null;
  deliveryEta: string;
  createdAt: string;
};

export type PlumbingQuoteRequestDto = {
  id: string;
  customerId: string;
  customerName?: string;
  imageUrl: string;
  notes: string | null;
  locationText: string;
  lat: number | null;
  lng: number | null;
  status: PlumbingQuoteStatus;
  createdAt: string;
  distanceKm?: number | null;
  responses: PlumbingQuoteResponseDto[];
};

export type PartnerPlumbingRuleDto = {
  id: string;
  partnerId: string;
  brandName: string;
  subCategory: PlumbingSubCategory;
  systemType: PlumbingSystemType;
  defaultDiscountPct: number;
  activeSizeTier: PlumbingSizeTier;
  isActive: boolean;
  updatedAt: string;
};

export type PartnerSkuOverrideDto = {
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

export type PartnerPlumbingSetupResponse = {
  matrixCombos: Array<{
    brandName: string;
    subCategory: PlumbingSubCategory;
    systemType: PlumbingSystemType;
    mode: PlumbingMode;
    skuCount: number;
    sampleMrp: number;
  }>;
  rules: PartnerPlumbingRuleDto[];
  overrides: PartnerSkuOverrideDto[];
  masterFamilies: Array<{
    id: string;
    slug: string;
    mode: PlumbingMode;
    subCategory: PlumbingSubCategory;
    brandName: string;
    systemType: PlumbingSystemType;
    name: string;
    collectionSeries: string | null;
    standardCode: string | null;
    partnerId: string | null;
    skus: PlumbingSkuDto[];
  }>;
};

// ─── Master Seed Catalog (AP/TS + National Brands) ────────────────────────────

export type PlumbingSeedSku = {
  skuCode: string;
  variantLabel: string;
  sizeInch?: string;
  sizeMm?: string;
  pressureClass?: string;
  lengthM?: number;
  capacityLiters?: number;
  layersCount?: number;
  unitLabel: string;
  mrp: number;
  weightKg?: number;
  isResidentialStandard: boolean;
};

export type PlumbingSeedFamily = {
  slug: string;
  mode: PlumbingMode;
  subCategory: PlumbingSubCategory;
  brandName: string;
  systemType: PlumbingSystemType;
  name: string;
  collectionSeries?: string;
  standardCode?: string;
  imageUrl?: string;
  specsJson: PlumbingSpecsJson;
  skus: PlumbingSeedSku[];
};

const CPVC_PIPE_SIZES: Array<{ inch: string; mm: string; sdr11Mrp: number; sdr135Mrp: number; w11: number; w135: number; res: boolean }> = [
  { inch: '1/2"', mm: "15mm", sdr11Mrp: 315, sdr135Mrp: 270, w11: 0.42, w135: 0.36, res: true },
  { inch: '3/4"', mm: "20mm", sdr11Mrp: 455, sdr135Mrp: 385, w11: 0.68, w135: 0.56, res: true },
  { inch: '1"', mm: "25mm", sdr11Mrp: 685, sdr135Mrp: 580, w11: 1.05, w135: 0.88, res: true },
  { inch: '1-1/4"', mm: "32mm", sdr11Mrp: 1090, sdr135Mrp: 920, w11: 1.62, w135: 1.38, res: true },
  { inch: '1-1/2"', mm: "40mm", sdr11Mrp: 1480, sdr135Mrp: 1240, w11: 2.25, w135: 1.9, res: false },
  { inch: '2"', mm: "50mm", sdr11Mrp: 2390, sdr135Mrp: 2010, w11: 3.6, w135: 3.0, res: false }
];

const UPVC_PIPE_SIZES: Array<{ inch: string; mm: string; s40: number; s80: number; w40: number; w80: number; res: boolean }> = [
  { inch: '1/2"', mm: "15mm", s40: 290, s80: 390, w40: 0.85, w80: 1.15, res: true },
  { inch: '3/4"', mm: "20mm", s40: 390, s80: 520, w40: 1.18, w80: 1.58, res: true },
  { inch: '1"', mm: "25mm", s40: 575, s80: 760, w40: 1.75, w80: 2.3, res: true },
  { inch: '1-1/4"', mm: "32mm", s40: 780, s80: 1050, w40: 2.38, w80: 3.15, res: true },
  { inch: '1-1/2"', mm: "40mm", s40: 940, s80: 1260, w40: 2.86, w80: 3.82, res: false },
  { inch: '2"', mm: "50mm", s40: 1260, s80: 1710, w40: 3.88, w80: 5.2, res: false },
  { inch: '3"', mm: "80mm", s40: 2650, s80: 3580, w40: 8.1, w80: 10.6, res: false },
  { inch: '4"', mm: "100mm", s40: 3720, s80: 5150, w40: 11.4, w80: 15.2, res: false }
];

const SWR_PIPE_SIZES: Array<{ mm: string; typeA: number; typeB: number; wA: number; wB: number; res: boolean }> = [
  { mm: "75mm", typeA: 640, typeB: 820, wA: 2.1, wB: 2.8, res: true },
  { mm: "90mm", typeA: 830, typeB: 1080, wA: 2.75, wB: 3.65, res: true },
  { mm: "110mm", typeA: 1120, typeB: 1460, wA: 3.6, wB: 4.85, res: true },
  { mm: "160mm", typeA: 2380, typeB: 3090, wA: 7.4, wB: 9.8, res: false }
];

function brandCode(brand: string): string {
  return brand.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
}

function brandSlug(brand: string): string {
  return brand.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function buildPipeFamilies(): PlumbingSeedFamily[] {
  const pipeBrands: Array<{ name: string; mult: number }> = [
    { name: "Sudhakar Group", mult: 0.94 },
    { name: "Ashirvad", mult: 1.03 },
    { name: "Astral", mult: 1.05 },
    { name: "Supreme", mult: 0.99 },
    { name: "Prince", mult: 0.97 },
    { name: "Finolex", mult: 1.0 }
  ];

  const families: PlumbingSeedFamily[] = [];
  for (const b of pipeBrands) {
    const code = brandCode(b.name);
    const slugB = brandSlug(b.name);

    families.push({
      slug: `${slugB}-cpvc-pipes-is15778`,
      mode: "rough_in",
      subCategory: "pipes",
      brandName: b.name,
      systemType: "CPVC",
      name: `${b.name} CPVC Hot & Cold Water Pipes`,
      collectionSeries: "Pro CPVC",
      standardCode: "IS 15778 / ASTM D2846",
      specsJson: {
        material: "Chlorinated PVC (Lead-Free)",
        joint_type: "Solvent Weld",
        warranty_years: 25,
        vehicle_note: "3m lengths fit easily on auto / mini-truck",
        included_parts: ["3m Factory-Checked Pipe Length"],
        excluded_parts: ["CPVC Solvent Cement", "Brass Elbows & Clamps"]
      },
      skus: CPVC_PIPE_SIZES.flatMap((sz) => [
        {
          skuCode: `${code}-CPVC-S11-${sz.mm.toUpperCase()}`,
          variantLabel: `${sz.inch} (${sz.mm}) • SDR 11 • 3m`,
          sizeInch: sz.inch,
          sizeMm: sz.mm,
          pressureClass: "SDR 11",
          lengthM: 3,
          unitLabel: "3m Length",
          mrp: Math.round((sz.sdr11Mrp * b.mult) / 5) * 5,
          weightKg: sz.w11,
          isResidentialStandard: sz.res
        },
        {
          skuCode: `${code}-CPVC-S135-${sz.mm.toUpperCase()}`,
          variantLabel: `${sz.inch} (${sz.mm}) • SDR 13.5 • 3m`,
          sizeInch: sz.inch,
          sizeMm: sz.mm,
          pressureClass: "SDR 13.5",
          lengthM: 3,
          unitLabel: "3m Length",
          mrp: Math.round((sz.sdr135Mrp * b.mult) / 5) * 5,
          weightKg: sz.w135,
          isResidentialStandard: sz.res
        }
      ])
    });

    families.push({
      slug: `${slugB}-upvc-pipes-astm`,
      mode: "rough_in",
      subCategory: "pipes",
      brandName: b.name,
      systemType: "uPVC",
      name: `${b.name} uPVC Cold Water Plumbing Pipes`,
      collectionSeries: "Schedule 40 / 80",
      standardCode: "ASTM D1785",
      specsJson: {
        material: "Unplasticized PVC (UV Stabilized)",
        joint_type: "Solvent Weld",
        warranty_years: 20,
        vehicle_note: "6m full lengths require flatbed / pickup truck",
        included_parts: ["6m Pressure-Tested Pipe"],
        excluded_parts: ["uPVC Solvent Cement", "Pipe Clamps"]
      },
      skus: UPVC_PIPE_SIZES.flatMap((sz) => [
        {
          skuCode: `${code}-UPVC-S40-${sz.mm.toUpperCase()}`,
          variantLabel: `${sz.inch} (${sz.mm}) • Sch 40 • 6m`,
          sizeInch: sz.inch,
          sizeMm: sz.mm,
          pressureClass: "Sch 40",
          lengthM: 6,
          unitLabel: "6m Length",
          mrp: Math.round((sz.s40 * b.mult) / 5) * 5,
          weightKg: sz.w40,
          isResidentialStandard: sz.res
        },
        {
          skuCode: `${code}-UPVC-S80-${sz.mm.toUpperCase()}`,
          variantLabel: `${sz.inch} (${sz.mm}) • Sch 80 • 6m`,
          sizeInch: sz.inch,
          sizeMm: sz.mm,
          pressureClass: "Sch 80",
          lengthM: 6,
          unitLabel: "6m Length",
          mrp: Math.round((sz.s80 * b.mult) / 5) * 5,
          weightKg: sz.w80,
          isResidentialStandard: sz.res
        }
      ])
    });

    families.push({
      slug: `${slugB}-swr-drainage-pipes`,
      mode: "rough_in",
      subCategory: "pipes",
      brandName: b.name,
      systemType: "SWR",
      name: `${b.name} SWR Soil, Waste & Rain Pipes`,
      collectionSeries: "Ring-Fit / Selfit",
      standardCode: "IS 13592",
      specsJson: {
        material: "Rigid SWR uPVC",
        joint_type: "Ring-fit",
        warranty_years: 15,
        vehicle_note: "Type A for rain/vent; Type B for soil/waste lines",
        included_parts: ["Rubber Ring (Ring-fit)"],
        excluded_parts: ["Rubber Lubricant", "Door Bend / Pipe Clips"]
      },
      skus: SWR_PIPE_SIZES.flatMap((sz) => [
        {
          skuCode: `${code}-SWR-TA-${sz.mm.toUpperCase()}`,
          variantLabel: `${sz.mm} • Type A (Vent/Rain) • 3m`,
          sizeMm: sz.mm,
          pressureClass: "Type A",
          lengthM: 3,
          unitLabel: "3m Length",
          mrp: Math.round((sz.typeA * b.mult) / 5) * 5,
          weightKg: sz.wA,
          isResidentialStandard: sz.res
        },
        {
          skuCode: `${code}-SWR-TB-${sz.mm.toUpperCase()}`,
          variantLabel: `${sz.mm} • Type B (Soil/Waste) • 3m`,
          sizeMm: sz.mm,
          pressureClass: "Type B",
          lengthM: 3,
          unitLabel: "3m Length",
          mrp: Math.round((sz.typeB * b.mult) / 5) * 5,
          weightKg: sz.wB,
          isResidentialStandard: sz.res
        }
      ])
    });

    // Fittings pack per brand (CPVC core fittings)
    families.push({
      slug: `${slugB}-cpvc-fittings-valves`,
      mode: "rough_in",
      subCategory: "fittings",
      brandName: b.name,
      systemType: "CPVC",
      name: `${b.name} CPVC Fittings, Brass FTA/MTA & Valves`,
      collectionSeries: "SDR 11 Heavy Fittings",
      standardCode: "IS 15778",
      specsJson: {
        material: "CPVC + Forged Brass Inserts",
        joint_type: "Solvent Weld",
        warranty_years: 20,
        included_parts: ["Leak-Proof Brass Thread (FTA/MTA)"],
        excluded_parts: ["Solvent Cement", "Teflon Tape"]
      },
      skus: [
        { skuCode: `${code}-FIT-ELB90-20`, variantLabel: '90° Elbow • 3/4" (20mm)', sizeInch: '3/4"', sizeMm: "20mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(32 * b.mult), weightKg: 0.04, isResidentialStandard: true },
        { skuCode: `${code}-FIT-ELB45-20`, variantLabel: '45° Elbow • 3/4" (20mm)', sizeInch: '3/4"', sizeMm: "20mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(34 * b.mult), weightKg: 0.04, isResidentialStandard: true },
        { skuCode: `${code}-FIT-TEE-25`, variantLabel: 'Equal Tee • 1" (25mm)', sizeInch: '1"', sizeMm: "25mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(58 * b.mult), weightKg: 0.07, isResidentialStandard: true },
        { skuCode: `${code}-FIT-CPL-25`, variantLabel: 'Coupler • 1" (25mm)', sizeInch: '1"', sizeMm: "25mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(30 * b.mult), weightKg: 0.035, isResidentialStandard: true },
        { skuCode: `${code}-FIT-RED-2520`, variantLabel: 'Reducer • 1" × 3/4"', sizeInch: '1"x3/4"', sizeMm: "25x20mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(42 * b.mult), weightKg: 0.045, isResidentialStandard: true },
        { skuCode: `${code}-FIT-BFTA-2015`, variantLabel: 'Brass FTA • 3/4" × 1/2"', sizeInch: '3/4"x1/2"', sizeMm: "20x15mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(138 * b.mult), weightKg: 0.11, isResidentialStandard: true },
        { skuCode: `${code}-FIT-BMTA-2015`, variantLabel: 'Brass MTA • 3/4" × 1/2"', sizeInch: '3/4"x1/2"', sizeMm: "20x15mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(145 * b.mult), weightKg: 0.12, isResidentialStandard: true },
        { skuCode: `${code}-FIT-BV-25`, variantLabel: 'Ball Valve • 1" (25mm)', sizeInch: '1"', sizeMm: "25mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(365 * b.mult), weightKg: 0.24, isResidentialStandard: true },
        { skuCode: `${code}-FIT-UNI-25`, variantLabel: 'Union • 1" (25mm)', sizeInch: '1"', sizeMm: "25mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(115 * b.mult), weightKg: 0.1, isResidentialStandard: true },
        { skuCode: `${code}-FIT-CAP-20`, variantLabel: 'End Cap • 3/4" (20mm)', sizeInch: '3/4"', sizeMm: "20mm", pressureClass: "SDR 11", unitLabel: "Piece", mrp: Math.round(18 * b.mult), weightKg: 0.02, isResidentialStandard: true }
      ]
    });
  }
  return families;
}

function buildTankFamilies(): PlumbingSeedFamily[] {
  const tankSpecs: Array<{ brand: string; series: string; mult: number; layers: number[] }> = [
    { brand: "Sintex", series: "Pure / Triple-to-6 Layer UV", mult: 1.08, layers: [3, 4, 6] },
    { brand: "Vectus", series: "Smart / Safe 6-Layer Foam", mult: 1.0, layers: [3, 6] },
    { brand: "Sudhakar Group", series: "Aqua Shield Multi-Layer", mult: 0.94, layers: [3, 4, 6] },
    { brand: "Ashirvad", series: "Pro Water Tank 10-Layer", mult: 1.12, layers: [4, 10] }
  ];
  const caps: Array<{ l: number; label: string; mrp: number; res: boolean; wt: number }> = [
    { l: 300, label: "300L Loft Tank", mrp: 2900, res: true, wt: 11 },
    { l: 500, label: "500L Vertical Overhead", mrp: 4550, res: true, wt: 18 },
    { l: 1000, label: "1000L Vertical Overhead", mrp: 8600, res: true, wt: 32 },
    { l: 2000, label: "2000L Vertical Overhead", mrp: 17200, res: true, wt: 62 },
    { l: 5000, label: "5000L Commercial Vertical", mrp: 43500, res: false, wt: 145 }
  ];

  return tankSpecs.map((t) => {
    const code = brandCode(t.brand);
    return {
      slug: `${brandSlug(t.brand)}-water-storage-tanks`,
      mode: "rough_in",
      subCategory: "tanks",
      brandName: t.brand,
      systemType: "NA",
      name: `${t.brand} Water Storage Tanks`,
      collectionSeries: t.series,
      standardCode: "IS 12701",
      specsJson: {
        material: "Food-Grade Virgin LLDPE",
        warranty_years: 10,
        vehicle_note: "Requires pickup / mini-truck delivery for 1000L+ tanks",
        included_parts: ["Threaded Air-Lock Lid"],
        excluded_parts: ["Tank Nipples", "Float Valve", "Overflow Fittings"]
      },
      skus: caps.flatMap((c) =>
        t.layers.map((ly) => ({
          skuCode: `${code}-TNK-${c.l}L-${ly}L`,
          variantLabel: `${c.label} • ${ly}-Layer UV`,
          capacityLiters: c.l,
          layersCount: ly,
          unitLabel: "Tank",
          mrp: Math.round((c.mrp * t.mult * (1 + (ly - 3) * 0.06)) / 50) * 50,
          weightKg: c.wt,
          isResidentialStandard: c.res
        }))
      )
    };
  });
}

export const PLUMBING_MASTER_SEED_CATALOG: readonly PlumbingSeedFamily[] = [
  ...buildPipeFamilies(),
  ...buildTankFamilies(),
  // Adhesives, Accessories & Pumps
  ...["Astral", "Ashirvad", "Sudhakar Group"].map((brand) => {
    const code = brandCode(brand);
    return {
      slug: `${brandSlug(brand)}-solvent-cement-accessories`,
      mode: "rough_in" as const,
      subCategory: "adhesives_pumps" as const,
      brandName: brand,
      systemType: "CPVC" as const,
      name: `${brand} CPVC/uPVC Solvent Cement & Accessories`,
      collectionSeries: "Heavy Duty Weld",
      standardCode: "ASTM F493 / D2564",
      specsJson: {
        material: "Industrial Low-VOC Solvent Resin",
        warranty_years: 1,
        included_parts: ["Dauber Brush Applicator Cap"],
        excluded_parts: ["Primer Cleaner"]
      },
      skus: [
        { skuCode: `${code}-SOL-50ML`, variantLabel: "CPVC Solvent Cement • 50 ml", unitLabel: "Tin", mrp: 115, weightKg: 0.08, isResidentialStandard: true },
        { skuCode: `${code}-SOL-100ML`, variantLabel: "CPVC Solvent Cement • 100 ml", unitLabel: "Tin", mrp: 205, weightKg: 0.14, isResidentialStandard: true },
        { skuCode: `${code}-SOL-250ML`, variantLabel: "CPVC Solvent Cement • 250 ml", unitLabel: "Tin", mrp: 440, weightKg: 0.32, isResidentialStandard: true },
        { skuCode: `${code}-SOL-500ML`, variantLabel: "uPVC Solvent Cement • 500 ml", unitLabel: "Tin", mrp: 610, weightKg: 0.58, isResidentialStandard: true },
        { skuCode: `${code}-SOL-1L`, variantLabel: "uPVC Solvent Cement • 1 Litre", unitLabel: "Tin", mrp: 1090, weightKg: 1.1, isResidentialStandard: false },
        { skuCode: `${code}-ACC-TEFLON`, variantLabel: "PTFE Teflon Tape • 12mm × 10m (Pack of 5)", unitLabel: "Pack", mrp: 125, weightKg: 0.06, isResidentialStandard: true },
        { skuCode: `${code}-ACC-NIPPLE-25`, variantLabel: 'Heavy Tank Nipple • 1" (25mm)', sizeInch: '1"', sizeMm: "25mm", unitLabel: "Piece", mrp: 145, weightKg: 0.12, isResidentialStandard: true }
      ]
    };
  }),
  ...["Texmo", "Crompton"].map((brand) => {
    const code = brandCode(brand);
    const mult = brand === "Texmo" ? 1.05 : 1.0;
    return {
      slug: `${brandSlug(brand)}-monoblock-water-pumps`,
      mode: "rough_in" as const,
      subCategory: "adhesives_pumps" as const,
      brandName: brand,
      systemType: "NA" as const,
      name: `${brand} Self-Priming Monoblock Pumps`,
      collectionSeries: "Residential Pressure Series",
      standardCode: "IS 9079",
      specsJson: {
        material: "Copper Winding / Brass Impeller",
        warranty_years: 2,
        included_parts: ["Motor & Pump Unit", "Warranty Card"],
        excluded_parts: ["Suction Foot Valve", "Starter Panel"]
      },
      skus: [
        { skuCode: `${code}-PMP-05HP`, variantLabel: "0.5 HP Self-Priming (25–30m Head)", unitLabel: "Unit", mrp: Math.round(4100 * mult), weightKg: 8.2, isResidentialStandard: true },
        { skuCode: `${code}-PMP-10HP`, variantLabel: "1.0 HP High-Head Monoblock", unitLabel: "Unit", mrp: Math.round(6400 * mult), weightKg: 11.5, isResidentialStandard: true },
        { skuCode: `${code}-PMP-15HP`, variantLabel: "1.5 HP Centrifugal Pump", unitLabel: "Unit", mrp: Math.round(9800 * mult), weightKg: 16.0, isResidentialStandard: false },
        { skuCode: `${code}-PMP-20HP`, variantLabel: "2.0 HP Heavy-Duty Sump Pump", unitLabel: "Unit", mrp: Math.round(13400 * mult), weightKg: 21.0, isResidentialStandard: false }
      ]
    };
  }),
  // Sanitaryware
  ...["Parryware", "Hindware", "CERA", "Kohler"].map((brand) => {
    const code = brandCode(brand);
    const mult = brand === "Kohler" ? 1.85 : brand === "Hindware" ? 1.05 : brand === "Parryware" ? 1.0 : 0.96;
    return {
      slug: `${brandSlug(brand)}-sanitaryware-wcs-basins`,
      mode: "bathware" as const,
      subCategory: "sanitaryware" as const,
      brandName: brand,
      systemType: "NA" as const,
      name: `${brand} Rimless WCs, Basins & Cisterns`,
      collectionSeries: brand === "Kohler" ? "ModernLife Edge" : "Prime Ceramic",
      standardCode: "IS 2556",
      specsJson: {
        trap_type: "S-Trap",
        mount_type: "Wall-Hung",
        finish: "White Ceramic",
        material: "Vitreous China Glazed Ceramic",
        warranty_years: 10,
        included_parts: ["Ceramic WC Bowl", "Soft-Close Seat Cover"],
        excluded_parts: ["Concealed Flush Tank", "Wall Mounting Frame", "Angle Cock"]
      },
      skus: [
        { skuCode: `${code}-WC-WH-PT`, variantLabel: "Wall-Hung Rimless WC • P-Trap", unitLabel: "Set", mrp: Math.round((8900 * mult) / 100) * 100, weightKg: 24, isResidentialStandard: true },
        { skuCode: `${code}-WC-FM-ST220`, variantLabel: "Floor-Mounted 1-Piece WC • S-Trap (220mm)", unitLabel: "Set", mrp: Math.round((10500 * mult) / 100) * 100, weightKg: 36, isResidentialStandard: true },
        { skuCode: `${code}-WC-IND-510`, variantLabel: "Indian Orissa Pan • 20\" (510mm)", unitLabel: "Piece", mrp: Math.round((1850 * mult) / 50) * 50, weightKg: 12, isResidentialStandard: true },
        { skuCode: `${code}-BSN-TT-OVL`, variantLabel: "Table-Top Oval Wash Basin", unitLabel: "Piece", mrp: Math.round((3600 * mult) / 50) * 50, weightKg: 11, isResidentialStandard: true },
        { skuCode: `${code}-CST-DUAL`, variantLabel: "Exposed Dual-Flush Cistern (3/6L)", unitLabel: "Piece", mrp: Math.round((2400 * mult) / 50) * 50, weightKg: 3.4, isResidentialStandard: true }
      ]
    };
  }),
  // CP Fittings & Bathware
  ...["Jaquar", "Essco", "Hindware", "Parryware", "Kohler"].map((brand) => {
    const code = brandCode(brand);
    const mult = brand === "Kohler" ? 1.9 : brand === "Jaquar" ? 1.25 : brand === "Essco" ? 0.88 : 1.0;
    return {
      slug: `${brandSlug(brand)}-cp-fittings-bathware`,
      mode: "bathware" as const,
      subCategory: "cp_fittings" as const,
      brandName: brand,
      systemType: "NA" as const,
      name: `${brand} CP Fittings, Mixers & Diverters`,
      collectionSeries: brand === "Jaquar" ? "Kubix Prime / Florentine" : brand === "Essco" ? "Delux Chrome" : "Classic Brass",
      standardCode: "IS 8931",
      specsJson: {
        mount_type: "Wall-Hung",
        finish: "Chrome",
        component_type: "Complete Set" as const,
        material: "Solid Brass with Triple Chrome Plating",
        warranty_years: brand === "Jaquar" || brand === "Kohler" ? 10 : 7,
        included_parts: ["Wall Flange", "Aerator Foam Flow"],
        excluded_parts: ["Concealed Diverter Body (order separately for Trim SKU)"]
      },
      skus: [
        { skuCode: `${code}-CP-BIB`, variantLabel: "Bib Cock (Foam Flow) • Chrome", unitLabel: "Piece", mrp: Math.round((1150 * mult) / 10) * 10, weightKg: 0.42, isResidentialStandard: true },
        { skuCode: `${code}-CP-PIL`, variantLabel: "Pillar Cock (Basin Tap) • Chrome", unitLabel: "Piece", mrp: Math.round((1520 * mult) / 10) * 10, weightKg: 0.56, isResidentialStandard: true },
        { skuCode: `${code}-CP-ANG`, variantLabel: "Angular Stop Cock • Chrome", unitLabel: "Piece", mrp: Math.round((790 * mult) / 10) * 10, weightKg: 0.28, isResidentialStandard: true },
        { skuCode: `${code}-CP-SNK`, variantLabel: "Swivel Sink Cock (Wall Mount)", unitLabel: "Piece", mrp: Math.round((2150 * mult) / 10) * 10, weightKg: 0.78, isResidentialStandard: true },
        { skuCode: `${code}-CP-DIV-BDY`, variantLabel: "3-Inlet Concealed Diverter Body (Rough-In)", unitLabel: "Piece", mrp: Math.round((3400 * mult) / 50) * 50, weightKg: 1.45, isResidentialStandard: true },
        { skuCode: `${code}-CP-DIV-TRM`, variantLabel: "Diverter Exposed Trim Plate & Lever", unitLabel: "Set", mrp: Math.round((2650 * mult) / 50) * 50, weightKg: 0.75, isResidentialStandard: true },
        { skuCode: `${code}-CP-SHW-8`, variantLabel: '8" Overhead Rain Shower with Arm', unitLabel: "Set", mrp: Math.round((2950 * mult) / 50) * 50, weightKg: 0.92, isResidentialStandard: true },
        { skuCode: `${code}-CP-HF-1M`, variantLabel: "Health Faucet Jet Spray with 1m Hose", unitLabel: "Set", mrp: Math.round((1350 * mult) / 10) * 10, weightKg: 0.48, isResidentialStandard: true }
      ]
    };
  }),
  // Kitchen Sinks & Drains
  {
    slug: "nirali-ss304-kitchen-sinks-drains",
    mode: "bathware",
    subCategory: "sinks_drains",
    brandName: "Nirali",
    systemType: "NA",
    name: "Nirali SS 304 Kitchen Sinks & Floor Drains",
    collectionSeries: "NG Matte Satin",
    standardCode: "AISI 304 Stainless",
    specsJson: {
      trap_type: "Floor Trap",
      mount_type: "Under-Counter",
      finish: "SS Satin",
      material: "SS 304 Food-Grade Steel",
      gauge: "18 / 20 Gauge",
      dimensions: '24" × 18" × 9"',
      warranty_years: 25,
      included_parts: ["SS Coupling Strainer", "Sound-Deadening Pad"],
      excluded_parts: ["Sink Cock Tap", "Flexible Drain Pipe"]
    },
    skus: [
      { skuCode: "NIRA-SNK-2418-20G", variantLabel: 'Single Bowl 24"×18"×9" • 20 Gauge', unitLabel: "Piece", mrp: 6850, weightKg: 5.4, isResidentialStandard: true },
      { skuCode: "NIRA-SNK-3718-18G", variantLabel: 'Double Bowl 37"×18"×9" • 18 Gauge', unitLabel: "Piece", mrp: 13200, weightKg: 9.8, isResidentialStandard: true },
      { skuCode: "NIRA-DRN-CT5", variantLabel: 'SS Cockroach Trap Jali • 5"×5"', unitLabel: "Piece", mrp: 540, weightKg: 0.25, isResidentialStandard: true },
      { skuCode: "NIRA-DRN-WC32", variantLabel: "Brass Waste Coupling (Full Thread)", unitLabel: "Piece", mrp: 480, weightKg: 0.22, isResidentialStandard: true },
      { skuCode: "NIRA-DRN-BTL", variantLabel: "CP Brass Bottle Trap (Basin)", unitLabel: "Piece", mrp: 1290, weightKg: 0.62, isResidentialStandard: true }
    ]
  },
  {
    slug: "carysil-quartz-kitchen-sinks-drains",
    mode: "bathware",
    subCategory: "sinks_drains",
    brandName: "Carysil",
    systemType: "NA",
    name: "Carysil Granite Quartz Kitchen Sinks",
    collectionSeries: "German Quartz Series",
    standardCode: "EN 13310",
    specsJson: {
      mount_type: "Table-Top",
      finish: "Quartz Black",
      material: "80% Natural Quartz Granite Composite",
      dimensions: '24" × 18" × 9"',
      warranty_years: 15,
      included_parts: ["Waste Coupling", "Overflow Kit"],
      excluded_parts: ["Pull-Out Kitchen Mixer"]
    },
    skus: [
      { skuCode: "CARY-SNK-2418-BLK", variantLabel: 'Single Bowl Quartz 24"×18" • Nero Black', unitLabel: "Piece", mrp: 12900, weightKg: 11.2, isResidentialStandard: true },
      { skuCode: "CARY-SNK-3018-GRY", variantLabel: 'Single Bowl w/ Drainboard 30"×18" • Grey', unitLabel: "Piece", mrp: 16800, weightKg: 14.5, isResidentialStandard: true },
      { skuCode: "CARY-DRN-BTL-BLK", variantLabel: "Matte Black Bottle Trap", unitLabel: "Piece", mrp: 1850, weightKg: 0.65, isResidentialStandard: true }
    ]
  }
];
