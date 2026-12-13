import { z } from "zod";

export const AGGREGATES_CATEGORY_SLUG = "stones-aggregates" as const;

export type AggregateSize =
  | "40mm"
  | "20mm"
  | "12mm"
  | "10mm"
  | "6mm"
  | "gsb"
  | "stone_dust";

export type AggregateCrushingType = "vsi_cubical" | "jaw_crushed" | "washed";

export type AggregatePricingUnit = "tonne" | "unit_100cft" | "vehicle_load";

export type AggregateVehicleLoadKey =
  | "tractor_3_5t"
  | "tipper_10t"
  | "lorry_18t"
  | "lorry_20t";

export type AggregateTransportChargeMode = "included" | "extra_per_km";

export type AggregateBuyerSizeChipId =
  | "all"
  | "20mm"
  | "12mm"
  | "40mm"
  | "6mm"
  | "gsb_dust";

export type AggregateBuyerVehicleChipId =
  | "all"
  | "tractor_3_5t"
  | "tipper_10t"
  | "lorry_18_20t";

export interface AggregateVehicleLoadPriceEntry {
  enabled: boolean;
  price_inr: number;
  capacity_tonnes: number;
  label: string;
}

export interface AggregateMetadata {
  _kind?: "aggregates";
  aggregate_size: AggregateSize;
  size_badge: string;
  crushing_type: AggregateCrushingType;
  is_383_compliant: boolean;
  quality_badges: string[];
  pricing_unit: AggregatePricingUnit;
  base_price_inr: number;
  vehicle_load_pricing: Partial<
    Record<AggregateVehicleLoadKey, AggregateVehicleLoadPriceEntry>
  >;
  transport_charge_mode: AggregateTransportChargeMode;
  transport_rate_per_km_inr: number;
  delivery_radius_km: number;
  moq_value: number;
  moq_unit: string;
  transit_pass_included: boolean;
  crusher_or_mdl_license?: string | null;
  gstin?: string | null;
  in_stock: boolean;
  updated_at?: string;
}

export const AGGREGATE_SIZES: ReadonlyArray<{
  id: AggregateSize;
  label: string;
  badge: string;
  shortLabel: string;
  useCase: string;
  plainUseCase: string;
}> = [
  {
    id: "20mm",
    label: "20 mm - Standard RCC",
    badge: "20 mm",
    shortLabel: "20 mm Metal",
    useCase: "RCC Slabs & Pillars",
    plainUseCase: "Slab & Pillars (Kankara)"
  },
  {
    id: "12mm",
    label: "12 mm - Baby Chips",
    badge: "12 mm",
    shortLabel: "12 mm Chips",
    useCase: "Baby Chips & Screed",
    plainUseCase: "Baby Chips"
  },
  {
    id: "40mm",
    label: "40 mm - Foundation/PCC",
    badge: "40 mm",
    shortLabel: "40 mm Metal",
    useCase: "Foundation & PCC",
    plainUseCase: "Foundation / Base"
  },
  {
    id: "10mm",
    label: "10 mm",
    badge: "10 mm",
    shortLabel: "10 mm Chips",
    useCase: "Precast & Fine Concrete",
    plainUseCase: "Fine Chips"
  },
  {
    id: "6mm",
    label: "6 mm - Chips",
    badge: "6 mm",
    shortLabel: "6 mm Chips",
    useCase: "Pavers & Flooring",
    plainUseCase: "Flooring & Pavers"
  },
  {
    id: "gsb",
    label: "GSB (Graded Sub-Base)",
    badge: "GSB",
    shortLabel: "GSB",
    useCase: "Roads & Sub-Base",
    plainUseCase: "Road Sub-Base"
  },
  {
    id: "stone_dust",
    label: "Stone Dust",
    badge: "Stone Dust",
    shortLabel: "Stone Dust",
    useCase: "Levelling & Paver Bedding",
    plainUseCase: "Levelling & Pavers"
  }
];

export const AGGREGATE_BUYER_SIZE_CHIPS: ReadonlyArray<{
  id: AggregateBuyerSizeChipId;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "20mm", label: "20 mm (RCC Slabs/Pillars)" },
  { id: "12mm", label: "12 mm (Baby Chips)" },
  { id: "40mm", label: "40 mm (Foundation/PCC)" },
  { id: "6mm", label: "6 mm (Pavers/Flooring)" },
  { id: "gsb_dust", label: "GSB & Stone Dust" }
];

