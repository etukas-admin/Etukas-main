import { z } from "zod";

export const BRICKS_CATEGORY_SLUG = "bricks-blocks";
export const BRICKS_BREAKAGE_NOTE =
  "2%–5% standard unloading breakage allowance applies for kiln-fired clay and fly ash bricks.";
export const CUBIC_METERS_PER_BRASS = 2.83168;

export type BricksSubCategory =
  | "red-clay-bricks"
  | "fly-ash-bricks"
  | "aac-blocks"
  | "cement-bricks"
  | "concrete-blocks";

export type BricksPricingUnit = "piece" | "cbm";
export type BricksOrderUom = "pieces" | "cbm";
export type UnloadingChargeMode = "included" | "extra";
export type WallThicknessOption =
  | "4.5in"
  | "9in"
  | "100mm"
  | "150mm"
  | "200mm"
  | "225mm";

export interface BricksSubCategoryInfo {
  slug: BricksSubCategory;
  name: string;
  shortName: string;
  isCode: string;
  description: string;
  showBreakageNote: boolean;
  supportsCbmToggle: boolean;
  defaultPricingUnit: BricksPricingUnit;
  defaultMoq: number;
  defaultMoqUnit: "Bricks" | "CBM" | "Blocks";
}

export const BRICKS_SUBCATEGORIES: readonly BricksSubCategoryInfo[] = [
  {
    slug: "red-clay-bricks",
    name: "Clay Bricks",
    shortName: "Clay Bricks",
    isCode: "IS 1077",
    description:
      "Kiln-fired red clay bricks — chamber, wire-cut, and table-moulded bricks from verified partner kilns.",
    showBreakageNote: true,
    supportsCbmToggle: false,
    defaultPricingUnit: "piece",
    defaultMoq: 500,
    defaultMoqUnit: "Bricks"
  },
  {
    slug: "fly-ash-bricks",
    name: "Fly Ash Bricks",
    shortName: "Fly Ash Bricks",
    isCode: "IS 12894",
    description:
      "Hydraulic pressed high-strength fly ash bricks with uniform edges and low mortar waste.",
    showBreakageNote: true,
    supportsCbmToggle: false,
    defaultPricingUnit: "piece",
    defaultMoq: 500,
    defaultMoqUnit: "Bricks"
  },
  {
    slug: "aac-blocks",
    name: "AAC Blocks",
    shortName: "AAC Blocks",
    isCode: "IS 2185 (Part 3)",
    description:
      "Autoclaved Aerated Concrete lightweight, thermal-insulated blocks (600 × 200 mm) for fast masonry.",
    showBreakageNote: false,
    supportsCbmToggle: true,
    defaultPricingUnit: "cbm",
    defaultMoq: 5,
    defaultMoqUnit: "CBM"
  },
  {
    slug: "cement-bricks",
    name: "Cement Bricks",
    shortName: "Cement Bricks",
    isCode: "IS 2185",
    description:
      "High-density vibro-pressed solid cement bricks for plinth walls, structural masonry, and damp-prone areas.",
    showBreakageNote: true,
    supportsCbmToggle: false,
    defaultPricingUnit: "piece",
    defaultMoq: 500,
    defaultMoqUnit: "Bricks"
  },
  {
    slug: "concrete-blocks",
    name: "Concrete Blocks",
    shortName: "Concrete Blocks",
    isCode: "IS 2185 (Part 1)",
    description:
      "Standard solid & hollow concrete blocks (16\" × 8\" × 4\"/6\"/8\") for load-bearing and compound walls.",
    showBreakageNote: false,
    supportsCbmToggle: true,
    defaultPricingUnit: "piece",
    defaultMoq: 200,
    defaultMoqUnit: "Blocks"
  }
] as const;

export function getBricksSubCategoryInfo(
  subCategory: BricksSubCategory
): BricksSubCategoryInfo {
  return (
    BRICKS_SUBCATEGORIES.find((s) => s.slug === subCategory) ??
    BRICKS_SUBCATEGORIES[0]
  );
}

export interface BricksBulkSlab {
  min_qty: number;
  unit: "pieces" | "cbm";
  discount_percent: number;
  label: string;
}

