import { z } from "zod";
import { PLUMBING_SIZE_TIERS, type PlumbingSizeTier } from "./plumbing.js";
import { computeEffectiveTradePrice } from "./tradePricing.js";

export const ELECTRICALS_CATEGORY_SLUG = "electrical-materials";

export const ELECTRICAL_MODES = ["rough_in", "finishing"] as const;
export type ElectricalMode = (typeof ELECTRICAL_MODES)[number];

export const ELECTRICAL_SUBCATEGORIES = [
  "conduits",
  "wires",
  "switchgear",
  "switches",
  "lighting",
  "fans_accessories"
] as const;
export type ElectricalSubCategory = (typeof ELECTRICAL_SUBCATEGORIES)[number];

export type ElectricalSubCategoryMeta = {
  id: ElectricalSubCategory;
  mode: ElectricalMode;
  label: string;
  shortLabel: string;
  description: string;
};

export const ELECTRICAL_SUBCATEGORY_META: readonly ElectricalSubCategoryMeta[] = [
  {
    id: "conduits",
    mode: "rough_in",
    label: "Conduits, Boxes & Slab Piping",
    shortLabel: "Conduits & Boxes",
    description: "IS 9537 PVC conduits (LMS/MMS/HMS), junction/fan boxes & GI modular boxes"
  },
  {
    id: "wires",
    mode: "rough_in",
    label: "Wires & Cables",
    shortLabel: "Wires & Cables",
    description: "IS 694 FR / FR-LSH / ZHFR copper house wires, submersible, CAT6 & solar cables"
  },
  {
    id: "switchgear",
    mode: "rough_in",
    label: "Switchgear & Protection",
    shortLabel: "MCB / DB / RCCB",
    description: "SPN/TPN DBs, MCBs (B/C-Curve), RCCBs (30mA/100mA), isolators & SPDs"
  },
  {
    id: "switches",
    mode: "finishing",
    label: "Modular Switches & Plates",
    shortLabel: "Switches & Plates",
    description: "Series-locked 1M/2M switches, sockets, regulators, USB & cover plates"
  },
  {
    id: "lighting",
    mode: "finishing",
    label: "LED Lighting & Fixtures",
    shortLabel: "LED Lights",
    description: "Concealed panels, downlights, battens, COBs, cove strips & IP65 floodlights"
  },
  {
    id: "fans_accessories",
    mode: "finishing",
    label: "Fans, Earthing & Consumables",
    shortLabel: "Fans & Earthing",
    description: "BLDC 5-Star & induction fans, exhaust fans, earthing kits, tapes & ties"
  }
];

export const WIRE_COLORS = ["Red", "Black", "Yellow", "Blue", "Green"] as const;
export const LED_CCT_OPTIONS = ["3000K Warm White", "4000K Natural White", "6500K Cool Daylight"] as const;
export const PLATE_COLORS = ["Glossy White", "Matte Black", "Champagne Gold", "Graphite Grey"] as const;

export const ELECTRICAL_BRAND_GROUPS = {
  conduits: ["Sudhakar Group", "Precision", "Finolex", "Astral"],
  wires: ["Polycab", "Havells", "Finolex", "KEI", "RR Kabel", "V-Guard", "Sudhakar Wires"],
  switchgear: ["Havells", "Legrand", "Schneider Electric", "Lauritz Knudsen (L&T)", "Anchor", "Polycab"],
  switches: ["Goldmedal", "Anchor by Panasonic", "Legrand", "Havells/Crabtree", "GM Modular", "GreatWhite"],
  lighting: ["Philips", "Havells", "Wipro", "Crompton", "Orient", "Bajaj"],
  fans: ["Atomberg", "Crompton", "Havells", "Orient", "Bajaj"]
} as const;

export type ElectricalSpecsJson = {
  color_variants?: string[];
  cct_options?: string[];
  ip_rating?: string | null;
  bee_stars?: number | null;
  cutout_mm?: string | null;
  warranty_years?: number | null;
  isi_certified?: boolean;
  material?: string | null;
  included_parts?: string[];
  excluded_parts?: string[];
  series_lock_note?: string | null;
};

