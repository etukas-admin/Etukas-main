import { z } from "zod";

export const CEMENT_CATEGORY_SLUG = "cement";
export const CEMENT_BAG_WEIGHT_KG = 50;
export const CEMENT_BAGS_PER_TON = 20;
export const CEMENT_DEFAULT_GST_PERCENT = 28;
export const CEMENT_FRESHNESS_DAYS_LIMIT = 30;
export const CEMENT_MONSOON_STORAGE_NOTE =
  "Dispatched with waterproof tarpaulin cover during monsoon. Store 50 kg bags on dry wooden planks/polythene sheets away from damp walls.";
export const CEMENT_FRESHNESS_GUARANTEE =
  "Guaranteed fresh batch — packed within 15–30 days.";

export type CementBrandTier = "tier1" | "regional";
export type CementGrade = "OPC 53" | "PPC" | "PSC" | "Premium";
export type CementStageFilter = "all" | "rcc" | "brickwork" | "waterproof";
export type CementPackaging = "hdpe" | "laminated";
export type CementPackagingSupport = "hdpe" | "laminated" | "both";
export type CementOrderUom = "bags" | "tons";
export type CementUnloadingFloor = "ground" | "upper";
export type CementUnloadingMode = "included" | "extra";

export interface CementStageFilterOption {
  value: CementStageFilter;
  label: string;
  shortLabel: string;
  description: string;
}

export const CEMENT_STAGE_FILTERS: readonly CementStageFilterOption[] = [
  {
    value: "all",
    label: "All Cement",
    shortLabel: "All Cement",
    description: "Browse all Tier-1 National & TS/AP Regional cement brands"
  },
  {
    value: "rcc",
    label: "Slab, Columns & RCC (OPC 53 / Super)",
    shortLabel: "Slab, Columns & RCC",
    description: "High early-strength OPC 53 & structural super-grade cement"
  },
  {
    value: "brickwork",
    label: "Brickwork & Plastering (PPC)",
    shortLabel: "Brickwork & Plastering",
    description: "Crack-resistant PPC for smooth wall masonry & plastering"
  },
  {
    value: "waterproof",
    label: "Waterproof & Coastal Areas (PSC / Weather-Shield)",
    shortLabel: "Waterproof & Coastal",
    description: "Sulfate-resistant PSC & hydrophobic weather-shield blends"
  }
] as const;

export const CEMENT_GRADES: readonly CementGrade[] = [
  "OPC 53",
  "PPC",
  "Premium",
  "PSC"
] as const;

export const CEMENT_BIS_CODES: Record<CementGrade, string> = {
  "OPC 53": "IS 269",
  PPC: "IS 1489",
  PSC: "IS 455",
  Premium: "IS 1489 / IS 269"
};

export interface CementBulkSlab {
  min_bags: number;
  max_bags?: number | null;
  discount_per_bag_inr: number;
  label: string;
}

export interface CementVariant {
  id: string;
  grade: CementGrade;
  name: string;
  is_code: string;
  best_for: string;
  stage_tags: Array<"rcc" | "brickwork" | "waterproof">;
  base_price_per_bag_inr: number;
  laminated_extra_per_bag_inr: number;
  packaging_support: CementPackagingSupport;
  default_packaging: CementPackaging;
  stock_bags: number;
  min_order_bags: number;
  is_active?: boolean;
}

export interface CementUnloadingConfig {
  mode: CementUnloadingMode;
  charge_per_bag_inr: number;
  upper_floor_extra_per_bag_inr: number;
}

export interface CementMetadata {
  brand_slug: string;
  brand_name: string;
  tier: CementBrandTier;
  base_bag_price_inr: number;
  gst_included: boolean;
  gst_percent: number;
  moq_bags: number;
  batch_date: string;
  is_fresh_stock: boolean;
  unloading: CementUnloadingConfig;
  bulk_slabs: CementBulkSlab[];
  variants: CementVariant[];
  updated_at?: string;
}

