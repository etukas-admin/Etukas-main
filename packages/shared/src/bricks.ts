import { z } from "zod";

export const BRICKS_CATEGORY_SLUG = "bricks-blocks";
export const BRICKS_BREAKAGE_NOTE =
  "2%–5% standard unloading breakage allowance applies for kiln-fired clay and fly ash bricks.";
export const CUBIC_METERS_PER_BRASS = 2.83168;

export type BricksSubCategory =
  | "red-clay-bricks"
  | "fly-ash-bricks"
  | "aac-blocks"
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
  teluguTitle: string;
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
    name: "Red Clay Bricks",
    shortName: "Red Clay Bricks",
    teluguTitle: "ఎర్ర ఇటుకలు",
    isCode: "IS 1077",
    description:
      "Telangana & AP regional kiln-fired clay bricks — Karimnagar, Krishna Belt, Kadiyam–Tuni & local country kilns.",
    showBreakageNote: true,
    supportsCbmToggle: false,
    defaultPricingUnit: "piece",
    defaultMoq: 500,
    defaultMoqUnit: "Bricks"
  },
  {
    slug: "fly-ash-bricks",
    name: "Fly Ash / Cement Bricks",
    shortName: "Fly Ash Bricks",
    teluguTitle: "ఫ్లై యాష్ ఇటుకలు",
    isCode: "IS 12894",
    description:
      "Hydraulic pressed high-strength grey bricks (9\" × 4\" × 3\" and BIS modular) with uniform edges & low mortar waste.",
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
    teluguTitle: "ఏఏసీ బ్లాక్స్",
    isCode: "IS 2185 (Part 3)",
    description:
      "Autoclaved Aerated Concrete lightweight, thermal-insulated blocks (600 × 200 mm) from top TS & AP brands.",
    showBreakageNote: false,
    supportsCbmToggle: true,
    defaultPricingUnit: "cbm",
    defaultMoq: 5,
    defaultMoqUnit: "CBM"
  },
  {
    slug: "concrete-blocks",
    name: "Solid & Hollow Concrete Blocks",
    shortName: "Concrete Blocks",
    teluguTitle: "కాంక్రీట్ బ్లాక్స్",
    isCode: "IS 2185 (Part 1)",
    description:
      "Standard load-bearing & compound wall concrete blocks (16\" × 8\" × 4\"/6\"/8\") for fast structural masonry.",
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

export interface BricksMetadata {
  sub_category: BricksSubCategory;
  item_slug: string;
  origin_or_brand: string;
  kiln_mark?: string;
  is_code: string;
  compressive_strength_mpa: string;
  pricing_unit: BricksPricingUnit;
  gst_percent: number;
  gst_included: boolean;
  moq: number;
  moq_unit: "Bricks" | "CBM" | "Blocks";
  unloading: BricksUnloadingConfig;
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
  name: string;
  telugu_subtitle: string;
  origin_or_brand: string;
  origin_region: string;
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

// ─── Master Catalog (Telangana & Andhra Pradesh Bricks & Blocks) ──────────────

interface MasterBricksSeed {
  id: string;
  sub_category: BricksSubCategory;
  slug: string;
  name: string;
  telugu_subtitle: string;
  origin_or_brand: string;
  origin_region: string;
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
  base_piece_price_inr?: number;
  base_cbm_price_inr?: number;
  moq: number;
  moq_unit: "Bricks" | "CBM" | "Blocks";
  is_hollow_concrete?: boolean;
  unloading_mode: UnloadingChargeMode;
  unloading_per_1000_inr: number;
}

const MASTER_BRICKS_SEEDS: readonly MasterBricksSeed[] = [
  // 1. Red Clay Bricks (4 Telangana & AP regional origins)
  {
    id: "brick-karimnagar-red",
    sub_category: "red-clay-bricks",
    slug: "karimnagar-red-bricks",
    name: "Karimnagar Red Bricks",
    telugu_subtitle: "కరీంనగర్ ఎర్ర ఇటుకలు (1st Class Chamber / Wire-Cut)",
    origin_or_brand: "Karimnagar Kiln Belt",
    origin_region: "Karimnagar & Peddapalli, Telangana",
    tagline:
      "Dense 1st Class chamber & wire-cut red clay bricks with sharp arrises, metallic ring, and low efflorescence.",
    is_code: "IS 1077",
    compressive_strength_mpa: "7.5 – 10.0 MPa",
    water_absorption: "< 15%",
    dry_density_kg_m3: "1,850 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | 1st Class Chamber',
    badge_text: "Wire-Cut / Chamber",
    monogram: "KR",
    accent_from: "#b91c1c",
    accent_to: "#7f1d1d",
    base_piece_price_inr: 10,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "extra",
    unloading_per_1000_inr: 500
  },
  {
    id: "brick-vijayawada-krishna",
    sub_category: "red-clay-bricks",
    slug: "vijayawada-krishna-bricks",
    name: "Vijayawada / Krishna Belt Bricks",
    telugu_subtitle: "విజయవాడ / కృష్ణా బెల్ట్ ఎర్ర ఇటుకలు (Alluvial Clay)",
    origin_or_brand: "Krishna River Alluvial Belt",
    origin_region: "Vijayawada, Ibrahimpatnam & Guntur, AP",
    tagline:
      "Rich alluvial river-clay kiln bricks prized across Coastal AP for smooth plaster bond and uniform deep terracotta burn.",
    is_code: "IS 1077",
    compressive_strength_mpa: "7.0 – 9.0 MPa",
    water_absorption: "< 16%",
    dry_density_kg_m3: "1,800 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | Alluvial Clay',
    badge_text: "Krishna Belt",
    monogram: "VK",
    accent_from: "#c2410c",
    accent_to: "#7c2d12",
    base_piece_price_inr: 9.5,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "extra",
    unloading_per_1000_inr: 450
  },
  {
    id: "brick-rajahmundry-kadiyam",
    sub_category: "red-clay-bricks",
    slug: "rajahmundry-kadiyam-bricks",
    name: "Rajahmundry / East Godavari (Kadiyam–Tuni Belt) Bricks",
    telugu_subtitle: "రాజమండ్రి / తూర్పు గోదావరి (కడియం–తుని) ఇటుకలు",
    origin_or_brand: "Kadiyam–Tuni Kiln Cluster",
    origin_region: "Rajahmundry, Kadiyam & Tuni, AP",
    tagline:
      "Godavari delta clay bricks fired in continuous bull-trench kilns for consistent size and coastal weather durability.",
    is_code: "IS 1077",
    compressive_strength_mpa: "7.0 – 8.5 MPa",
    water_absorption: "< 16%",
    dry_density_kg_m3: "1,780 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | Godavari Delta',
    badge_text: "Kadiyam–Tuni",
    monogram: "KT",
    accent_from: "#dc2626",
    accent_to: "#9a3412",
    base_piece_price_inr: 9,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "extra",
    unloading_per_1000_inr: 450
  },
  {
    id: "brick-local-country",
    sub_category: "red-clay-bricks",
    slug: "local-country-bricks",
    name: "Local Table-Moulded Country Bricks",
    telugu_subtitle: "లోకల్ టేబుల్-మోల్డెడ్ దేశీ ఇటుకలు (1st & 2nd Class)",
    origin_or_brand: "Local Country Kilns",
    origin_region: "Rangareddy, Nalgonda, Warangal & Kurnool",
    tagline:
      "Economical 1st & 2nd Class table-moulded country bricks ideal for compound walls, partition infill, and budget masonry.",
    is_code: "IS 1077",
    compressive_strength_mpa: "4.5 – 6.0 MPa",
    water_absorption: "< 19%",
    dry_density_kg_m3: "1,680 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | 1st & 2nd Class',
    badge_text: "Economy Country",
    monogram: "LC",
    accent_from: "#d97706",
    accent_to: "#92400e",
    base_piece_price_inr: 7.5,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },

  // 2. Fly Ash / Cement Bricks
  {
    id: "brick-hyd-fly-ash",
    sub_category: "fly-ash-bricks",
    slug: "hyderabad-hydraulic-fly-ash",
    name: "Hydraulic Pressed Fly Ash Bricks",
    telugu_subtitle: "హైడ్రాలిక్ ఫ్లై యాష్ ఇటుకలు",
    origin_or_brand: "TS/AP Hydraulic Plants",
    origin_region: "Patancheru, Shamshabad & Vijayawada",
    tagline:
      "High-pressure hydraulic pressed grey fly ash bricks with razor-sharp corners that save up to 25% cement plaster.",
    is_code: "IS 12894",
    compressive_strength_mpa: "7.5 – 10.0 MPa",
    water_absorption: "< 12%",
    dry_density_kg_m3: "1,850 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | High Strength',
    badge_text: "Hydraulic Pressed",
    monogram: "FA",
    accent_from: "#475569",
    accent_to: "#1e293b",
    base_piece_price_inr: 8,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "extra",
    unloading_per_1000_inr: 400
  },
  {
    id: "brick-thermal-fly-ash",
    sub_category: "fly-ash-bricks",
    slug: "thermal-fly-ash-bricks",
    name: "Thermal Grade Fly Ash Bricks (NTPC / VTPS)",
    telugu_subtitle: "థర్మల్ పవర్ గ్రేడ్ ఫ్లై యాష్ ఇటుకలు",
    origin_or_brand: "Ramagundam & VTPS Ash Belt",
    origin_region: "Ramagundam, Kothagudem & Ibrahimpatnam",
    tagline:
      "Low-efflorescence high-pozzolanic fly ash bricks cured in steam/mist chambers for multi-storey residential frames.",
    is_code: "IS 12894",
    compressive_strength_mpa: "8.5 – 10.5 MPa",
    water_absorption: "< 10%",
    dry_density_kg_m3: "1,900 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | Zero Efflorescence',
    badge_text: "Thermal Ash Grade",
    monogram: "TA",
    accent_from: "#334155",
    accent_to: "#0f172a",
    base_piece_price_inr: 8.5,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "extra",
    unloading_per_1000_inr: 400
  },
  {
    id: "brick-vibro-cement",
    sub_category: "fly-ash-bricks",
    slug: "vibro-cement-bricks",
    name: "Vibro-Pressed Solid Cement Bricks",
    telugu_subtitle: "వైబ్రో-ప్రెస్డ్ సిమెంట్ ఇటుకలు",
    origin_or_brand: "Vibro Cement Units",
    origin_region: "Hyderabad, Visakhapatnam & Tirupati",
    tagline:
      "Dense OPC cement + stone dust vibro-compacted bricks engineered for plinth beams, manholes, and damp-prone walls.",
    is_code: "IS 2185",
    compressive_strength_mpa: "9.5 – 11.5 MPa",
    water_absorption: "< 9%",
    dry_density_kg_m3: "2,050 kg/m³",
    quick_spec_pill: "190 × 90 × 90 mm | Heavy Duty",
    badge_text: "Vibro Cement",
    monogram: "VC",
    accent_from: "#64748b",
    accent_to: "#334155",
    base_piece_price_inr: 9,
    moq: 500,
    moq_unit: "Bricks",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },

  // 3. AAC Blocks (7 top TS & AP brands)
  {
    id: "aac-birla-aerocon",
    sub_category: "aac-blocks",
    slug: "birla-aerocon",
    name: "Birla Aerocon (HIL)",
    telugu_subtitle: "బిర్లా ఏరోకాన్ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "Birla Aerocon (HIL)",
    origin_region: "Thimmapur (Hyderabad) & Vijayawada Depots",
    tagline:
      "India's pioneering GreenPro-certified AAC blocks with 3x faster masonry and up to 30% dead-load reduction.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "4.0 – 4.5 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | Lightweight",
    badge_text: "HIL Market Leader",
    monogram: "BA",
    accent_from: "#0369a1",
    accent_to: "#0f172a",
    base_cbm_price_inr: 4650,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },
  {
    id: "aac-ultratech-xtralite",
    sub_category: "aac-blocks",
    slug: "ultratech-xtralite",
    name: "UltraTech Xtralite",
    telugu_subtitle: "అల్ట్రాటెక్ ఎక్స్‌ట్రాలైట్ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "UltraTech Xtralite",
    origin_region: "Telangana & Andhra Pradesh Stockists",
    tagline:
      "Precision wire-cut autoclaved blocks from Aditya Birla Group for high-rise seismic safety and indoor thermal comfort.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "4.0 – 4.5 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | Thermal Guard",
    badge_text: "Aditya Birla",
    monogram: "UX",
    accent_from: "#eab308",
    accent_to: "#1e293b",
    base_cbm_price_inr: 4750,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },
  {
    id: "aac-ncl-buildtek",
    sub_category: "aac-blocks",
    slug: "ncl-buildtek",
    name: "NCL Buildtek",
    telugu_subtitle: "ఎన్‌సీఎల్ బిల్డ్‌టెక్ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "NCL Buildtek",
    origin_region: "Shadnagar (TS) & Mattapalli Plants",
    tagline:
      "Telangana's homegrown AAC powerhouse delivering tight ±1.5 mm dimensional tolerance and reliable site dispatch.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "3.5 – 4.5 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | TS Local Plant",
    badge_text: "Shadnagar Plant",
    monogram: "NB",
    accent_from: "#C52228",
    accent_to: "#7f1d1d",
    base_cbm_price_inr: 4450,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },
  {
    id: "aac-magicrete",
    sub_category: "aac-blocks",
    slug: "magicrete",
    name: "Magicrete",
    telugu_subtitle: "మ్యాజిక్రీట్ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "Magicrete",
    origin_region: "Hyderabad & AP Regional Hubs",
    tagline:
      "High-precision German-tech AAC blocks paired seamlessly with thin-bed polymer jointing mortar.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "4.0 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | Precision Cut",
    badge_text: "German Tech",
    monogram: "MC",
    accent_from: "#0d9488",
    accent_to: "#115e59",
    base_cbm_price_inr: 4500,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },
  {
    id: "aac-acc",
    sub_category: "aac-blocks",
    slug: "acc-aac",
    name: "ACC",
    telugu_subtitle: "ఏసీసీ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "ACC",
    origin_region: "Hyderabad, Warangal & Vizag Depots",
    tagline:
      "ACC Suraksha-grade autoclaved aerated blocks offering 4-hour fire resistance and superior acoustic insulation.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "4.0 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | Fire Rated",
    badge_text: "ACC Trusted",
    monogram: "AC",
    accent_from: "#dc2626",
    accent_to: "#1e293b",
    base_cbm_price_inr: 4600,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },
  {
    id: "aac-renacon",
    sub_category: "aac-blocks",
    slug: "renacon",
    name: "Renacon",
    telugu_subtitle: "రెనాకాన్ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "Renacon",
    origin_region: "South India & AP/TS Distributors",
    tagline:
      "IGBC GreenPro-certified AAC blocks manufactured with automated autoclave curing for zero crack shrinkage.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "3.5 – 4.5 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | GreenPro",
    badge_text: "GreenPro Certified",
    monogram: "RN",
    accent_from: "#16a34a",
    accent_to: "#14532d",
    base_cbm_price_inr: 4400,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },
  {
    id: "aac-nucon",
    sub_category: "aac-blocks",
    slug: "nucon",
    name: "Nucon",
    telugu_subtitle: "న్యూకాన్ ఏఏసీ బ్లాక్స్",
    origin_or_brand: "Nucon",
    origin_region: "Hyderabad & Telangana Belt",
    tagline:
      "Cost-effective local AAC block plant offering quick 24-hour site delivery across Hyderabad ORR and district towns.",
    is_code: "IS 2185 (Part 3)",
    compressive_strength_mpa: "3.5 – 4.2 MPa",
    water_absorption: "Low Capillary",
    dry_density_kg_m3: "550 – 650 kg/m³",
    quick_spec_pill: "600 × 200 mm | Fast Dispatch",
    badge_text: "Value AAC",
    monogram: "NC",
    accent_from: "#2563eb",
    accent_to: "#1e3a8a",
    base_cbm_price_inr: 4350,
    moq: 5,
    moq_unit: "CBM",
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  },

  // 4. Solid & Hollow Concrete Blocks
  {
    id: "cb-solid-load-bearing",
    sub_category: "concrete-blocks",
    slug: "solid-concrete-blocks",
    name: "Solid Load-Bearing Concrete Blocks",
    telugu_subtitle: "సాలిడ్ లోడ్-బేరింగ్ కాంక్రీట్ బ్లాక్స్",
    origin_or_brand: "Etukas Verified Block Yards",
    origin_region: "Hyderabad, Rangareddy, Vijayawada & Vizag",
    tagline:
      "High-density vibro-compacted solid blocks (16\" × 8\" × 4\"/6\"/8\") built for foundation walls, basements, and load-bearing structures.",
    is_code: "IS 2185 (Part 1)",
    compressive_strength_mpa: "5.0 – 7.0 MPa",
    water_absorption: "< 10%",
    dry_density_kg_m3: "1,950 kg/m³",
    quick_spec_pill: '16" × 8" × 4"/6"/8" | High Load',
    badge_text: "Solid Grade A",
    monogram: "SC",
    accent_from: "#52525b",
    accent_to: "#27272a",
    base_piece_price_inr: 42,
    moq: 200,
    moq_unit: "Blocks",
    is_hollow_concrete: false,
    unloading_mode: "extra",
    unloading_per_1000_inr: 1200
  },
  {
    id: "cb-hollow-blocks",
    sub_category: "concrete-blocks",
    slug: "hollow-concrete-blocks",
    name: "Hollow Concrete Blocks",
    telugu_subtitle: "హాలో కాంక్రీట్ బ్లాక్స్",
    origin_or_brand: "Etukas Verified Block Yards",
    origin_region: "Telangana & Andhra Pradesh",
    tagline:
      "Twin-core hollow concrete blocks reducing wall dead weight by 25% while providing built-in thermal & conduit cavities.",
    is_code: "IS 2185 (Part 1)",
    compressive_strength_mpa: "4.0 – 5.0 MPa",
    water_absorption: "< 10%",
    dry_density_kg_m3: "1,450 kg/m³",
    quick_spec_pill: '16" × 8" × 4"/6"/8" | Twin-Core',
    badge_text: "Hollow Thermal",
    monogram: "HC",
    accent_from: "#71717a",
    accent_to: "#3f3f46",
    base_piece_price_inr: 38,
    moq: 200,
    moq_unit: "Blocks",
    is_hollow_concrete: true,
    unloading_mode: "extra",
    unloading_per_1000_inr: 1000
  },
  {
    id: "cb-compound-wall-blocks",
    sub_category: "concrete-blocks",
    slug: "compound-wall-blocks",
    name: "Heavy-Duty Compound Wall Blocks",
    telugu_subtitle: "కాంపౌండ్ వాల్ కాంక్రీట్ బ్లాక్స్",
    origin_or_brand: "Etukas Verified Block Yards",
    origin_region: "Hyderabad ORR, Guntur & Tirupati",
    tagline:
      "Coarse-textured 16\" × 8\" concrete blocks engineered for rapid perimeter & boundary wall construction with minimal mortar.",
    is_code: "IS 2185 (Part 1)",
    compressive_strength_mpa: "5.5 – 7.5 MPa",
    water_absorption: "< 10%",
    dry_density_kg_m3: "2,000 kg/m³",
    quick_spec_pill: '16" × 8" × 6"/8" | Compound Wall',
    badge_text: "Boundary Special",
    monogram: "CW",
    accent_from: "#44403c",
    accent_to: "#1c1917",
    base_piece_price_inr: 46,
    moq: 200,
    moq_unit: "Blocks",
    is_hollow_concrete: false,
    unloading_mode: "included",
    unloading_per_1000_inr: 0
  }
] as const;

export const BRICKS_MASTER_CATALOG: readonly BricksCatalogItem[] =
  MASTER_BRICKS_SEEDS.map((seed) => {
    const subInfo = getBricksSubCategoryInfo(seed.sub_category);
    const variants = buildDefaultVariantsForSubCategory({
      subCategory: seed.sub_category,
      slug: seed.slug,
      basePiecePriceInr: seed.base_piece_price_inr,
      baseCbmPriceInr: seed.base_cbm_price_inr,
      isHollowConcrete: seed.is_hollow_concrete,
      moqPerVariant: 1
    });
    const startingPiece = Math.min(
      ...variants.map((v) => v.price_per_piece_inr)
    );
    const startingCbm = Math.min(...variants.map((v) => v.price_per_cbm_inr));

    return {
      id: seed.id,
      sub_category: seed.sub_category,
      category_slug: seed.sub_category,
      slug: seed.slug,
      name: seed.name,
      telugu_subtitle: seed.telugu_subtitle,
      origin_or_brand: seed.origin_or_brand,
      origin_region: seed.origin_region,
      tagline: seed.tagline,
      is_code: seed.is_code,
      compressive_strength_mpa: seed.compressive_strength_mpa,
      water_absorption: seed.water_absorption,
      dry_density_kg_m3: seed.dry_density_kg_m3,
      quick_spec_pill: seed.quick_spec_pill,
      badge_text: seed.badge_text,
      monogram: seed.monogram,
      accent_from: seed.accent_from,
      accent_to: seed.accent_to,
      starting_price_per_piece_inr: startingPiece,
      starting_price_per_cbm_inr: startingCbm,
      moq: seed.moq,
      moq_unit: seed.moq_unit,
      moq_label: `MOQ: ${seed.moq.toLocaleString("en-IN")} ${seed.moq_unit}`,
      gst_percent: seed.sub_category === "red-clay-bricks" ? 12 : 18,
      show_breakage_note: subInfo.showBreakageNote,
      supports_cbm_toggle: subInfo.supportsCbmToggle,
      unloading: {
        mode: seed.unloading_mode,
        charge_per_1000_bricks_inr: seed.unloading_per_1000_inr,
        charge_per_cbm_inr:
          seed.sub_category === "aac-blocks" ? 0 : undefined,
        note:
          seed.unloading_mode === "included"
            ? "Unloading labor included at ground level"
            : `Extra ₹${seed.unloading_per_1000_inr.toLocaleString("en-IN")} per 1,000 ${
                seed.sub_category === "concrete-blocks" ? "blocks" : "bricks"
              }`
      },
      bulk_slabs: defaultBulkSlabsForSubCategory(seed.sub_category),
      variants,
      has_live_seller_listing: false,
      delivery_eta: "Same day / Next morning"
    };
  });

export function findMasterBricksItem(
  categorySlug: string,
  itemSlug: string
): BricksCatalogItem | undefined {
  const cat = categorySlug.trim().toLowerCase();
  const slug = itemSlug.trim().toLowerCase();
  return (
    BRICKS_MASTER_CATALOG.find(
      (item) => item.category_slug === cat && item.slug === slug
    ) ?? BRICKS_MASTER_CATALOG.find((item) => item.slug === slug)
  );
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
  title: z.string().trim().min(2).max(140),
  originOrBrand: z.string().trim().min(2).max(120),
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
  includeBreakageNote: z.boolean().default(true),
  deliveryRadiusKm: z.coerce.number().int().min(1).max(500).default(30),
  description: z.string().trim().max(1000).optional(),
  imageBase64: z.string().optional(),
  suggestedImageUrl: z.string().trim().max(500).optional(),
  bulkSlabs: z.array(bricksBulkSlabSchema).max(6).default([]),
  variants: z.array(bricksVariantInputSchema).min(1).max(12)
});

export type BricksVariantInput = z.infer<typeof bricksVariantInputSchema>;
export type BricksBulkSlabInput = z.infer<typeof bricksBulkSlabSchema>;
export type SellerBricksListingInput = z.infer<typeof sellerBricksListingSchema>;