export function computeEffectiveElectricalPrice(
  mrp: number,
  defaultDiscountPct?: number | null,
  customPrice?: number | null
): { effectivePrice: number; discountPct: number; savingsPerUnit: number; isCustomOverride: boolean } {
  return computeEffectiveTradePrice(mrp, defaultDiscountPct, customPrice, 85);
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const partnerElectricalRuleSchema = z.object({
  brandName: z.string().trim().min(2).max(80),
  subCategory: z.enum(ELECTRICAL_SUBCATEGORIES),
  seriesOrGrade: z.string().trim().min(1).max(80).default("Standard"),
  defaultDiscountPct: z.coerce.number().min(0).max(85),
  stockedOptions: z.array(z.string().trim().max(60)).max(20).optional(),
  activeSizeTier: z.enum(PLUMBING_SIZE_TIERS).default("residential"),
  isActive: z.boolean().default(true)
});

export const partnerElectricalRulesBatchSchema = z.object({
  rules: z.array(partnerElectricalRuleSchema).min(1).max(120)
});

export const partnerElectricalSkuOverrideSchema = z.object({
  customPrice: z.coerce.number().min(0).max(10_000_000).nullable().optional(),
  isInStock: z.boolean().default(true),
  leadTimeHours: z.coerce.number().int().min(0).max(720).default(0),
  deliveryAvailable: z.boolean().default(true),
  pickupAvailable: z.boolean().default(true)
});

export const partnerCustomElectricalFamilySchema = z.object({
  mode: z.enum(ELECTRICAL_MODES),
  subCategory: z.enum(ELECTRICAL_SUBCATEGORIES),
  brandName: z.string().trim().min(2).max(80),
  seriesName: z.string().trim().max(80).optional().nullable(),
  insulationOrGrade: z.string().trim().min(1).max(60).default("Standard"),
  standardCode: z.string().trim().max(60).optional().nullable(),
  name: z.string().trim().min(3).max(140),
  imageUrl: z.string().trim().max(2_000_000).optional().nullable(),
  specsJson: z
    .object({
      color_variants: z.array(z.string().max(40)).max(10).optional(),
      cct_options: z.array(z.string().max(40)).max(6).optional(),
      ip_rating: z.string().max(20).optional().nullable(),
      bee_stars: z.coerce.number().int().min(1).max(5).optional().nullable(),
      warranty_years: z.coerce.number().int().min(0).max(25).optional().nullable(),
      isi_certified: z.boolean().optional(),
      included_parts: z.array(z.string().max(80)).max(10).optional(),
      excluded_parts: z.array(z.string().max(80)).max(10).optional()
    })
    .optional(),
  skus: z
    .array(
      z.object({
        variantLabel: z.string().trim().min(1).max(100),
        sizeSqmm: z.coerce.number().min(0).max(100).optional().nullable(),
        conduitSizeMm: z.coerce.number().int().min(0).max(200).optional().nullable(),
        ampRating: z.coerce.number().int().min(0).max(1000).optional().nullable(),
        poles: z.string().trim().max(10).optional().nullable(),
        moduleCount: z.coerce.number().int().min(0).max(36).optional().nullable(),
        wattage: z.coerce.number().int().min(0).max(5000).optional().nullable(),
        sweepMm: z.coerce.number().int().min(0).max(2500).optional().nullable(),
        coilLengthM: z.coerce.number().int().min(0).max(1000).optional().nullable(),
        unitLabel: z.string().trim().min(1).max(40).default("Piece"),
        usageHint: z.string().trim().max(80).optional().nullable(),
        mrp: z.coerce.number().positive().max(10_000_000),
        customPrice: z.coerce.number().min(0).max(10_000_000).optional().nullable(),
        leadTimeHours: z.coerce.number().int().min(0).max(720).default(0),
        isResidentialStandard: z.boolean().default(true)
      })
    )
    .min(1)
    .max(30)
});

// ─── DTO Types ────────────────────────────────────────────────────────────────

export type ElectricalSkuDto = {
  id: string;
  familyId: string;
  skuCode: string;
  variantLabel: string;
  sizeSqmm: number | null;
  conduitSizeMm: number | null;
  ampRating: number | null;
  poles: string | null;
  moduleCount: number | null;
  wattage: number | null;
  sweepMm: number | null;
  coilLengthM: number | null;
  unitLabel: string;
  usageHint: string | null;
  mrp: number;
  isResidentialStandard: boolean;
  sortOrder: number;
};

export type ElectricalPartnerOfferSummary = {
  partnerId: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  storePhone: string | null;
  distanceKm: number | null;
  defaultDiscountPct: number;
  activeSizeTier: PlumbingSizeTier;
  stockedOptions: string[];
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

export type ElectricalFamilyCatalogCard = {
  id: string;
  slug: string;
  mode: ElectricalMode;
  subCategory: ElectricalSubCategory;
  brandName: string;
  seriesName: string | null;
  insulationOrGrade: string;
  standardCode: string | null;
  name: string;
  imageUrl: string | null;
  specsJson: ElectricalSpecsJson | null;
  isCustomPartnerItem: boolean;
  skuCount: number;
  minMrp: number;
  maxMrp: number;
  startingEffectivePrice: number;
  maxDiscountPct: number;
  localSellersCount: number;
  hasLocalOffer: boolean;
  bestOffer: ElectricalPartnerOfferSummary | null;
};

export type ElectricalPartnerSkuPrice = ElectricalSkuDto & {
  effectivePrice: number;
  discountPct: number;
  savingsPerUnit: number;
  isCustomOverride: boolean;
  isInStock: boolean;
  leadTimeHours: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
};

export type ElectricalFamilyDetailResponse = {
  family: {
    id: string;
    slug: string;
    mode: ElectricalMode;
    subCategory: ElectricalSubCategory;
    brandName: string;
    seriesName: string | null;
    insulationOrGrade: string;
    standardCode: string | null;
    name: string;
    imageUrl: string | null;
    specsJson: ElectricalSpecsJson | null;
    partnerId: string | null;
  };
  skus: ElectricalSkuDto[];
  partnerOffers: Array<
    ElectricalPartnerOfferSummary & {
      skus: ElectricalPartnerSkuPrice[];
    }
  >;
};

export type PartnerElectricalRuleDto = {
  id: string;
  partnerId: string;
  brandName: string;
  subCategory: ElectricalSubCategory;
  seriesOrGrade: string;
  defaultDiscountPct: number;
  stockedOptions: string[];
  activeSizeTier: PlumbingSizeTier;
  isActive: boolean;
  updatedAt: string;
};

export type PartnerElectricalSkuOverrideDto = {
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

export type PartnerElectricalSetupResponse = {
  matrixCombos: Array<{
    brandName: string;
    subCategory: ElectricalSubCategory;
    seriesOrGrade: string;
    mode: ElectricalMode;
    skuCount: number;
    sampleMrp: number;
    availableOptions: string[];
  }>;
  rules: PartnerElectricalRuleDto[];
  overrides: PartnerElectricalSkuOverrideDto[];
  masterFamilies: Array<{
    id: string;
    slug: string;
    mode: ElectricalMode;
    subCategory: ElectricalSubCategory;
    brandName: string;
    seriesName: string | null;
    insulationOrGrade: string;
    standardCode: string | null;
    name: string;
    partnerId: string | null;
    skus: ElectricalSkuDto[];
  }>;
};

// ─── Master Seed Catalog (India + AP/TS Brands, Zero Color/CCT Row Bloat) ────

export type ElectricalSeedSku = {
  skuCode: string;
  variantLabel: string;
  sizeSqmm?: number;
  conduitSizeMm?: number;
  ampRating?: number;
  poles?: string;
  moduleCount?: number;
  wattage?: number;
  sweepMm?: number;
  coilLengthM?: number;
  unitLabel: string;
  usageHint?: string;
  mrp: number;
  isResidentialStandard: boolean;
};

export type ElectricalSeedFamily = {
  slug: string;
  mode: ElectricalMode;
  subCategory: ElectricalSubCategory;
  brandName: string;
  seriesName?: string;
  insulationOrGrade: string;
  standardCode?: string;
  imageUrl?: string;
  name: string;
  specsJson: ElectricalSpecsJson;
  skus: ElectricalSeedSku[];
};

function eCode(s: string): string {
  return s.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase();
}
function eSlug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const WIRE_SIZES: Array<{ sqmm: number; mrp90: number; hint: string; res: boolean }> = [
  { sqmm: 0.75, mrp90: 1180, hint: "Control & Intercom", res: true },
  { sqmm: 1.0, mrp90: 1490, hint: "Ceiling Lights & Fans", res: true },
  { sqmm: 1.5, mrp90: 2150, hint: "Lights & 6A Points", res: true },
  { sqmm: 2.5, mrp90: 3420, hint: "Power Sockets & Inverter", res: true },
  { sqmm: 4.0, mrp90: 5150, hint: "AC & Geyser Lines", res: true },
  { sqmm: 6.0, mrp90: 7650, hint: "Main Sub-DB Feed", res: true },
  { sqmm: 10.0, mrp90: 12950, hint: "Meter to Main DB", res: false }
];

function buildConduitFamilies(): ElectricalSeedFamily[] {
  const brands: Array<{ name: string; mult: number }> = [
    { name: "Sudhakar Group", mult: 0.94 },
    { name: "Precision", mult: 1.02 },
    { name: "Finolex", mult: 1.04 },
    { name: "Astral", mult: 1.03 }
  ];
  return brands.flatMap((b) => {
    const code = eCode(b.name);
    const s = eSlug(b.name);
    return [
      {
        slug: `${s}-pvc-conduits-hms-mms`,
        mode: "rough_in" as const,
        subCategory: "conduits" as const,
        brandName: b.name,
        seriesName: "FRLS Rigid Conduit",
        insulationOrGrade: "HMS",
        standardCode: "IS 9537 Part 3",
        name: `${b.name} Rigid PVC Conduit Pipes (Slab & Wall)`,
        specsJson: {
          isi_certified: true,
          material: "Self-Extinguishing FRLS uPVC",
          warranty_years: 15,
          color_variants: ["Ivory", "Grey", "Black"],
          included_parts: ["3m Factory Conduit Length"],
          excluded_parts: ["Bends", "Couplers", "Fan Boxes"]
        },
        skus: [
          { skuCode: `${code}-CND-20-LMS`, variantLabel: "20mm • LMS (Light) • 3m", conduitSizeMm: 20, unitLabel: "3m Pipe", usageHint: "Surface / Light Work", mrp: Math.round(92 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-CND-20-MMS`, variantLabel: "20mm • MMS (Medium) • 3m", conduitSizeMm: 20, unitLabel: "3m Pipe", usageHint: "Wall Concealed Drops", mrp: Math.round(115 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-CND-25-MMS`, variantLabel: "25mm • MMS (Medium) • 3m", conduitSizeMm: 25, unitLabel: "3m Pipe", usageHint: "Main Wall Concealed", mrp: Math.round(145 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-CND-25-HMS`, variantLabel: "25mm • HMS (Heavy) • 3m", conduitSizeMm: 25, unitLabel: "3m Pipe", usageHint: "RCC Slab Casting", mrp: Math.round(195 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-CND-32-HMS`, variantLabel: "32mm • HMS (Heavy) • 3m", conduitSizeMm: 32, unitLabel: "3m Pipe", usageHint: "Main Feeder / DB Drop", mrp: Math.round(285 * b.mult), isResidentialStandard: false }
        ]
      },
      {
        slug: `${s}-junction-gi-modular-boxes`,
        mode: "rough_in" as const,
        subCategory: "conduits" as const,
        brandName: b.name,
        seriesName: "Boxes & Accessories",
        insulationOrGrade: "MMS",
        standardCode: "IS 3419",
        name: `${b.name} Junction Boxes, Fan Boxes & GI Modular Boxes`,
        specsJson: {
          isi_certified: true,
          material: "Heavy GI (18G/20G) & PVC",
          included_parts: ["Mounting Lugs & Earth Screw"],
          excluded_parts: ["Modular Plates & Switches"]
        },
        skus: [
          { skuCode: `${code}-BOX-JNC-25`, variantLabel: "25mm Deep Circular Junction Box (4-Way)", conduitSizeMm: 25, unitLabel: "Piece", usageHint: "Slab Ceiling Point", mrp: Math.round(45 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-BOX-FAN-18G`, variantLabel: "Octagonal Fan Box w/ Rod (18G Heavy)", unitLabel: "Piece", usageHint: "RCC Slab Ceiling Fan", mrp: Math.round(210 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-BOX-BND-25`, variantLabel: "25mm Long Bend & Coupler Pack (10 pcs)", conduitSizeMm: 25, unitLabel: "Box of 10", usageHint: "Conduit Turning", mrp: Math.round(180 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-BOX-GI-4M`, variantLabel: "Concealed GI Metal Box • 4M (18G)", moduleCount: 4, unitLabel: "Piece", usageHint: "Room Switch Board", mrp: Math.round(165 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-BOX-GI-8M`, variantLabel: "Concealed GI Metal Box • 8M (18G)", moduleCount: 8, unitLabel: "Piece", usageHint: "Main Room Board", mrp: Math.round(245 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-BOX-GI-12M`, variantLabel: "Concealed GI Metal Box • 12M (18G)", moduleCount: 12, unitLabel: "Piece", usageHint: "Living / Hall Board", mrp: Math.round(335 * b.mult), isResidentialStandard: true },
          { skuCode: `${code}-BOX-GI-18M`, variantLabel: "Concealed GI Metal Box • 18M (18G)", moduleCount: 18, unitLabel: "Piece", usageHint: "Large Hall / Office", mrp: Math.round(490 * b.mult), isResidentialStandard: false }
        ]
      }
    ];
  });
}

function buildWireFamilies(): ElectricalSeedFamily[] {
  const brands: Array<{ name: string; mult: number; grades: Array<"FR" | "FR-LSH" | "ZHFR"> }> = [
    { name: "Polycab", mult: 1.04, grades: ["FR", "FR-LSH"] },
    { name: "Havells", mult: 1.06, grades: ["FR-LSH", "ZHFR"] },
    { name: "Finolex", mult: 1.02, grades: ["FR", "FR-LSH"] },
    { name: "KEI", mult: 1.0, grades: ["FR-LSH"] },
    { name: "RR Kabel", mult: 1.05, grades: ["FR-LSH", "ZHFR"] },
    { name: "V-Guard", mult: 0.99, grades: ["FR-LSH"] },
    { name: "Sudhakar Wires", mult: 0.93, grades: ["FR"] }
  ];

  const out: ElectricalSeedFamily[] = [];
  for (const b of brands) {
    const code = eCode(b.name);
    const s = eSlug(b.name);
    for (const grade of b.grades) {
      const gMult = grade === "ZHFR" ? 1.15 : grade === "FR-LSH" ? 1.06 : 1.0;
      const gCode = grade.replace(/[^A-Z]/g, "");
      out.push({
        slug: `${s}-${grade.toLowerCase()}-house-wires`,
        mode: "rough_in",
        subCategory: "wires",
        brandName: b.name,
        seriesName: `${grade} Copper`,
        insulationOrGrade: grade,
        standardCode: "IS 694 / IS 8130",
        name: `${b.name} ${grade} Annealed Copper House Wires`,
        specsJson: {
          isi_certified: true,
          material: "99.97% Pure Electrolytic Copper (1100V)",
          warranty_years: 10,
          color_variants: [...WIRE_COLORS],
          included_parts: ["Factory-Sealed ISI Coil"]
        },
        skus: WIRE_SIZES.flatMap((sz) => [
          {
            skuCode: `${code}-${gCode}-${String(sz.sqmm).replace(".", "P")}-90M`,
            variantLabel: `${sz.sqmm} sq.mm • 90m Coil`,
            sizeSqmm: sz.sqmm,
            coilLengthM: 90,
            unitLabel: "90m Coil",
            usageHint: sz.hint,
            mrp: Math.round((sz.mrp90 * b.mult * gMult) / 10) * 10,
            isResidentialStandard: sz.res
          },
          ...(sz.sqmm === 1.5 || sz.sqmm === 2.5 || sz.sqmm === 4.0
            ? [
                {
                  skuCode: `${code}-${gCode}-${String(sz.sqmm).replace(".", "P")}-180M`,
                  variantLabel: `${sz.sqmm} sq.mm • 180m Project Coil`,
                  sizeSqmm: sz.sqmm,
                  coilLengthM: 180,
                  unitLabel: "180m Coil",
                  usageHint: sz.hint,
                  mrp: Math.round((sz.mrp90 * 1.96 * b.mult * gMult) / 10) * 10,
                  isResidentialStandard: sz.res
                }
              ]
            : [])
        ])
      });
    }
  }

  // Specialty cables (Submersible flat + CAT6 / Solar)
  out.push({
    slug: "polycab-specialty-submersible-cat6-cables",
    mode: "rough_in",
    subCategory: "wires",
    brandName: "Polycab",
    seriesName: "Utility & Data Cables",
    insulationOrGrade: "FR-LSH",
    standardCode: "IS 694 / TIA-568",
    name: "Polycab Submersible Flat, CAT6 & Solar DC Cables",
    specsJson: {
      isi_certified: true,
      color_variants: ["Blue", "Grey", "Black"],
      included_parts: ["Sealed Drum / Coil"]
    },
    skus: [
      { skuCode: "POLY-SUB-3C-2P5", variantLabel: "3-Core Submersible Flat • 2.5 sq.mm (100m)", sizeSqmm: 2.5, coilLengthM: 100, unitLabel: "100m Coil", usageHint: "Borewell Pump Motor", mrp: 9850, isResidentialStandard: true },
      { skuCode: "POLY-SUB-3C-4P0", variantLabel: "3-Core Submersible Flat • 4.0 sq.mm (100m)", sizeSqmm: 4.0, coilLengthM: 100, unitLabel: "100m Coil", usageHint: "Heavy Borewell Pump", mrp: 14900, isResidentialStandard: false },
      { skuCode: "POLY-CAT6-100M", variantLabel: "CAT6 UTP Gigabit LAN Cable • 100m", coilLengthM: 100, unitLabel: "100m Coil", usageHint: "Wi-Fi / CCTV / TV", mrp: 3650, isResidentialStandard: true },
      { skuCode: "POLY-COAX-RG6-90M", variantLabel: "RG6 Copper Coaxial TV Cable • 90m", coilLengthM: 90, unitLabel: "90m Coil", usageHint: "DTH / Cable TV", mrp: 2450, isResidentialStandard: true },
      { skuCode: "POLY-SOL-4SQ-50M", variantLabel: "Solar DC UV-Resistant Cable • 4.0 sq.mm (50m)", sizeSqmm: 4.0, coilLengthM: 50, unitLabel: "50m Coil", usageHint: "Rooftop Solar / Inverter", mrp: 4950, isResidentialStandard: true }
    ]
  });

  return out;
}

function buildSwitchgearFamilies(): ElectricalSeedFamily[] {
  const brands: Array<{ name: string; mult: number }> = [
    { name: "Havells", mult: 1.05 },
    { name: "Legrand", mult: 1.15 },
    { name: "Schneider Electric", mult: 1.12 },
    { name: "Lauritz Knudsen (L&T)", mult: 1.08 },
    { name: "Anchor", mult: 0.96 },
    { name: "Polycab", mult: 0.95 }
  ];
  return brands.map((b) => {
    const code = eCode(b.name);
    const s = eSlug(b.name);
    return {
      slug: `${s}-mcb-rccb-db-switchgear`,
      mode: "rough_in",
      subCategory: "switchgear",
      brandName: b.name,
      seriesName: "Distribution & Protection",
      insulationOrGrade: "C-Curve",
      standardCode: "IS/IEC 60898-1",
      name: `${b.name} MCBs, RCCBs, Isolators & Double-Door DBs`,
      specsJson: {
        isi_certified: true,
        warranty_years: 5,
        included_parts: ["DIN Rail Mounting Clip", "Busbar & Neutral Link (DBs)"],
        excluded_parts: ["Incoming Meter Mains Cable"]
      },
      skus: [
        { skuCode: `${code}-MCB-SP-10A-B`, variantLabel: "SP MCB • 10A • B-Curve", ampRating: 10, poles: "SP", unitLabel: "Piece", usageHint: "Lights & Fans Circuit", mrp: Math.round(285 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-MCB-SP-16A-C`, variantLabel: "SP MCB • 16A • C-Curve", ampRating: 16, poles: "SP", unitLabel: "Piece", usageHint: "Power Plugs / Room", mrp: Math.round(310 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-MCB-SP-25A-C`, variantLabel: "SP MCB • 25A • C-Curve", ampRating: 25, poles: "SP", unitLabel: "Piece", usageHint: "1.5T AC / Geyser", mrp: Math.round(345 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-MCB-DP-40A-C`, variantLabel: "DP MCB • 40A • C-Curve", ampRating: 40, poles: "DP", unitLabel: "Piece", usageHint: "Single-Phase Main", mrp: Math.round(890 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-MCB-TP-63A-C`, variantLabel: "TP MCB • 63A • C-Curve", ampRating: 63, poles: "TP", unitLabel: "Piece", usageHint: "3-Phase Mains", mrp: Math.round(1680 * b.mult), isResidentialStandard: false },
        { skuCode: `${code}-RCCB-DP-40A-30`, variantLabel: "DP RCCB • 40A • 30mA Shock Guard", ampRating: 40, poles: "DP", unitLabel: "Piece", usageHint: "Human Shock Protection", mrp: Math.round(2850 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-RCCB-FP-63A-100`, variantLabel: "FP RCCB • 63A • 100mA Fire Guard", ampRating: 63, poles: "FP", unitLabel: "Piece", usageHint: "3-Phase Earth Leakage", mrp: Math.round(4150 * b.mult), isResidentialStandard: false },
        { skuCode: `${code}-ISO-DP-63A`, variantLabel: "DP Isolator Switch • 63A", ampRating: 63, poles: "DP", unitLabel: "Piece", usageHint: "Main DB Incomer", mrp: Math.round(690 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-DB-SPN-8W-DD`, variantLabel: "SPN 8-Way Double-Door DB Box", poles: "SPN", moduleCount: 8, unitLabel: "Piece", usageHint: "2BHK / 3BHK House", mrp: Math.round(2350 * b.mult), isResidentialStandard: true },
        { skuCode: `${code}-DB-TPN-6W-DD`, variantLabel: "TPN 6-Way Double-Door DB Box", poles: "TPN", moduleCount: 6, unitLabel: "Piece", usageHint: "3-Phase Villa / Floor", mrp: Math.round(4450 * b.mult), isResidentialStandard: false }
      ]
    };
  });
}

function buildSwitchFamilies(): ElectricalSeedFamily[] {
  const seriesList: Array<{ brand: string; series: string; mult: number }> = [
    { brand: "Goldmedal", series: "Curve", mult: 1.0 },
    { brand: "Goldmedal", series: "GIFA", mult: 1.18 },
    { brand: "Anchor by Panasonic", series: "Roma Classic", mult: 1.04 },
    { brand: "Anchor by Panasonic", series: "Penta", mult: 0.9 },
    { brand: "Legrand", series: "Mylinc", mult: 1.15 },
    { brand: "Legrand", series: "Myrius", mult: 1.32 },
    { brand: "Havells/Crabtree", series: "Athena", mult: 1.2 },
    { brand: "GM Modular", series: "FourFive", mult: 1.05 },
    { brand: "GreatWhite", series: "Fiana", mult: 1.0 }
  ];

  return seriesList.map((s) => {
    const code = `${eCode(s.brand)}-${eCode(s.series)}`;
    return {
      slug: `${eSlug(s.brand)}-${eSlug(s.series)}-modular-switches`,
      mode: "finishing",
      subCategory: "switches",
      brandName: s.brand,
      seriesName: s.series,
      insulationOrGrade: s.series,
      standardCode: "IS 3854",
      name: `${s.brand} ${s.series} Modular Switches, Sockets & Plates`,
      specsJson: {
        isi_certified: true,
        warranty_years: 10,
        color_variants: [...PLATE_COLORS],
        series_lock_note: `Compatible ONLY with ${s.brand} ${s.series} frames & plates.`,
        included_parts: ["Inner Mounting Frame (with Cover Plates)"],
        excluded_parts: ["Concealed GI Metal Box"]
      },
      skus: [
        { skuCode: `${code}-SW-1M-6A`, variantLabel: "1M 6A / 10AX 1-Way Switch", moduleCount: 1, ampRating: 6, unitLabel: "Box of 10", usageHint: "Lights & Fans", mrp: Math.round(580 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-SK-2M-6A`, variantLabel: "2M 6A 3-Pin Safety Socket", moduleCount: 2, ampRating: 6, unitLabel: "Piece", usageHint: "TV / Chargers", mrp: Math.round(165 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-SK-2M-16A`, variantLabel: "2M 6A/16A Combined Power Socket", moduleCount: 2, ampRating: 16, unitLabel: "Piece", usageHint: "Fridge / Mixer / Iron", mrp: Math.round(285 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-PU-25A-AC`, variantLabel: "25A AC / Geyser Metal Clad Unit", moduleCount: 3, ampRating: 25, unitLabel: "Piece", usageHint: "Split AC / Geyser", mrp: Math.round(890 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-REG-2M-STEP`, variantLabel: "2M 5-Step Hum-Free Fan Regulator", moduleCount: 2, unitLabel: "Piece", usageHint: "Ceiling Fan Speed", mrp: Math.round(485 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-USB-1M-RJ45`, variantLabel: "1M Dual USB / RJ45 Data Module", moduleCount: 1, unitLabel: "Piece", usageHint: "Bedside / Study Desk", mrp: Math.round(520 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-PLT-4M`, variantLabel: "4M Cover Plate + Inner Frame", moduleCount: 4, unitLabel: "Piece", usageHint: "Small Switchboard", mrp: Math.round(190 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-PLT-8M`, variantLabel: "8M Cover Plate + Inner Frame", moduleCount: 8, unitLabel: "Piece", usageHint: "Bedroom Main Board", mrp: Math.round(310 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-PLT-12M`, variantLabel: "12M Cover Plate + Inner Frame", moduleCount: 12, unitLabel: "Piece", usageHint: "Hall / Kitchen Board", mrp: Math.round(435 * s.mult), isResidentialStandard: true },
        { skuCode: `${code}-PLT-18M`, variantLabel: "18M Cover Plate + Inner Frame", moduleCount: 18, unitLabel: "Piece", usageHint: "Commercial / Main Hall", mrp: Math.round(690 * s.mult), isResidentialStandard: false }
      ]
    };
  });
}

export const ELECTRICAL_MASTER_SEED_CATALOG: readonly ElectricalSeedFamily[] = [
  ...buildConduitFamilies(),
  ...buildWireFamilies(),
  ...buildSwitchgearFamilies(),
  ...buildSwitchFamilies(),
  // LED Lighting
  ...["Philips", "Havells", "Wipro", "Crompton", "Orient", "Bajaj"].map((brand) => {
    const code = eCode(brand);
    const mult = brand === "Philips" ? 1.12 : brand === "Havells" ? 1.08 : brand === "Wipro" ? 1.02 : 0.96;
    return {
      slug: `${eSlug(brand)}-led-lighting-panels-floodlights`,
      mode: "finishing" as const,
      subCategory: "lighting" as const,
      brandName: brand,
      seriesName: "Smart Pro LED",
      insulationOrGrade: "LED",
      standardCode: "IS 10322",
      name: `${brand} LED Panels, Battens, COBs & IP65 Outdoor Lights`,
      specsJson: {
        isi_certified: true,
        ip_rating: "IP20 Indoor / IP65 Outdoor",
        warranty_years: 2,
        cct_options: [...LED_CCT_OPTIONS],
        cutout_mm: "110mm (6W) – 205mm (22W)",
        included_parts: ["Surge-Protected Driver"]
      },
      skus: [
        { skuCode: `${code}-LED-DL-6W`, variantLabel: "6W Rimless Concealed Downlight (Cutout 110mm)", wattage: 6, unitLabel: "Piece", usageHint: "False Ceiling Spot", mrp: Math.round(390 * mult), isResidentialStandard: true },
        { skuCode: `${code}-LED-PNL-15W`, variantLabel: "15W Slim Surface/Concealed Panel (165mm)", wattage: 15, unitLabel: "Piece", usageHint: "Bedroom / Kitchen", mrp: Math.round(690 * mult), isResidentialStandard: true },
        { skuCode: `${code}-LED-PNL-22W`, variantLabel: "22W Bright Living Room Panel (205mm)", wattage: 22, unitLabel: "Piece", usageHint: "Hall / Dining", mrp: Math.round(1050 * mult), isResidentialStandard: true },
        { skuCode: `${code}-LED-BTN-20W`, variantLabel: "20W 4ft LED Tubelight Batten", wattage: 20, unitLabel: "Piece", usageHint: "General Room Light", mrp: Math.round(340 * mult), isResidentialStandard: true },
        { skuCode: `${code}-LED-STRP-5M`, variantLabel: "5m Cove LED Strip Light + Driver", wattage: 24, unitLabel: "Set", usageHint: "False Ceiling Cove", mrp: Math.round(980 * mult), isResidentialStandard: true },
        { skuCode: `${code}-LED-FLD-50W`, variantLabel: "50W IP65 Outdoor Floodlight", wattage: 50, unitLabel: "Piece", usageHint: "Gate / Terrace / Parking", mrp: Math.round(1950 * mult), isResidentialStandard: true }
      ]
    };
  }),
  // Ceiling Fans, BLDC & Accessories
  ...["Atomberg", "Crompton", "Havells", "Orient", "Bajaj"].map((brand) => {
    const isBldc = brand === "Atomberg";
    const code = eCode(brand);
    const mult = brand === "Atomberg" ? 1.0 : brand === "Havells" ? 1.08 : 0.96;
    return {
      slug: `${eSlug(brand)}-${isBldc ? "bldc" : "induction"}-ceiling-fans-earthing`,
      mode: "finishing" as const,
      subCategory: "fans_accessories" as const,
      brandName: brand,
      seriesName: isBldc ? "Renesa / Efficio BLDC" : "High-Airflow Series",
      insulationOrGrade: isBldc ? "BLDC" : "Induction",
      standardCode: "IS 374",
      name: `${brand} ${isBldc ? "BLDC 5-Star Remote" : "High-Speed Ceiling & Exhaust"} Fans`,
      specsJson: {
        isi_certified: true,
        bee_stars: isBldc ? 5 : 3,
        warranty_years: isBldc ? 3 : 2,
        color_variants: ["Matte White", "Espresso Brown", "Graphite Black"],
        included_parts: isBldc
          ? ["Motor, 3 Blades, Downrod, Smart Remote"]
          : ["Motor, 3 Blades, Downrod, Canopy"]
      },
      skus: [
        {
          skuCode: `${code}-FAN-900`,
          variantLabel: isBldc ? "900mm BLDC Fan (28W • Remote)" : "900mm High-Speed Fan (50W)",
          sweepMm: 900,
          wattage: isBldc ? 28 : 50,
          unitLabel: "Piece",
          usageHint: "Kitchen / Balcony",
          mrp: Math.round((isBldc ? 4450 : 2650) * mult),
          isResidentialStandard: true
        },
        {
          skuCode: `${code}-FAN-1200`,
          variantLabel: isBldc ? "1200mm BLDC 5-Star Fan (28W • Remote)" : "1200mm Ceiling Fan (50W)",
          sweepMm: 1200,
          wattage: isBldc ? 28 : 50,
          unitLabel: "Piece",
          usageHint: "Bedroom / Living Room",
          mrp: Math.round((isBldc ? 4950 : 2950) * mult),
          isResidentialStandard: true
        },
        {
          skuCode: `${code}-FAN-1400`,
          variantLabel: isBldc ? "1400mm BLDC Sweep Fan (35W • Remote)" : "1400mm Large Hall Fan (55W)",
          sweepMm: 1400,
          wattage: isBldc ? 35 : 55,
          unitLabel: "Piece",
          usageHint: "Large Hall",
          mrp: Math.round((isBldc ? 5650 : 3450) * mult),
          isResidentialStandard: false
        },
        {
          skuCode: `${code}-EXH-150`,
          variantLabel: "150mm (6\") Ventilation Exhaust Fan",
          sweepMm: 150,
          wattage: 22,
          unitLabel: "Piece",
          usageHint: "Bathroom / Kitchen",
          mrp: Math.round(1350 * mult),
          isResidentialStandard: true
        }
      ]
    };
  }),
  // Earthing & Electrical Consumables
  {
    slug: "electrical-earthing-tapes-consumables",
    mode: "finishing",
    subCategory: "fans_accessories",
    brandName: "Havells",
    seriesName: "Site Consumables",
    insulationOrGrade: "Standard",
    standardCode: "IS 3043 / IS 7809",
    name: "Copper Earthing Kits, PVC Insulation Tape & Cable Ties",
    specsJson: {
      isi_certified: true,
      color_variants: [...WIRE_COLORS],
      included_parts: ["Complete Kit / Pack"]
    },
    skus: [
      { skuCode: "EAR-KIT-CU-2M", variantLabel: "Copper Bonded Earthing Rod Kit (2m + Clamp)", unitLabel: "Kit", usageHint: "Home Safety Grounding", mrp: 2850, isResidentialStandard: true },
      { skuCode: "CON-TAPE-10PK", variantLabel: "FRLS PVC Insulation Tape (Pack of 10)", unitLabel: "Pack of 10", usageHint: "Wire Jointing", mrp: 210, isResidentialStandard: true },
      { skuCode: "CON-SAD-25MM", variantLabel: "25mm GI Conduit Saddle Clips (Pack of 100)", conduitSizeMm: 25, unitLabel: "Box of 100", usageHint: "Pipe Mounting", mrp: 320, isResidentialStandard: true },
      { skuCode: "CON-TIE-300MM", variantLabel: "Nylon UV Cable Ties 300mm (Pack of 100)", unitLabel: "Pack of 100", usageHint: "Panel & DB Dressing", mrp: 240, isResidentialStandard: true }
    ]
  }
];