export const AGGREGATE_BUYER_SIZE_TABS: ReadonlyArray<{
  id: AggregateBuyerSizeChipId;
  title: string;
  subtitle: string;
}> = [
  { id: "all", title: "All Sizes", subtitle: "All Metal & Dust" },
  { id: "20mm", title: "20 mm", subtitle: "Slab & Pillars" },
  { id: "12mm", title: "12 mm", subtitle: "Baby Chips" },
  { id: "40mm", title: "40 mm", subtitle: "Foundation" },
  { id: "6mm", title: "6 mm", subtitle: "Pavers & Floor" },
  { id: "gsb_dust", title: "GSB & Dust", subtitle: "Road & Levelling" }
];

export const AGGREGATE_CRUSHING_TYPES: ReadonlyArray<{
  id: AggregateCrushingType;
  label: string;
  badge: string;
}> = [
  {
    id: "vsi_cubical",
    label: "VSI Cubical - Granite/Basalt",
    badge: "VSI Cubical"
  },
  {
    id: "jaw_crushed",
    label: "Jaw Crushed",
    badge: "Jaw Crushed"
  },
  {
    id: "washed",
    label: "Washed / Dust-Free",
    badge: "Low Dust"
  }
];

export const AGGREGATE_PRICING_UNITS: ReadonlyArray<{
  id: AggregatePricingUnit;
  label: string;
  shortUnit: string;
}> = [
  { id: "tonne", label: "Per Tonne", shortUnit: "Tonne" },
  { id: "unit_100cft", label: "Per Unit (100 CFT)", shortUnit: "Unit (100 CFT)" },
  { id: "vehicle_load", label: "Per Vehicle Load", shortUnit: "Load" }
];

export const AGGREGATE_VEHICLE_LOADS: ReadonlyArray<{
  key: AggregateVehicleLoadKey;
  label: string;
  shortLabel: string;
  capacityTonnes: number;
}> = [
  {
    key: "tractor_3_5t",
    label: "Tractor (3.5T)",
    shortLabel: "Tractor 3.5T",
    capacityTonnes: 3.5
  },
  {
    key: "tipper_10t",
    label: "6-Tyre Tipper (10T)",
    shortLabel: "10T Tipper",
    capacityTonnes: 10
  },
  {
    key: "lorry_18t",
    label: "10-Tyre Lorry (18T)",
    shortLabel: "18T Lorry",
    capacityTonnes: 18
  },
  {
    key: "lorry_20t",
    label: "12-Tyre Lorry (20T)",
    shortLabel: "20T Lorry",
    capacityTonnes: 20
  }
];

export const AGGREGATE_BUYER_VEHICLE_CHIPS: ReadonlyArray<{
  id: AggregateBuyerVehicleChipId;
  label: string;
}> = [
  { id: "all", label: "All Loads" },
  { id: "tractor_3_5t", label: "Tractor (3.5T)" },
  { id: "tipper_10t", label: "Tipper (10T)" },
  { id: "lorry_18_20t", label: "Lorry (18–20T)" }
];

export function getAggregateSizeBadge(size: AggregateSize): string {
  return AGGREGATE_SIZES.find((item) => item.id === size)?.badge ?? size;
}

export function getAggregateSizeLabel(size: AggregateSize): string {
  return AGGREGATE_SIZES.find((item) => item.id === size)?.label ?? size;
}

export function getAggregateCrushingLabel(type: AggregateCrushingType): string {
  return AGGREGATE_CRUSHING_TYPES.find((item) => item.id === type)?.label ?? type;
}

export function getAggregatePricingUnitShort(unit: AggregatePricingUnit): string {
  return AGGREGATE_PRICING_UNITS.find((item) => item.id === unit)?.shortUnit ?? unit;
}

export function buildAggregateQualityBadges(
  crushingType: AggregateCrushingType,
  is383Compliant: boolean
): string[] {
  const badges: string[] = [];
  if (crushingType === "vsi_cubical") {
    badges.push("VSI Cubical");
    if (is383Compliant) badges.push("IS 383:2016");
    badges.push("Low Dust");
  } else if (crushingType === "washed") {
    badges.push("Washed / Dust-Free");
    if (is383Compliant) badges.push("IS 383:2016");
    badges.push("Low Dust");
  } else {
    badges.push("Jaw Crushed");
    if (is383Compliant) badges.push("IS 383:2016");
  }
  return badges;
}