export interface BricksUnloadingConfig {
  mode: UnloadingChargeMode;
  charge_per_1000_bricks_inr: number;
  charge_per_cbm_inr?: number;
  note?: string;
}

export interface BricksVariant {
  id: string;
  label: string;
  short_label: string;
  dimensions_label: string;
  thickness_mm?: number;
  blocks_per_cbm: number;
  weight_per_piece_kg: number;
  price_per_piece_inr: number;
  price_per_cbm_inr: number;
  common_use: string;
  stock_quantity: number;
  min_order_quantity: number;
  is_active?: boolean;
}

export const BRICKS_DYNAMIC_RADIUS_TIERS_KM = [
  25, 40, 60, 100, 250, 500, 1000, 5000
] as const;
export const LONG_RANGE_MANUFACTURER_MIN_RADIUS_KM = 500;

export interface BricksMetadata {
  sub_category: BricksSubCategory;
  item_slug: string;
  origin_or_brand: string;
  area_name?: string;
  kiln_mark?: string;
  is_code: string;
  compressive_strength_mpa: string;
  pricing_unit: BricksPricingUnit;
  gst_percent: number;
  gst_included: boolean;
  moq: number;
  moq_unit: "Bricks" | "CBM" | "Blocks";
  unloading: BricksUnloadingConfig;
  delivery_charge_per_brick_per_km_inr?: number;
  bulk_slabs: BricksBulkSlab[];
  breakage_allowance_note?: string;
  variants: BricksVariant[];
  updated_at?: string;
}

export interface BricksCatalogItem {
  id: string;
  sub_category: BricksSubCategory;
  category_slug: BricksSubCategory;
  slug: string;
  product_slug?: string;
  name: string;
  origin_or_brand: string;
  origin_region: string;
  area_name?: string;
  tagline: string;
  is_code: string;
  compressive_strength_mpa: string;
  water_absorption: string;
  dry_density_kg_m3: string;
  quick_spec_pill: string;
  badge_text: string;
  monogram: string;
  accent_from: string;
  accent_to: string;
  starting_price_per_piece_inr: number;
  starting_price_per_cbm_inr: number;
  moq: number;
  moq_unit: "Bricks" | "CBM" | "Blocks";
  moq_label: string;
  gst_percent: number;
  show_breakage_note: boolean;
  supports_cbm_toggle: boolean;
  unloading: BricksUnloadingConfig;
  delivery_charge_per_brick_per_km_inr?: number;
  delivery_radius_km?: number;
  bulk_slabs: BricksBulkSlab[];
  variants: BricksVariant[];
  image_url?: string;
  store_product_id?: string;
  store_id?: string;
  store_name?: string;
  store_city?: string;
  distance_km?: number | null;
  delivery_eta?: string;
  has_live_seller_listing?: boolean;
  updated_at?: string;
}

export interface BricksVehicleRecommendation {
  id: "tata-ace" | "tractor-trolley" | "6-wheeler" | "10-wheeler";
  label: string;
  capacityLabel: string;
  tip: string;
}

export interface BricksCrossSellItem {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  unit: string;
  unitPriceInr: number;
  recommendedQty: number;
  categoryLink: string;
  reason: string;
}

export interface BricksVariantTemplate {
  key: string;
  label: string;
  short_label: string;
  dimensions_label: string;
  thickness_mm?: number;
  blocks_per_cbm: number;
  weight_per_piece_kg: number;
  common_use: string;
  price_multiplier: number;
  default_stock: number;
}

export const BRICK_SIZE_TEMPLATES: readonly BricksVariantTemplate[] = [
  {
    key: "ts-ap-standard",
    label: '9" × 4" × 3" (Standard TS/AP Size)',
    short_label: '9" × 4" × 3"',
    dimensions_label: "228 × 101 × 76 mm",
    thickness_mm: 101,
    blocks_per_cbm: 450,
    weight_per_piece_kg: 3.1,
    common_use: "Main Walls & General Masonry",
    price_multiplier: 1.0,
    default_stock: 25000
  },
  {
    key: "ts-ap-3-5",
    label: '9" × 4" × 3.5"',
    short_label: '9" × 4" × 3.5"',
    dimensions_label: "228 × 101 × 89 mm",
    thickness_mm: 101,
    blocks_per_cbm: 385,
    weight_per_piece_kg: 3.5,
    common_use: "Heavy Load-Bearing & Fast Masonry",
    price_multiplier: 1.14,
    default_stock: 15000
  },
  {
    key: "bis-modular",
    label: "190 × 90 × 90 mm (BIS Modular)",
    short_label: "190×90×90 mm",
    dimensions_label: "190 × 90 × 90 mm",
    thickness_mm: 90,
    blocks_per_cbm: 500,
    weight_per_piece_kg: 2.9,
    common_use: "IS Standard Modular Construction",
    price_multiplier: 0.94,
    default_stock: 18000
  }
] as const;