export interface CementBrandCatalogItem {
  id: string;
  slug: string;
  name: string;
  tier: CementBrandTier;
  manufacturer: string;
  origin_region: string;
  tagline: string;
  monogram: string;
  accent_from: string;
  accent_to: string;
  bag_accent: string;
  badge_text: string;
  available_grades: CementGrade[];
  bis_codes: string[];
  starting_price_per_bag_inr: number;
  starting_price_per_ton_inr: number;
  moq_bags: number;
  is_fresh_stock: boolean;
  freshness_days: number;
  batch_date: string;
  gst_percent: number;
  unloading: CementUnloadingConfig;
  bulk_slabs: CementBulkSlab[];
  variants: CementVariant[];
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

export interface CementVehicleRecommendation {
  id: "tata-ace" | "dcm-mini" | "6-wheeler" | "10-wheeler";
  label: string;
  capacityLabel: string;
  tip: string;
}

export function defaultCementBulkSlabs(): CementBulkSlab[] {
  return [
    { min_bags: 10, max_bags: 49, discount_per_bag_inr: 0, label: "10–49 Bags" },
    { min_bags: 50, max_bags: 199, discount_per_bag_inr: 12, label: "50–199 Bags" },
    { min_bags: 200, max_bags: null, discount_per_bag_inr: 22, label: "200+ Bags" }
  ];
}

export function normalizeCementBulkSlabs(
  slabs: ReadonlyArray<{
    min_bags: number;
    max_bags?: number | null;
    discount_per_bag_inr: number;
    label?: string;
  }>
): CementBulkSlab[] {
  const deduped = new Map<number, number>();
  for (const slab of slabs) {
    const minBags = Math.round(Number(slab.min_bags) || 0);
    const discount = Math.max(0, Math.round(Number(slab.discount_per_bag_inr) || 0));
    if (minBags <= 0) continue;
    const prev = deduped.get(minBags);
    if (prev === undefined || discount > prev) {
      deduped.set(minBags, discount);
    }
  }

  const sorted = Array.from(deduped.entries()).sort((a, b) => a[0] - b[0]);
  return sorted.map(([minBags, discount], idx) => {
    const nextMin = sorted[idx + 1]?.[0];
    const maxBags = nextMin !== undefined ? nextMin - 1 : null;
    const label =
      maxBags !== null ? `${minBags}–${maxBags} Bags` : `${minBags}+ Bags`;
    return {
      min_bags: minBags,
      max_bags: maxBags,
      discount_per_bag_inr: discount,
      label
    };
  });
}

export function getDefaultOpc53PriceForBrand(
  brand: Pick<CementBrandCatalogItem, "variants" | "starting_price_per_bag_inr">
): number {
  const opc = brand.variants.find((v) => v.grade === "OPC 53");
  return opc ? opc.base_price_per_bag_inr : brand.starting_price_per_bag_inr;
}

export function buildCementVariantsForBrand(params: {
  brandSlug: string;
  baseOpc53PriceInr: number;
  premiumName?: string;
  premiumBestFor?: string;
  includePremium?: boolean;
  includePsc?: boolean;
}): CementVariant[] {
  const baseOpc = Math.max(200, Math.round(params.baseOpc53PriceInr));
  const ppcPrice = Math.max(200, baseOpc - 15);
  const pscPrice = Math.max(200, baseOpc - 10);
  const premiumPrice = baseOpc + 22;

  const variants: CementVariant[] = [
    {
      id: `${params.brandSlug}-opc-53`,
      grade: "OPC 53",
      name: "OPC 53 Grade (50 kg)",
      is_code: "IS 269",
      best_for: "RCC Slabs, Columns, Beams & Footings",
      stage_tags: ["rcc"],
      base_price_per_bag_inr: baseOpc,
      laminated_extra_per_bag_inr: 8,
      packaging_support: "both",
      default_packaging: "hdpe",
      stock_bags: 600,
      min_order_bags: 1,
      is_active: true
    },
    {
      id: `${params.brandSlug}-ppc`,
      grade: "PPC",
      name: "PPC – Portland Pozzolana (50 kg)",
      is_code: "IS 1489",
      best_for: "Brickwork, Block Masonry & Smooth Plastering",
      stage_tags: ["brickwork"],
      base_price_per_bag_inr: ppcPrice,
      laminated_extra_per_bag_inr: 8,
      packaging_support: "both",
      default_packaging: "hdpe",
      stock_bags: 850,
      min_order_bags: 1,
      is_active: true
    }
  ];

  if (params.includePremium !== false && params.premiumName) {
    variants.push({
      id: `${params.brandSlug}-premium`,
      grade: "Premium",
      name: `${params.premiumName} (50 kg)`,
      is_code: "IS 1489 / IS 269",
      best_for:
        params.premiumBestFor ?? "High-Density RCC + Damp-Proof Roof Protection",
      stage_tags: ["rcc", "waterproof"],
      base_price_per_bag_inr: premiumPrice,
      laminated_extra_per_bag_inr: 0,
      packaging_support: "laminated",
      default_packaging: "laminated",
      stock_bags: 350,
      min_order_bags: 1,
      is_active: true
    });
  }

  if (params.includePsc !== false) {
    variants.push({
      id: `${params.brandSlug}-psc`,
      grade: "PSC",
      name: "PSC – Portland Slag Cement (50 kg)",
      is_code: "IS 455",
      best_for: "Foundations, Sumps, Drainage & Coastal Humidity",
      stage_tags: ["waterproof"],
      base_price_per_bag_inr: pscPrice,
      laminated_extra_per_bag_inr: 8,
      packaging_support: "both",
      default_packaging: "laminated",
      stock_bags: 400,
      min_order_bags: 1,
      is_active: true
    });
  }

  return variants;
}

interface MasterCementBrandSeed {
  id: string;
  slug: string;
  name: string;
  tier: CementBrandTier;
  manufacturer: string;
  origin_region: string;
  tagline: string;
  monogram: string;
  accent_from: string;
  accent_to: string;
  bag_accent: string;
  badge_text: string;
  base_opc53_price_inr: number;
  premium_name?: string;
  premium_best_for?: string;
  include_psc?: boolean;
}

const MASTER_CEMENT_SEEDS: readonly MasterCementBrandSeed[] = [
  // Tier-1 National & Premium Brands (6)
  {
    id: "cement-ultratech",
    slug: "ultratech-cement",
    name: "UltraTech Cement",
    tier: "tier1",
    manufacturer: "UltraTech Cement Ltd. (Aditya Birla)",
    origin_region: "Tadipatri, Mellacheruvu & Malkhed Plants",
    tagline:
      "India's No. 1 cement with consistent 53-grade compressive strength and Weather Plus damp-proof protection.",
    monogram: "UT",
    accent_from: "#ca8a04",
    accent_to: "#1e293b",
    bag_accent: "#facc15",
    badge_text: "India's #1 Brand",
    base_opc53_price_inr: 350,
    premium_name: "UltraTech Weather Plus",
    premium_best_for: "Hydrophobic Roof Slabs & Damp-Proof Foundations"
  },
  {
    id: "cement-bharathi",
    slug: "bharathi-cement",
    name: "Bharathi Cement",
    tier: "tier1",
    manufacturer: "Bharathi Cement Corp. (Vicat Group)",
    origin_region: "Kadapa & Yerraguntla, AP",
    tagline:
      "French Vicat-engineered high-fineness cement trusted across Telangana & AP for fast shuttering release.",
    monogram: "BC",
    accent_from: "#b91c1c",
    accent_to: "#7f1d1d",
    bag_accent: "#ef4444",
    badge_text: "Vicat French Tech",
    base_opc53_price_inr: 340,
    premium_name: "Bharathi Ultrafast",
    premium_best_for: "Rapid Early-Strength Columns & Slabs"
  },
  {
    id: "cement-ramco",
    slug: "ramco-cement",
    name: "Ramco Cement",
    tier: "tier1",
    manufacturer: "The Ramco Cements Ltd.",
    origin_region: "Jaggayyapeta & Kolimigundla, AP",
    tagline:
      "Precision particle-size distribution cement renowned for crack-free plastering and coastal sulfate resistance.",
    monogram: "RC",
    accent_from: "#d97706",
    accent_to: "#9a3412",
    bag_accent: "#f59e0b",
    badge_text: "Supergrade / Supercrete",
    base_opc53_price_inr: 335,
    premium_name: "Ramco Supercrete",
    premium_best_for: "High-Rise RCC & Coastal Exposure"
  },
  {
    id: "cement-acc",
    slug: "acc-cement",
    name: "ACC Cement",
    tier: "tier1",
    manufacturer: "ACC Limited (Adani Cement)",
    origin_region: "Mancherial & Wadi Depots",
    tagline:
      "Heritage structural reliability featuring ACC Suraksha Power and ACC Gold Water Shield.",
    monogram: "AC",
    accent_from: "#dc2626",
    accent_to: "#1e293b",
    bag_accent: "#f87171",
    badge_text: "Gold Water Shield",
    base_opc53_price_inr: 345,
    premium_name: "ACC Gold Water Shield",
    premium_best_for: "Water-Repellent Slabs, Sumps & Basements"
  },
  {
    id: "cement-ambuja",
    slug: "ambuja-cement",
    name: "Ambuja Cement",
    tier: "tier1",
    manufacturer: "Ambuja Cements Ltd.",
    origin_region: "Hyderabad & Coastal AP Depots",
    tagline:
      "Giant Compressive Strength formula with Ambuja Kawach water-repellent technology.",
    monogram: "AM",
    accent_from: "#b45309",
    accent_to: "#451a03",
    bag_accent: "#fbbf24",
    badge_text: "Kawach Waterproof",
    base_opc53_price_inr: 343,
    premium_name: "Ambuja Kawach",
    premium_best_for: "Leak-Proof Roofs & Monsoon Protection"
  },
  {
    id: "cement-dalmia",
    slug: "dalmia-cement",
    name: "Dalmia Cement",
    tier: "tier1",
    manufacturer: "Dalmia Bharat Cement Ltd.",
    origin_region: "Kadapa & Ariyalur Plants",
    tagline:
      "High-durability concrete specialist featuring Dalmia DSP (Dhalai Expert) for dense slabs.",
    monogram: "DC",
    accent_from: "#1d4ed8",
    accent_to: "#0f172a",
    bag_accent: "#3b82f6",
    badge_text: "DSP Dhalai Expert",
    base_opc53_price_inr: 333,
    premium_name: "Dalmia DSP",
    premium_best_for: "High-Density Roof Slab Casting"
  },

  // Popular Regional & Value Brands — TS & AP (8)
  {
    id: "cement-maha",
    slug: "maha-cement",
    name: "Maha Cement",
    tier: "regional",
    manufacturer: "My Home Industries Pvt. Ltd.",
    origin_region: "Mellacheruvu (Suryapet) & Visakhapatnam",
    tagline:
      "Telangana & AP's leading regional powerhouse engineered for superior early strength and low heat of hydration.",
    monogram: "MC",
    accent_from: "#eab308",
    accent_to: "#713f12",
    bag_accent: "#fde047",
    badge_text: "TS/AP Best Seller",
    base_opc53_price_inr: 310,
    premium_name: "Maha HD Solid",
    premium_best_for: "Heavy Columns & High-Build Masonry"
  },
  {
    id: "cement-nagarjuna",
    slug: "nagarjuna-cement",
    name: "Nagarjuna Cement (NCL)",
    tier: "regional",
    manufacturer: "NCL Industries Ltd.",
    origin_region: "Mattapalli, Suryapet (Telangana)",
    tagline:
      "Trusted Nalgonda/Suryapet clinker cement delivering consistent 53-grade setting at unbeatable project value.",
    monogram: "NC",
    accent_from: "#0369a1",
    accent_to: "#1e293b",
    bag_accent: "#38bdf8",
    badge_text: "NCL Value Leader",
    base_opc53_price_inr: 300
  },
  {
    id: "cement-priya",
    slug: "priya-cement",
    name: "Priya Cement",
    tier: "regional",
    manufacturer: "Rain Cements Ltd.",
    origin_region: "Kodad (TS) & Kurnool (AP)",
    tagline:
      "High-fineness Rain Cements formulation favored by Telangana masons for smooth trowel workability.",
    monogram: "PC",
    accent_from: "#b45309",
    accent_to: "#78350f",
    bag_accent: "#f59e0b",
    badge_text: "High Workability",
    base_opc53_price_inr: 305
  },
  {
    id: "cement-penna",
    slug: "penna-cement",
    name: "Penna Cement",
    tier: "regional",
    manufacturer: "Penna Cement Industries Ltd.",
    origin_region: "Tandur (TS) & Tadipatri / Boyareddypalli (AP)",
    tagline:
      "Integrated Telangana & Rayalaseema plants delivering fresh-dispatch OPC 53, PPC & Suraksha blends.",
    monogram: "PN",
    accent_from: "#2563eb",
    accent_to: "#1e3a8a",
    bag_accent: "#60a5fa",
    badge_text: "Tandur Fresh Batch",
    base_opc53_price_inr: 307,
    premium_name: "Penna Suraksha",
    premium_best_for: "Moisture-Resistant Masonry & RCC"
  },
  {
    id: "cement-zuari",
    slug: "zuari-cement",
    name: "Zuari Cement",
    tier: "regional",
    manufacturer: "Zuari Cement (Heidelberg Materials)",
    origin_region: "Yerraguntla (AP) & Sitapuram (TS)",
    tagline:
      "Heidelberg Materials precision cement known for uniform grey tone and durable structural bonding.",
    monogram: "ZC",
    accent_from: "#0d9488",
    accent_to: "#115e59",
    bag_accent: "#2dd4bf",
    badge_text: "Heidelberg Tech",
    base_opc53_price_inr: 315,
    premium_name: "Zuari Power Plus",
    premium_best_for: "Heavy RCC & Water-Retaining Structures"
  },
  {
    id: "cement-kcp",
    slug: "kcp-cement",
    name: "KCP Cement",
    tier: "regional",
    manufacturer: "The KCP Limited",
    origin_region: "Macherla & Muktyala, Andhra Pradesh",
    tagline:
      "Iconic Krishna-belt limestone cement built for Coastal & Central AP residential and commercial slabs.",
    monogram: "KC",
    accent_from: "#ca8a04",
    accent_to: "#854d0e",
    bag_accent: "#facc15",
    badge_text: "Macherla Clinker",
    base_opc53_price_inr: 313
  },
  {
    id: "cement-coromandel",
    slug: "coromandel-king",
    name: "Coromandel King",
    tier: "regional",
    manufacturer: "The India Cements Ltd.",
    origin_region: "Vishnupuram (TS) & Chilamakur / Yerraguntla (AP)",
    tagline:
      "South India's iconic Coromandel King brand built for dense concrete compaction and lasting strength.",
    monogram: "CK",
    accent_from: "#dc2626",
    accent_to: "#991b1b",
    bag_accent: "#f87171",
    badge_text: "India Cements",
    base_opc53_price_inr: 317,
    premium_name: "Coromandel Super Power",
    premium_best_for: "High-Load Columns & Coastal Foundations"
  },
  {
    id: "cement-sagar",
    slug: "sagar-cement",
    name: "Sagar Cement",
    tier: "regional",
    manufacturer: "Sagar Cements Ltd.",
    origin_region: "Mattampally (TS) & Gudipadu (AP)",
    tagline:
      "Consistent low-alkali clinker cement from Nalgonda & Kurnool plants with rapid 24-hour depot dispatch.",
    monogram: "SC",
    accent_from: "#475569",
    accent_to: "#0f172a",
    bag_accent: "#94a3b8",
    badge_text: "Fast Depot Dispatch",
    base_opc53_price_inr: 303
  }
] as const;

function getDefaultFreshBatchDateIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 12);
  return d.toISOString().slice(0, 10);
}