export function matchesAggregateSizeChip(
  meta: AggregateMetadata | null | undefined,
  productText: string,
  chipId: AggregateBuyerSizeChipId | string
): boolean {
  if (!chipId || chipId === "all") return true;
  const size = meta?.aggregate_size;
  const text = productText.toLowerCase();

  if (chipId === "gsb_dust") {
    if (size === "gsb" || size === "stone_dust") return true;
    return (
      text.includes("gsb") ||
      text.includes("sub-base") ||
      text.includes("stone dust") ||
      text.includes("quarry dust")
    );
  }

  if (size) {
    return size === chipId;
  }

  if (chipId === "20mm") return text.includes("20 mm") || text.includes("20mm");
  if (chipId === "12mm") return text.includes("12 mm") || text.includes("12mm");
  if (chipId === "40mm") return text.includes("40 mm") || text.includes("40mm");
  if (chipId === "10mm") return text.includes("10 mm") || text.includes("10mm");
  if (chipId === "6mm") return text.includes("6 mm") || text.includes("6mm");
  if (chipId === "gsb") return text.includes("gsb") || text.includes("sub-base");
  if (chipId === "stone_dust") return text.includes("stone dust");

  return false;
}

export function matchesAggregateVehicleChip(
  meta: AggregateMetadata | null | undefined,
  chipId: AggregateBuyerVehicleChipId | string
): boolean {
  if (!chipId || chipId === "all") return true;
  const pricing = meta?.vehicle_load_pricing ?? {};

  if (chipId === "lorry_18_20t") {
    return Boolean(
      (pricing.lorry_18t?.enabled && pricing.lorry_18t.price_inr > 0) ||
        (pricing.lorry_20t?.enabled && pricing.lorry_20t.price_inr > 0)
    );
  }

  const entry = pricing[chipId as AggregateVehicleLoadKey];
  return Boolean(entry?.enabled && entry.price_inr > 0);
}

function roundToNearestHundred(value: number): number {
  if (value <= 0) return 0;
  return Math.max(100, Math.round(value / 100) * 100);
}

export function suggestVehicleLoadPricesFromBaseRate(
  basePriceInr: number,
  pricingUnit: AggregatePricingUnit
): Record<AggregateVehicleLoadKey, number> {
  const safeBase = Math.max(0, Number(basePriceInr) || 0);
  if (safeBase <= 0) {
    return {
      tractor_3_5t: 0,
      tipper_10t: 0,
      lorry_18t: 0,
      lorry_20t: 0
    };
  }

  if (pricingUnit === "vehicle_load") {
    return {
      tractor_3_5t: roundToNearestHundred(safeBase * 0.4),
      tipper_10t: roundToNearestHundred(safeBase),
      lorry_18t: roundToNearestHundred(safeBase * 1.75),
      lorry_20t: roundToNearestHundred(safeBase * 1.95)
    };
  }

  const perTonneInr =
    pricingUnit === "unit_100cft" ? safeBase / 4.2 : safeBase;

  return {
    tractor_3_5t: roundToNearestHundred(perTonneInr * 3.5),
    tipper_10t: roundToNearestHundred(perTonneInr * 10),
    lorry_18t: roundToNearestHundred(perTonneInr * 18),
    lorry_20t: roundToNearestHundred(perTonneInr * 20)
  };
}

export type AggregateWorkType = "slab" | "foundation" | "flooring" | "pavers";

export interface AggregateWorkLoadEstimate {
  recommendedSize: AggregateSize;
  sizeChip: AggregateBuyerSizeChipId;
  sizeLabel: string;
  estimatedTonnes: number;
  recommendedVehicleChip: AggregateBuyerVehicleChipId;
  recommendedVehicleLabel: string;
  estimatedLoads: number;
  summary: string;
}

const WORK_ESTIMATE_CONFIG: Record<
  AggregateWorkType,
  {
    recommendedSize: AggregateSize;
    sizeChip: AggregateBuyerSizeChipId;
    sizeLabel: string;
    tonnesPerSqFt: number;
  }
> = {
  slab: {
    recommendedSize: "20mm",
    sizeChip: "20mm",
    sizeLabel: "20 mm (Slab & Pillars)",
    tonnesPerSqFt: 0.025
  },
  foundation: {
    recommendedSize: "40mm",
    sizeChip: "40mm",
    sizeLabel: "40 mm (Foundation / Base)",
    tonnesPerSqFt: 0.03
  },
  flooring: {
    recommendedSize: "12mm",
    sizeChip: "12mm",
    sizeLabel: "12 mm (Baby Chips)",
    tonnesPerSqFt: 0.015
  },
  pavers: {
    recommendedSize: "6mm",
    sizeChip: "6mm",
    sizeLabel: "6 mm (Pavers & Flooring)",
    tonnesPerSqFt: 0.012
  }
};