export const AAC_SIZE_TEMPLATES: readonly BricksVariantTemplate[] = [
  {
    key: "aac-100",
    label: '4" (100 mm)',
    short_label: '4" (100mm)',
    dimensions_label: "600 × 200 × 100 mm",
    thickness_mm: 100,
    blocks_per_cbm: 83.3,
    weight_per_piece_kg: 7.8,
    common_use: "Internal Partition Walls",
    price_multiplier: 1.0,
    default_stock: 4000
  },
  {
    key: "aac-150",
    label: '6" (150 mm)',
    short_label: '6" (150mm)',
    dimensions_label: "600 × 200 × 150 mm",
    thickness_mm: 150,
    blocks_per_cbm: 55.5,
    weight_per_piece_kg: 11.7,
    common_use: "Semi-External / Partition",
    price_multiplier: 1.0,
    default_stock: 3500
  },
  {
    key: "aac-200",
    label: '8" (200 mm)',
    short_label: '8" (200mm)',
    dimensions_label: "600 × 200 × 200 mm",
    thickness_mm: 200,
    blocks_per_cbm: 41.6,
    weight_per_piece_kg: 15.6,
    common_use: "Exterior Main Wall",
    price_multiplier: 1.0,
    default_stock: 3000
  },
  {
    key: "aac-225",
    label: '9" (225/230 mm)',
    short_label: '9" (225mm)',
    dimensions_label: "600 × 200 × 225 mm",
    thickness_mm: 225,
    blocks_per_cbm: 37.0,
    weight_per_piece_kg: 17.6,
    common_use: "Heavy Exterior Wall",
    price_multiplier: 1.0,
    default_stock: 2000
  }
] as const;

export const CONCRETE_BLOCK_SIZE_TEMPLATES: readonly BricksVariantTemplate[] = [
  {
    key: "cb-100",
    label: '4" (100 mm)',
    short_label: '4" (100mm)',
    dimensions_label: '16" × 8" × 4" (400 × 200 × 100 mm)',
    thickness_mm: 100,
    blocks_per_cbm: 125.0,
    weight_per_piece_kg: 12.5,
    common_use: "Internal Partition Walls",
    price_multiplier: 0.78,
    default_stock: 3000
  },
  {
    key: "cb-150",
    label: '6" (150 mm)',
    short_label: '6" (150mm)',
    dimensions_label: '16" × 8" × 6" (400 × 200 × 150 mm)',
    thickness_mm: 150,
    blocks_per_cbm: 83.3,
    weight_per_piece_kg: 18.5,
    common_use: "Semi-External / Compound Wall",
    price_multiplier: 1.0,
    default_stock: 3500
  },
  {
    key: "cb-200",
    label: '8" (200 mm)',
    short_label: '8" (200mm)',
    dimensions_label: '16" × 8" × 8" (400 × 200 × 200 mm)',
    thickness_mm: 200,
    blocks_per_cbm: 62.5,
    weight_per_piece_kg: 24.5,
    common_use: "Exterior Main Wall",
    price_multiplier: 1.24,
    default_stock: 2500
  },
  {
    key: "cb-225",
    label: '9" (225/230 mm)',
    short_label: '9" (225mm)',
    dimensions_label: '16" × 8" × 9" (400 × 200 × 225 mm)',
    thickness_mm: 225,
    blocks_per_cbm: 55.5,
    weight_per_piece_kg: 27.5,
    common_use: "Heavy Exterior Wall",
    price_multiplier: 1.38,
    default_stock: 1500
  }
] as const;

