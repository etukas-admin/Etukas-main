import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AGGREGATES_CATEGORY_SLUG,
  buildAggregateQualityBadges,
  getAggregateSizeBadge,
  type AggregateCrushingType,
  type AggregateMetadata,
  type AggregatePricingUnit,
  type AggregateSize
} from "@etukas/shared";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AGGREGATE_LISTINGS_FALLBACK_FILE = path.resolve(
  __dirname,
  "../../../data/aggregate-listings.json"
);

export interface FallbackAggregateListingRecord {
  listingId: string;
  productId: string;
  sellerProfileId: string;
  storeId: string;
  title: string;
  description: string;
  priceMinor: number;
  deliveryRadiusKm: number;
  isActive: boolean;
  metadata: AggregateMetadata;
  updatedAt: string;
}

const memoryAggregateListings = new Map<string, FallbackAggregateListingRecord>();

function ensureDataDir(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function writeJsonSafe(filePath: string, data: unknown) {
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return;
  }
  try {
    ensureDataDir(filePath);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // Non-fatal in read-only serverless file systems
  }
}

function readJsonArraySafe<T>(filePath: string): T[] {
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch {
    // Ignore file read errors
  }
  return [];
}

export function isMissingAggregatesSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  if (code === "P2021" || code === "P2022") return true;
  const msg = String((error as { message?: string }).message ?? "").toLowerCase();
  return (
    msg.includes("aggregate_size") ||
    msg.includes("crushing_type") ||
    msg.includes("pricing_unit") ||
    msg.includes("vehicle_load_pricing") ||
    msg.includes("transit_pass_included") ||
    msg.includes("aggregate_attributes") ||
    msg.includes("crusher_or_mdl_license")
  );
}

export function saveFallbackAggregateListing(
  record: FallbackAggregateListingRecord
): void {
  memoryAggregateListings.set(record.listingId, record);
  writeJsonSafe(
    AGGREGATE_LISTINGS_FALLBACK_FILE,
    Array.from(memoryAggregateListings.values())
  );
}

export function getFallbackAggregateListingById(
  listingId: string
): FallbackAggregateListingRecord | undefined {
  const existing = memoryAggregateListings.get(listingId);
  if (existing) return existing;
  for (const item of readJsonArraySafe<FallbackAggregateListingRecord>(
    AGGREGATE_LISTINGS_FALLBACK_FILE
  )) {
    if (item?.listingId) {
      memoryAggregateListings.set(item.listingId, item);
    }
  }
  return memoryAggregateListings.get(listingId);
}

export function resolveAggregateListingMetadata(sp: {
  id: string;
  priceMinor?: number;
  minOrderQuantity?: number;
  deliveryRadiusKm?: number;
  isActive?: boolean;
  product?: {
    unit?: string;
    category?: { slug?: string } | null;
    aggregateSize?: string | null;
    crushingType?: string | null;
    pricingUnit?: string | null;
    vehicleLoadPricing?: unknown;
    transitPassIncluded?: boolean | null;
    aggregateAttributes?: unknown;
    tmtMetadata?: unknown;
  } | null;
}): AggregateMetadata | null {
  const direct = sp.product?.aggregateAttributes as
    | (AggregateMetadata & { _kind?: string })
    | null
    | undefined;
  if (direct && (direct._kind === "aggregates" || direct.aggregate_size)) {
    return direct;
  }

  if (sp.product?.aggregateSize) {
    const size = sp.product.aggregateSize as AggregateSize;
    const crushing = (sp.product.crushingType ||
      "vsi_cubical") as AggregateCrushingType;
    const pricingUnit = (sp.product.pricingUnit ||
      "tonne") as AggregatePricingUnit;
    return {
      _kind: "aggregates",
      aggregate_size: size,
      size_badge: getAggregateSizeBadge(size),
      crushing_type: crushing,
      is_383_compliant: true,
      quality_badges: buildAggregateQualityBadges(crushing, true),
      pricing_unit: pricingUnit,
      base_price_inr: sp.priceMinor ? Math.round(sp.priceMinor / 100) : 0,
      vehicle_load_pricing:
        (sp.product
          .vehicleLoadPricing as AggregateMetadata["vehicle_load_pricing"]) ??
        {},
      transport_charge_mode: "included",
      transport_rate_per_km_inr: 0,
      delivery_radius_km: sp.deliveryRadiusKm ?? 30,
      moq_value: sp.minOrderQuantity ?? 1,
      moq_unit: sp.product.unit || "Tonnes",
      transit_pass_included: Boolean(sp.product.transitPassIncluded),
      in_stock: sp.isActive !== false
    };
  }

  const meta = sp.product?.tmtMetadata as
    | (AggregateMetadata & { _kind?: string })
    | null
    | undefined;
  const catSlug = sp.product?.category?.slug;
  if (
    meta &&
    (meta._kind === "aggregates" ||
      (catSlug === AGGREGATES_CATEGORY_SLUG && meta.aggregate_size))
  ) {
    return meta;
  }

  return getFallbackAggregateListingById(sp.id)?.metadata ?? null;
}