export const CEMENT_MASTER_BRANDS: readonly CementBrandCatalogItem[] =
  MASTER_CEMENT_SEEDS.map((seed) => {
    const variants = buildCementVariantsForBrand({
      brandSlug: seed.slug,
      baseOpc53PriceInr: seed.base_opc53_price_inr,
      premiumName: seed.premium_name,
      premiumBestFor: seed.premium_best_for,
      includePremium: Boolean(seed.premium_name),
      includePsc: seed.include_psc !== false
    });
    const startingBag = Math.min(
      ...variants.map((v) => v.base_price_per_bag_inr)
    );
    const availableGrades = Array.from(new Set(variants.map((v) => v.grade)));
    const bisCodes = Array.from(new Set(variants.map((v) => v.is_code)));

    return {
      id: seed.id,
      slug: seed.slug,
      name: seed.name,
      tier: seed.tier,
      manufacturer: seed.manufacturer,
      origin_region: seed.origin_region,
      tagline: seed.tagline,
      monogram: seed.monogram,
      accent_from: seed.accent_from,
      accent_to: seed.accent_to,
      bag_accent: seed.bag_accent,
      badge_text: seed.badge_text,
      available_grades: availableGrades,
      bis_codes: bisCodes,
      starting_price_per_bag_inr: startingBag,
      starting_price_per_ton_inr: startingBag * CEMENT_BAGS_PER_TON,
      moq_bags: 10,
      is_fresh_stock: true,
      freshness_days: 12,
      batch_date: getDefaultFreshBatchDateIso(),
      gst_percent: CEMENT_DEFAULT_GST_PERCENT,
      unloading: {
        mode: "included",
        charge_per_bag_inr: 0,
        upper_floor_extra_per_bag_inr: 4
      },
      bulk_slabs: defaultCementBulkSlabs(),
      variants,
      has_live_seller_listing: false,
      delivery_eta: "Same day / Next morning"
    };
  });