export function getTemplatesForSubCategory(
  subCategory: BricksSubCategory
): readonly BricksVariantTemplate[] {
  if (subCategory === "aac-blocks") return AAC_SIZE_TEMPLATES;
  if (subCategory === "concrete-blocks") return CONCRETE_BLOCK_SIZE_TEMPLATES;
  return BRICK_SIZE_TEMPLATES;
}

export function buildDefaultVariantsForSubCategory(params: {
  subCategory: BricksSubCategory;
  slug: string;
  basePiecePriceInr?: number;
  baseCbmPriceInr?: number;
  isHollowConcrete?: boolean;
  moqPerVariant?: number;
}): BricksVariant[] {
  const templates = getTemplatesForSubCategory(params.subCategory);
  const weightFactor =
    params.subCategory === "fly-ash-bricks"
      ? 0.94
      : params.subCategory === "concrete-blocks" && params.isHollowConcrete
      ? 0.74
      : 1;

  return templates.map((tpl) => {
    const weightKg = Number((tpl.weight_per_piece_kg * weightFactor).toFixed(1));
    let pricePerPieceInr = 0;
    let pricePerCbmInr = 0;

    if (params.subCategory === "aac-blocks") {
      pricePerCbmInr = Math.max(
        100,
        Math.round((params.baseCbmPriceInr ?? 4500) * tpl.price_multiplier)
      );
      pricePerPieceInr = Math.max(
        1,
        Math.round(pricePerCbmInr / tpl.blocks_per_cbm)
      );
    } else {
      pricePerPieceInr = Math.max(
        1,
        Math.round((params.basePiecePriceInr ?? 9) * tpl.price_multiplier * 10) / 10
      );
      pricePerCbmInr = Math.round(pricePerPieceInr * tpl.blocks_per_cbm);
    }

    return {
      id: `${params.slug}-${tpl.key}`,
      label: tpl.label,
      short_label: tpl.short_label,
      dimensions_label: tpl.dimensions_label,
      thickness_mm: tpl.thickness_mm,
      blocks_per_cbm: tpl.blocks_per_cbm,
      weight_per_piece_kg: weightKg,
      price_per_piece_inr: pricePerPieceInr,
      price_per_cbm_inr: pricePerCbmInr,
      common_use: tpl.common_use,
      stock_quantity: tpl.default_stock,
      min_order_quantity: params.moqPerVariant ?? 1,
      is_active: true
    };
  });
}

export function defaultBulkSlabsForSubCategory(
  subCategory: BricksSubCategory
): BricksBulkSlab[] {
  if (subCategory === "aac-blocks") {
    return [
      { min_qty: 10, unit: "cbm", discount_percent: 2.5, label: "10+ CBM Load" },
      { min_qty: 20, unit: "cbm", discount_percent: 5, label: "20+ CBM Full Lorry" }
    ];
  }
  if (subCategory === "concrete-blocks") {
    return [
      { min_qty: 500, unit: "pieces", discount_percent: 3, label: "500+ Blocks" },
      { min_qty: 1500, unit: "pieces", discount_percent: 5, label: "1,500+ Blocks" }
    ];
  }
  return [
    { min_qty: 1000, unit: "pieces", discount_percent: 2.5, label: "1,000+ Bricks" },
    { min_qty: 3000, unit: "pieces", discount_percent: 5, label: "3,000+ Bricks Load" }
  ];
}

// Partner-only live catalog (no fixed regional master items)
export const BRICKS_MASTER_CATALOG: readonly BricksCatalogItem[] = [];

export function findMasterBricksItem(
  _categorySlug: string,
  _itemSlug: string
): BricksCatalogItem | undefined {
  return undefined;
}

// ─── Unit Conversions & Calculators ───────────────────────────────────────────

export function cbmToBrass(cbm: number): number {
  if (!Number.isFinite(cbm) || cbm <= 0) return 0;
  return Number((cbm / CUBIC_METERS_PER_BRASS).toFixed(2));
}

export function piecesToCbm(pieces: number, blocksPerCbm: number): number {
  if (!Number.isFinite(pieces) || pieces <= 0 || blocksPerCbm <= 0) return 0;
  return Number((pieces / blocksPerCbm).toFixed(2));
}