export function estimateAggregateLoadForWork(
  workType: AggregateWorkType,
  areaSqFt: number
): AggregateWorkLoadEstimate {
  const cfg = WORK_ESTIMATE_CONFIG[workType];
  const safeArea = Math.max(50, Number(areaSqFt) || 200);
  const rawTonnes = safeArea * cfg.tonnesPerSqFt;
  const estimatedTonnes = Math.max(1.5, Math.round(rawTonnes * 2) / 2);

  let recommendedVehicleChip: AggregateBuyerVehicleChipId = "tractor_3_5t";
  let recommendedVehicleLabel = "Tractor (3.5T)";
  let estimatedLoads = 1;

  if (estimatedTonnes <= 4) {
    recommendedVehicleChip = "tractor_3_5t";
    recommendedVehicleLabel = "Tractor (3.5T)";
    estimatedLoads = 1;
  } else if (estimatedTonnes <= 12) {
    recommendedVehicleChip = "tipper_10t";
    recommendedVehicleLabel = "Tipper (10T)";
    estimatedLoads = 1;
  } else {
    recommendedVehicleChip = "lorry_18_20t";
    recommendedVehicleLabel = "Lorry (18–20T)";
    estimatedLoads = Math.max(1, Math.ceil(estimatedTonnes / 18));
  }

  return {
    recommendedSize: cfg.recommendedSize,
    sizeChip: cfg.sizeChip,
    sizeLabel: cfg.sizeLabel,
    estimatedTonnes,
    recommendedVehicleChip,
    recommendedVehicleLabel,
    estimatedLoads,
    summary: `Needs ~${estimatedTonnes} Tonnes (${estimatedLoads} × ${recommendedVehicleLabel}) of ${cfg.sizeLabel}`
  };
}

// ─── Zod Validation Schema ────────────────────────────────────────────────────

const aggregateVehicleLoadOptionSchema = z.object({
  enabled: z.boolean(),
  priceInr: z.coerce.number().min(0).max(500_000)
});

export const sellerAggregateProductSchema = z
  .object({
    aggregateSize: z.enum([
      "40mm",
      "20mm",
      "12mm",
      "10mm",
      "6mm",
      "gsb",
      "stone_dust"
    ]),
    crushingType: z.enum(["vsi_cubical", "jaw_crushed", "washed"]),
    is383Compliant: z.boolean().default(true),
    pricingUnit: z.enum(["tonne", "unit_100cft", "vehicle_load"]),
    basePriceInr: z.coerce.number().min(0).max(500_000),
    vehicleLoads: z
      .object({
        tractor_3_5t: aggregateVehicleLoadOptionSchema.optional(),
        tipper_10t: aggregateVehicleLoadOptionSchema.optional(),
        lorry_18t: aggregateVehicleLoadOptionSchema.optional(),
        lorry_20t: aggregateVehicleLoadOptionSchema.optional()
      })
      .optional(),
    transportChargeMode: z.enum(["included", "extra_per_km"]).default("included"),
    transportRatePerKmInr: z.coerce.number().min(0).max(5_000).default(0),
    deliveryRadiusKm: z.coerce.number().int().min(1).max(1000).default(30),
    moqValue: z.coerce.number().min(1).max(10_000).default(1),
    moqUnit: z.string().trim().min(1).max(30).default("Tonnes"),
    gstin: z.string().trim().max(20).optional(),
    crusherOrMdlLicense: z.string().trim().max(80).optional(),
    transitPassIncluded: z.boolean().default(true),
    inStock: z.boolean().default(true),
    title: z.string().trim().max(160).optional(),
    description: z.string().trim().max(1000).optional(),
    deliveryEta: z.string().trim().min(2).max(40).default("Same Day"),
    imageBase64: z.string().optional()
  })
  .superRefine((data, ctx) => {
    const hasBasePrice = data.basePriceInr > 0;
    const loads = data.vehicleLoads ?? {};
    const hasEnabledLoad = Object.values(loads).some(
      (entry) => Boolean(entry?.enabled && entry.priceInr > 0)
    );
    if (!hasBasePrice && !hasEnabledLoad) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["basePriceInr"],
        message: "Enter a Base Price (₹) or enable at least one Vehicle Load price."
      });
    }
  });

export type SellerAggregateProductInput = z.infer<
  typeof sellerAggregateProductSchema
>;