export function findMasterCementBrandBySlug(
  slug: string
): CementBrandCatalogItem | undefined {
  const normalized = slug.trim().toLowerCase();
  return CEMENT_MASTER_BRANDS.find((b) => b.slug === normalized);
}

// ─── Utility & Calculator Functions ───────────────────────────────────────────

export function bagsToTons(bags: number): number {
  if (!Number.isFinite(bags) || bags <= 0) return 0;
  return Number((bags / CEMENT_BAGS_PER_TON).toFixed(2));
}

export function tonsToBags(tons: number): number {
  if (!Number.isFinite(tons) || tons <= 0) return 0;
  return Math.max(0, Math.round(tons * CEMENT_BAGS_PER_TON));
}

export function getBatchAgeDays(batchDateIso?: string, now: Date = new Date()): number {
  if (!batchDateIso) return 15;
  const parsed = new Date(batchDateIso);
  if (Number.isNaN(parsed.getTime())) return 15;
  const diffMs = now.getTime() - parsed.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function isBatchDateFresh(batchDateIso?: string, now: Date = new Date()): boolean {
  if (!batchDateIso) return true;
  const parsed = new Date(batchDateIso);
  if (Number.isNaN(parsed.getTime())) return false;
  const diffDays = getBatchAgeDays(batchDateIso, now);
  return diffDays <= CEMENT_FRESHNESS_DAYS_LIMIT;
}

export function brandMatchesStageFilter(
  brand: Pick<CementBrandCatalogItem, "variants">,
  stage: CementStageFilter
): boolean {
  if (stage === "all") return true;
  return brand.variants.some(
    (v) => v.is_active !== false && v.stage_tags.includes(stage)
  );
}

export function getApplicableCementBulkSlab(
  totalBags: number,
  slabs: readonly CementBulkSlab[]
): CementBulkSlab | null {
  if (totalBags <= 0) return null;
  let best: CementBulkSlab | null = null;
  for (const slab of slabs) {
    if (totalBags >= slab.min_bags) {
      if (!best || slab.discount_per_bag_inr > best.discount_per_bag_inr) {
        best = slab;
      } else if (
        slab.discount_per_bag_inr === best.discount_per_bag_inr &&
        slab.min_bags > best.min_bags
      ) {
        best = slab;
      }
    }
  }
  return best;
}

export function getNextCementBulkSlab(
  totalBags: number,
  slabs: readonly CementBulkSlab[]
): { slab: CementBulkSlab; bagsNeeded: number } | null {
  const candidates = [...slabs]
    .filter((s) => s.min_bags > totalBags && s.discount_per_bag_inr > 0)
    .sort((a, b) => a.min_bags - b.min_bags);
  if (candidates.length === 0) return null;
  return {
    slab: candidates[0],
    bagsNeeded: candidates[0].min_bags - totalBags
  };
}

export function calculateCementUnloadingInr(params: {
  totalBags: number;
  floor: CementUnloadingFloor;
  upperFloorNumber?: number;
  unloading: CementUnloadingConfig;
}): number {
  const bags = Math.max(0, Math.round(params.totalBags));
  if (bags <= 0) return 0;

  const basePerBag =
    params.unloading.mode === "extra"
      ? Math.max(0, params.unloading.charge_per_bag_inr)
      : 0;
  const upperExtra =
    params.floor === "upper"
      ? Math.max(1, params.upperFloorNumber ?? 1) *
        Math.max(0, params.unloading.upper_floor_extra_per_bag_inr)
      : 0;

  return Math.round(bags * (basePerBag + upperExtra));
}

export function recommendCementVehicle(
  totalBags: number
): CementVehicleRecommendation | null {
  const bags = Math.max(0, Math.round(totalBags));
  if (bags <= 0) return null;

  if (bags <= 30) {
    return {
      id: "tata-ace",
      label: "Tata Ace / Auto",
      capacityLabel: "Up to 30 bags / 1.5T",
      tip: "Best for repair work, bathrooms & narrow residential lanes."
    };
  }
  if (bags <= 100) {
    return {
      id: "dcm-mini",
      label: "DCM / Mini Truck",
      capacityLabel: "31 – 100 bags / 5T",
      tip: "Ideal for independent house columns, lintels & plastering lots."
    };
  }
  if (bags <= 240) {
    return {
      id: "6-wheeler",
      label: "6-Wheeler Lorry",
      capacityLabel: "101 – 240 bags / 12T",
      tip: "Standard full-slab casting load for 1,200–2,400 sq.ft RCC roofs."
    };
  }
  return {
    id: "10-wheeler",
    label: "10-Wheeler Heavy Truck",
    capacityLabel: "240+ bags / 16T+",
    tip: "Direct plant/rake bulk load with maximum slab discount."
  };
}

export type CementCalculatorTab = "rcc" | "brickwork" | "plastering";

export interface CementCalculatorInput {
  tab: CementCalculatorTab;
  // RCC Slab / Concrete
  areaSqFt?: number;
  slabThicknessInches?: number;
  volumeCbm?: number;
  concreteGrade?: "M20" | "M25";
  // Brickwork
  wallAreaSqFt?: number;
  wallThickness?: "4.5in" | "9in";
  // Plastering
  plasterAreaSqFt?: number;
  plasterThicknessMm?: "12mm" | "15mm";
}

export interface CementCalculatorResult {
  tab: CementCalculatorTab;
  baseBags: number;
  wastageBags: number;
  recommendedBags: number;
  recommendedTons: number;
  volumeCbm: number;
  recommendedGrade: CementGrade;
  summaryText: string;
}

export function calculateCementBagEstimate(
  input: CementCalculatorInput
): CementCalculatorResult {
  if (input.tab === "rcc") {
    const area = Math.max(0, Number(input.areaSqFt) || 0);
    const thicknessIn = Math.max(0, Number(input.slabThicknessInches) || 5);
    // 1 sq.ft * 1 inch = 0.00236 m³ (1 ft³ = 0.0283168 m³)
    const computedCbm =
      input.volumeCbm && input.volumeCbm > 0
        ? Number(input.volumeCbm)
        : Number((area * (thicknessIn / 12) * 0.0283168).toFixed(2));
    const bagsPerCbm = input.concreteGrade === "M25" ? 11.0 : 8.0;
    const baseBags = computedCbm > 0 ? Math.ceil(computedCbm * bagsPerCbm) : 0;
    const recommendedBags = baseBags > 0 ? Math.ceil(baseBags * 1.05) : 0;

    return {
      tab: "rcc",
      baseBags,
      wastageBags: recommendedBags - baseBags,
      recommendedBags,
      recommendedTons: bagsToTons(recommendedBags),
      volumeCbm: computedCbm,
      recommendedGrade: "OPC 53",
      summaryText: `${
        input.concreteGrade ?? "M20"
      } concrete (${computedCbm.toFixed(2)} m³) @ ${bagsPerCbm} bags/m³ + 5% site buffer`
    };
  }

  if (input.tab === "brickwork") {
    const wallArea = Math.max(0, Number(input.wallAreaSqFt) || 0);
    const factor = input.wallThickness === "4.5in" ? 0.025 : 0.052;
    const baseBags = wallArea > 0 ? Math.ceil(wallArea * factor) : 0;
    const recommendedBags = baseBags > 0 ? Math.ceil(baseBags * 1.05) : 0;

    return {
      tab: "brickwork",
      baseBags,
      wastageBags: recommendedBags - baseBags,
      recommendedBags,
      recommendedTons: bagsToTons(recommendedBags),
      volumeCbm: Number((wallArea * (input.wallThickness === "4.5in" ? 0.0106 : 0.0212)).toFixed(2)),
      recommendedGrade: "PPC",
      summaryText: `${
        input.wallThickness === "4.5in" ? '4.5" Half-Brick' : '9" Full-Brick'
      } 1:6 mortar across ${wallArea} sq.ft + 5% wastage`
    };
  }

  // Plastering
  const plasterArea = Math.max(0, Number(input.plasterAreaSqFt) || 0);
  const factor = input.plasterThicknessMm === "15mm" ? 0.012 : 0.0095;
  const baseBags = plasterArea > 0 ? Math.ceil(plasterArea * factor) : 0;
  const recommendedBags = baseBags > 0 ? Math.ceil(baseBags * 1.05) : 0;

  return {
    tab: "plastering",
    baseBags,
    wastageBags: recommendedBags - baseBags,
    recommendedBags,
    recommendedTons: bagsToTons(recommendedBags),
    volumeCbm: Number(
      (plasterArea * 0.0929 * ((input.plasterThicknessMm === "15mm" ? 15 : 12) / 1000)).toFixed(2)
    ),
    recommendedGrade: "PPC",
    summaryText: `${
      input.plasterThicknessMm === "15mm" ? "15mm External" : "12mm Internal"
    } 1:5 plaster across ${plasterArea} sq.ft + 5% wastage`
  };
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

export const cementBrandTierSchema = z.enum(["tier1", "regional"]);
export const cementGradeSchema = z.enum(["OPC 53", "PPC", "PSC", "Premium"]);
export const cementPackagingSupportSchema = z.enum(["hdpe", "laminated", "both"]);

export const cementVariantInputSchema = z.object({
  grade: cementGradeSchema,
  name: z.string().trim().min(2).max(100),
  isCode: z.string().trim().min(2).max(40),
  bestFor: z.string().trim().min(2).max(140),
  stageTags: z.array(z.enum(["rcc", "brickwork", "waterproof"])).min(1),
  basePricePerBagInr: z.coerce.number().positive().max(10_000),
  laminatedExtraPerBagInr: z.coerce.number().min(0).max(500).default(8),
  packagingSupport: cementPackagingSupportSchema.default("both"),
  defaultPackaging: z.enum(["hdpe", "laminated"]).default("hdpe"),
  stockBags: z.coerce.number().int().min(0).max(1_000_000),
  minOrderBags: z.coerce.number().int().positive().max(10_000).default(1),
  isActive: z.boolean().default(true)
});

export const cementBulkSlabSchema = z.object({
  minBags: z.coerce.number().int().positive().max(100_000),
  maxBags: z.coerce.number().int().positive().max(100_000).nullable().optional(),
  discountPerBagInr: z.coerce.number().min(0).max(500),
  label: z.string().trim().min(2).max(60)
});

export const sellerCementListingSchema = z.object({
  brandSlug: z.string().trim().min(2).max(120),
  brandName: z.string().trim().min(2).max(120),
  tier: cementBrandTierSchema,
  baseBagPriceInr: z.coerce.number().positive().max(10_000),
  gstIncluded: z.boolean().default(true),
  gstPercent: z.coerce.number().min(0).max(28).default(28),
  moqBags: z.coerce.number().int().positive().max(10_000).default(10),
  batchDate: z.string().trim().min(8).max(30),
  unloadingMode: z.enum(["included", "extra"]).default("included"),
  unloadingChargePerBagInr: z.coerce.number().min(0).max(100).default(0),
  upperFloorExtraPerBagInr: z.coerce.number().min(0).max(100).default(4),
  deliveryRadiusKm: z.coerce.number().int().min(1).max(500).default(30),
  description: z.string().trim().max(1000).optional(),
  imageBase64: z.string().optional(),
  suggestedImageUrl: z.string().trim().max(500).optional(),
  bulkSlabs: z.array(cementBulkSlabSchema).max(6).default([]),
  variants: z.array(cementVariantInputSchema).min(1).max(8)
});

export type CementVariantInput = z.infer<typeof cementVariantInputSchema>;
export type CementBulkSlabInput = z.infer<typeof cementBulkSlabSchema>;
export type SellerCementListingInput = z.infer<typeof sellerCementListingSchema>;