export function cbmToPieces(cbm: number, blocksPerCbm: number): number {
  if (!Number.isFinite(cbm) || cbm <= 0 || blocksPerCbm <= 0) return 0;
  return Math.ceil(cbm * blocksPerCbm);
}

export function recommendBricksVehicle(params: {
  subCategory: BricksSubCategory;
  totalPieces: number;
  totalCbm: number;
}): BricksVehicleRecommendation | null {
  const pieces = Math.max(0, params.totalPieces);
  const cbm = Math.max(0, params.totalCbm);
  if (pieces <= 0 && cbm <= 0) return null;

  const isBlockCategory =
    params.subCategory === "aac-blocks" ||
    params.subCategory === "concrete-blocks";

  if (isBlockCategory) {
    if (cbm <= 2.5) {
      return {
        id: "tata-ace",
        label: "Tata Ace / Auto",
        capacityLabel: "Up to 700 bricks / 2.5 CBM",
        tip: "Ideal for repair work, bathrooms & small partitions in narrow lanes."
      };
    }
    if (cbm <= 6) {
      return {
        id: "tractor-trolley",
        label: "Tractor Trolley",
        capacityLabel: "701 – 2,000 bricks / 6 CBM",
        tip: "Best for residential room walls & rough approach roads."
      };
    }
    if (cbm <= 15) {
      return {
        id: "6-wheeler",
        label: "6-Wheeler Lorry",
        capacityLabel: "2,001 – 4,000 bricks / 15 CBM",
        tip: "Standard G+1 / G+2 floor masonry consignment."
      };
    }
    return {
      id: "10-wheeler",
      label: "10-Wheeler Heavy Truck",
      capacityLabel: "4,000+ bricks / 25+ CBM",
      tip: "Full plant/kiln load for apartments & large villas (needs 20ft+ road width)."
    };
  }

  // Bricks (Red Clay & Fly Ash) primarily fit by piece count (with CBM safeguard)
  if (pieces <= 700 && cbm <= 2.5) {
    return {
      id: "tata-ace",
      label: "Tata Ace / Auto",
      capacityLabel: "Up to 700 bricks / 2.5 CBM",
      tip: "Quick small-lot delivery into narrow residential lanes."
    };
  }
  if (pieces <= 2000 && cbm <= 6) {
    return {
      id: "tractor-trolley",
      label: "Tractor Trolley",
      capacityLabel: "701 – 2,000 bricks / 6 CBM",
      tip: "Hydraulic tipping trolley suitable for independent house sites."
    };
  }
  if (pieces <= 4000 && cbm <= 15) {
    return {
      id: "6-wheeler",
      label: "6-Wheeler Lorry",
      capacityLabel: "2,001 – 4,000 bricks / 15 CBM",
      tip: "Standard 1-load kiln/plant truck for full floor construction."
    };
  }
  return {
    id: "10-wheeler",
    label: "10-Wheeler Heavy Truck",
    capacityLabel: "4,000+ bricks / 25+ CBM",
    tip: "Direct kiln/factory bulk haulage with lowest per-brick freight."
  };
}

export function getApplicableBulkSlab(params: {
  totalPieces: number;
  totalCbm: number;
  slabs: readonly BricksBulkSlab[];
}): BricksBulkSlab | null {
  let best: BricksBulkSlab | null = null;
  for (const slab of params.slabs) {
    const qty = slab.unit === "cbm" ? params.totalCbm : params.totalPieces;
    if (qty >= slab.min_qty) {
      if (!best || slab.discount_percent > best.discount_percent) {
        best = slab;
      }
    }
  }
  return best;
}

export function calculateUnloadingChargeInr(params: {
  totalPieces: number;
  totalCbm: number;
  subCategory: BricksSubCategory;
  unloading: BricksUnloadingConfig;
}): number {
  if (params.unloading.mode === "included") return 0;
  if (params.totalPieces <= 0 && params.totalCbm <= 0) return 0;

  if (
    params.subCategory === "aac-blocks" &&
    params.unloading.charge_per_cbm_inr &&
    params.unloading.charge_per_cbm_inr > 0
  ) {
    return Math.round(params.totalCbm * params.unloading.charge_per_cbm_inr);
  }

  return Math.round(
    (params.totalPieces / 1000) * Math.max(0, params.unloading.charge_per_1000_bricks_inr)
  );
}

export function calculateBricksDeliveryChargeInr(params: {
  totalPieces: number;
  distanceKm?: number | null;
  ratePerBrickPerKmInr?: number | null;
}): number {
  const pieces = Math.max(0, Number(params.totalPieces) || 0);
  const dist = Number(params.distanceKm ?? 0);
  const rate = Number(params.ratePerBrickPerKmInr ?? 0);
  if (pieces <= 0 || !Number.isFinite(dist) || dist <= 0 || !Number.isFinite(rate) || rate <= 0) {
    return 0;
  }
  return Math.round(pieces * dist * rate);
}

export interface WallCalculatorInput {
  subCategory: BricksSubCategory;
  wallLengthFt: number;
  wallHeightFt: number;
  thickness: WallThicknessOption;
  doorCount?: number;
  windowCount?: number;
  customDeductionSqFt?: number;
  useModularBricks?: boolean;
}

export interface WallCalculatorResult {
  grossAreaSqFt: number;
  deductionSqFt: number;
  netAreaSqFt: number;
  basePieces: number;
  wastagePieces: number;
  recommendedPieces: number;
  recommendedCbm: number;
  recommendedBrass: number;
  targetVariantLabel: string;
}

export function calculateWallMaterialEstimate(
  input: WallCalculatorInput
): WallCalculatorResult {
  const length = Math.max(0, Number(input.wallLengthFt) || 0);
  const height = Math.max(0, Number(input.wallHeightFt) || 0);
  const grossAreaSqFt = Number((length * height).toFixed(1));
  const doors = Math.max(0, Math.floor(input.doorCount ?? 0));
  const windows = Math.max(0, Math.floor(input.windowCount ?? 0));
  const customDed = Math.max(0, Number(input.customDeductionSqFt ?? 0) || 0);
  const deductionSqFt = Number(
    Math.min(grossAreaSqFt, doors * 21 + windows * 16 + customDed).toFixed(1)
  );
  const netAreaSqFt = Number(Math.max(0, grossAreaSqFt - deductionSqFt).toFixed(1));

  if (netAreaSqFt <= 0) {
    return {
      grossAreaSqFt,
      deductionSqFt,
      netAreaSqFt: 0,
      basePieces: 0,
      wastagePieces: 0,
      recommendedPieces: 0,
      recommendedCbm: 0,
      recommendedBrass: 0,
      targetVariantLabel:
        getTemplatesForSubCategory(input.subCategory)[0]?.label ?? ""
    };
  }

  if (input.subCategory === "aac-blocks") {
    // 600 x 200 mm face with 3mm joint = ~0.76 blocks per sq.ft
    const basePieces = Math.ceil(netAreaSqFt * 0.76);
    const recommendedPieces = Math.ceil(basePieces * 1.05);
    const wastagePieces = recommendedPieces - basePieces;

    const thicknessMap: Record<
      WallThicknessOption,
      { label: string; blocksPerCbm: number }
    > = {
      "4.5in": { label: '4" (100 mm)', blocksPerCbm: 83.3 },
      "100mm": { label: '4" (100 mm)', blocksPerCbm: 83.3 },
      "150mm": { label: '6" (150 mm)', blocksPerCbm: 55.5 },
      "200mm": { label: '8" (200 mm)', blocksPerCbm: 41.6 },
      "225mm": { label: '9" (225/230 mm)', blocksPerCbm: 37.0 },
      "9in": { label: '9" (225/230 mm)', blocksPerCbm: 37.0 }
    };
    const chosen = thicknessMap[input.thickness] ?? thicknessMap["200mm"];
    const recommendedCbm = piecesToCbm(recommendedPieces, chosen.blocksPerCbm);
    return {
      grossAreaSqFt,
      deductionSqFt,
      netAreaSqFt,
      basePieces,
      wastagePieces,
      recommendedPieces,
      recommendedCbm,
      recommendedBrass: cbmToBrass(recommendedCbm),
      targetVariantLabel: chosen.label
    };
  }

  if (input.subCategory === "concrete-blocks") {
    // 400 x 200 mm (16" x 8") face with 10mm mortar = ~1.08 blocks per sq.ft
    const basePieces = Math.ceil(netAreaSqFt * 1.08);
    const recommendedPieces = Math.ceil(basePieces * 1.05);
    const wastagePieces = recommendedPieces - basePieces;

    const thicknessMap: Record<
      WallThicknessOption,
      { label: string; blocksPerCbm: number }
    > = {
      "4.5in": { label: '4" (100 mm)', blocksPerCbm: 125.0 },
      "100mm": { label: '4" (100 mm)', blocksPerCbm: 125.0 },
      "150mm": { label: '6" (150 mm)', blocksPerCbm: 83.3 },
      "200mm": { label: '8" (200 mm)', blocksPerCbm: 62.5 },
      "225mm": { label: '9" (225/230 mm)', blocksPerCbm: 55.5 },
      "9in": { label: '9" (225/230 mm)', blocksPerCbm: 55.5 }
    };
    const chosen = thicknessMap[input.thickness] ?? thicknessMap["150mm"];
    const recommendedCbm = piecesToCbm(recommendedPieces, chosen.blocksPerCbm);
    return {
      grossAreaSqFt,
      deductionSqFt,
      netAreaSqFt,
      basePieces,
      wastagePieces,
      recommendedPieces,
      recommendedCbm,
      recommendedBrass: cbmToBrass(recommendedCbm),
      targetVariantLabel: chosen.label
    };
  }

  // Red Clay & Fly Ash Bricks
  const isFullBrick = input.thickness === "9in" || input.thickness === "225mm" || input.thickness === "200mm";
  const perSqFt = input.useModularBricks
    ? isFullBrick
      ? 10.62
      : 5.31
    : isFullBrick
    ? 9.24
    : 4.62;
  const blocksPerCbm = input.useModularBricks ? 500 : 450;
  const basePieces = Math.ceil(netAreaSqFt * perSqFt);
  const recommendedPieces = Math.ceil(basePieces * 1.05);
  const wastagePieces = recommendedPieces - basePieces;
  const recommendedCbm = piecesToCbm(recommendedPieces, blocksPerCbm);

  return {
    grossAreaSqFt,
    deductionSqFt,
    netAreaSqFt,
    basePieces,
    wastagePieces,
    recommendedPieces,
    recommendedCbm,
    recommendedBrass: cbmToBrass(recommendedCbm),
    targetVariantLabel: input.useModularBricks
      ? "190 × 90 × 90 mm (BIS Modular)"
      : '9" × 4" × 3" (Standard TS/AP Size)'
  };
}

export function computeBricksCrossSellItems(params: {
  subCategory: BricksSubCategory;
  totalPieces: number;
  totalCbm: number;
}): BricksCrossSellItem[] {
  if (params.subCategory === "aac-blocks") {
    const cbmBasis = params.totalCbm > 0 ? params.totalCbm : 5;
    // Standard yield: ~1 bag (40 kg) polymer block jointing mortar per 1.5 CBM of AAC blocks
    const bags = Math.max(1, Math.ceil(cbmBasis / 1.5));
    return [
      {
        id: "addon-aac-jointing-mortar",
        sku: "MORTAR-POLY-40KG",
        name: "Polymer Block Jointing Mortar (40 kg Bag)",
        subtitle: "Ready-mix thin-bed adhesive (~1 bag per 1.5 CBM)",
        unit: "Bag (40 kg)",
        unitPriceInr: 520,
        recommendedQty: bags,
        categoryLink: "/products?category=cement",
        reason: `Auto-calculated for ${cbmBasis.toFixed(1)} CBM AAC blocks`
      }
    ];
  }

  const piecesBasis = params.totalPieces > 0 ? params.totalPieces : 1000;
  const cementBags = Math.max(2, Math.ceil(piecesBasis / 400));
  const sandTons = Math.max(1, Math.ceil((piecesBasis / 1000) * 0.7));

  return [
    {
      id: "addon-opc-ppc-cement",
      sku: "CEMENT-PPC-50KG",
      name: "OPC / PPC Masonry Cement (50 kg Bag)",
      subtitle: "UltraTech / Maha / Bharathi Grade 53 & PPC",
      unit: "Bag (50 kg)",
      unitPriceInr: 395,
      recommendedQty: cementBags,
      categoryLink: "/products?category=cement",
      reason: `~1 bag per 400 ${params.subCategory === "concrete-blocks" ? "blocks" : "bricks"}`
    },
    {
      id: "addon-plastering-msand",
      sku: "SAND-RIVER-MSAND-TON",
      name: "River Sand / Plastering M-Sand (Washed)",
      subtitle: "Sieved masonry & plastering grade",
      unit: "Ton",
      unitPriceInr: 1650,
      recommendedQty: sandTons,
      categoryLink: "/products?category=sand-aggregates",
      reason: `~0.7 Ton mortar sand per 1,000 ${params.subCategory === "concrete-blocks" ? "blocks" : "bricks"}`
    }
  ];
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const bricksSubCategorySchema = z.enum([
  "red-clay-bricks",
  "fly-ash-bricks",
  "aac-blocks",
  "cement-bricks",
  "concrete-blocks"
]);

export const bricksVariantInputSchema = z.object({
  label: z.string().trim().min(2).max(80),
  shortLabel: z.string().trim().min(2).max(40),
  dimensionsLabel: z.string().trim().min(2).max(80),
  thicknessMm: z.coerce.number().positive().max(500).optional(),
  blocksPerCbm: z.coerce.number().positive().max(2000),
  weightPerPieceKg: z.coerce.number().positive().max(200),
  pricePerPieceInr: z.coerce.number().positive().max(100_000),
  pricePerCbmInr: z.coerce.number().positive().max(500_000),
  commonUse: z.string().trim().min(2).max(120),
  stockQuantity: z.coerce.number().int().min(0).max(10_000_000),
  minOrderQuantity: z.coerce.number().int().positive().max(100_000).default(1),
  isActive: z.boolean().default(true)
});

export const bricksBulkSlabSchema = z.object({
  minQty: z.coerce.number().positive().max(1_000_000),
  unit: z.enum(["pieces", "cbm"]),
  discountPercent: z.coerce.number().min(0.1).max(50),
  label: z.string().trim().min(2).max(60)
});

export const sellerBricksListingSchema = z.object({
  subCategory: bricksSubCategorySchema,
  presetSlug: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().min(2).max(160),
  originOrBrand: z.string().trim().min(2).max(120),
  areaName: z.string().trim().max(120).optional(),
  kilnMark: z.string().trim().max(80).optional(),
  isCode: z.string().trim().min(2).max(40).default("IS 1077"),
  compressiveStrengthMpa: z.string().trim().min(2).max(40).default("7.5 MPa"),
  pricingUnit: z.enum(["piece", "cbm"]).default("piece"),
  baseRateInr: z.coerce.number().positive().max(500_000),
  gstPercent: z.coerce.number().min(0).max(28).default(12),
  gstIncluded: z.boolean().default(true),
  moq: z.coerce.number().positive().max(100_000),
  moqUnit: z.enum(["Bricks", "CBM", "Blocks"]).default("Bricks"),
  unloadingMode: z.enum(["included", "extra"]).default("included"),
  unloadingChargePer1000Inr: z.coerce.number().min(0).max(50_000).default(0),
  unloadingChargePerCbmInr: z.coerce.number().min(0).max(10_000).optional(),
  deliveryChargePerBrickPerKmInr: z.coerce.number().min(0).max(1000).default(0),
  includeBreakageNote: z.boolean().default(true),
  deliveryRadiusKm: z.coerce.number().int().min(1).max(5000).default(30),
  description: z.string().trim().max(1000).optional(),
  imageBase64: z.string().optional(),
  suggestedImageUrl: z.string().trim().max(500).optional(),
  bulkSlabs: z.array(bricksBulkSlabSchema).max(6).default([]),
  variants: z.array(bricksVariantInputSchema).min(1).max(12)
});

export type BricksVariantInput = z.infer<typeof bricksVariantInputSchema>;
export type BricksBulkSlabInput = z.infer<typeof bricksBulkSlabSchema>;
export type SellerBricksListingInput = z.infer<typeof sellerBricksListingSchema>;
