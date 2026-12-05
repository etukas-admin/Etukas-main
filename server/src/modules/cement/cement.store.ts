import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  brandMatchesStageFilter,
  CEMENT_BAGS_PER_TON,
  CEMENT_MASTER_BRANDS,
  findMasterCementBrandBySlug,
  getBatchAgeDays,
  isBatchDateFresh,
  type CementBrandCatalogItem,
  type CementBrandTier,
  type CementMetadata,
  type CementStageFilter,
  type CementVariant
} from "@etukas/shared";
import { evaluateProductDeliveryRange } from "../../utils/geo.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CEMENT_FALLBACK_FILE = path.resolve(__dirname, "../../../data/cement-listings.json");

export interface FallbackCementListingRecord {
  listingId: string;
  productId: string;
  sellerProfileId: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  storeState: string;
  storeLat: number | null;
  storeLng: number | null;
  storeRadiusKm: number;
  deliveryRadiusKm: number;
  isActive: boolean;
  imageUrl?: string | null;
  metadata: CementMetadata;
  variants: CementVariant[];
  updatedAt: string;
}

const memoryCementListings = new Map<string, FallbackCementListingRecord>();

function ensureFallbackDir() {
  const dir = path.dirname(CEMENT_FALLBACK_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadFallbackCementListings(): FallbackCementListingRecord[] {
  try {
    if (fs.existsSync(CEMENT_FALLBACK_FILE)) {
      const raw = fs.readFileSync(CEMENT_FALLBACK_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const rec of parsed) {
          if (rec?.listingId) {
            memoryCementListings.set(rec.listingId, rec as FallbackCementListingRecord);
          }
        }
      }
    }
  } catch {
    // Ignore file read errors in serverless environments
  }
  return Array.from(memoryCementListings.values());
}

export function saveFallbackCementListing(record: FallbackCementListingRecord): void {
  memoryCementListings.set(record.listingId, record);
  try {
    ensureFallbackDir();
    fs.writeFileSync(
      CEMENT_FALLBACK_FILE,
      JSON.stringify(Array.from(memoryCementListings.values()), null, 2),
      "utf8"
    );
  } catch {
    // Non-fatal in read-only serverless file systems
  }
}

export function getFallbackCementListingById(
  listingId: string
): FallbackCementListingRecord | undefined {
  const existing = memoryCementListings.get(listingId);
  if (existing) return existing;
  const loaded = loadFallbackCementListings();
  return loaded.find((item) => item.listingId === listingId);
}

function mapLiveRecordToCementOffer(params: {
  rec: FallbackCementListingRecord;
  distanceKm: number | null;
}): CementBrandCatalogItem {
  const { rec, distanceKm } = params;
  const meta = rec.metadata;
  const master = findMasterCementBrandBySlug(meta.brand_slug);

  const activeVariants = (rec.variants ?? meta.variants ?? []).filter(
    (v) => v.is_active !== false
  );
  const finalVariants =
    activeVariants.length > 0
      ? activeVariants
      : master?.variants.map((v) => ({ ...v })) ?? [];

  const startingBag =
    finalVariants.length > 0
      ? Math.min(...finalVariants.map((v) => v.base_price_per_bag_inr))
      : meta.base_bag_price_inr;

  const monogram =
    master?.monogram ??
    meta.brand_name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");

  const isFresh = isBatchDateFresh(meta.batch_date);
  const ageDays = getBatchAgeDays(meta.batch_date);

  return {
    id: master?.id ?? `cement-live-${meta.brand_slug}`,
    slug: meta.brand_slug,
    name: meta.brand_name || master?.name || "Cement",
    tier: meta.tier ?? master?.tier ?? "regional",
    manufacturer: master?.manufacturer ?? `${meta.brand_name} Ltd.`,
    origin_region: master?.origin_region ?? `${rec.storeCity}, ${rec.storeState}`,
    tagline:
      master?.tagline ??
      `${meta.brand_name} BIS certified 50 kg cement bags supplied by ${rec.storeName}`,
    monogram: monogram || "CM",
    accent_from: master?.accent_from ?? "#C52228",
    accent_to: master?.accent_to ?? "#1e293b",
    bag_accent: master?.bag_accent ?? "#facc15",
    badge_text: master?.badge_text ?? "Verified Depot Rate",
    available_grades: Array.from(new Set(finalVariants.map((v) => v.grade))),
    bis_codes: Array.from(new Set(finalVariants.map((v) => v.is_code))),
    starting_price_per_bag_inr: startingBag,
    starting_price_per_ton_inr: startingBag * CEMENT_BAGS_PER_TON,
    moq_bags: meta.moq_bags ?? 10,
    is_fresh_stock: isFresh,
    freshness_days: ageDays,
    batch_date: meta.batch_date,
    gst_percent: meta.gst_percent,
    unloading: meta.unloading,
    bulk_slabs: meta.bulk_slabs,
    variants: finalVariants,
    image_url: rec.imageUrl ?? undefined,
    store_product_id: rec.listingId,
    store_id: rec.storeId,
    store_name: rec.storeName,
    store_city: rec.storeCity,
    distance_km: distanceKm,
    delivery_eta: "Same day / Next morning",
    has_live_seller_listing: true,
    updated_at: rec.updatedAt
  };
}

export async function fetchLiveCementOffers(location?: {
  city?: string;
  latitude?: number;
  longitude?: number;
}): Promise<CementBrandCatalogItem[]> {
  const offers: CementBrandCatalogItem[] = [];
  for (const rec of loadFallbackCementListings()) {
    if (!rec.isActive) continue;
    const range = evaluateProductDeliveryRange({
      customerLat: location?.latitude,
      customerLng: location?.longitude,
      customerCity: location?.city,
      storeLat: rec.storeLat,
      storeLng: rec.storeLng,
      storeCity: rec.storeCity,
      productRadiusKm: rec.deliveryRadiusKm,
      storeRadiusKm: rec.storeRadiusKm
    });
    if (
      location?.latitude !== undefined &&
      location?.longitude !== undefined &&
      !range.isDeliverable
    ) {
      continue;
    }
    offers.push(mapLiveRecordToCementOffer({ rec, distanceKm: range.distanceKm }));
  }
  return offers;
}

export async function getMergedCementBrands(filters?: {
  tier?: CementBrandTier | "all";
  stage?: CementStageFilter;
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}): Promise<CementBrandCatalogItem[]> {
  const liveOffers = await fetchLiveCementOffers({
    city: filters?.city,
    latitude: filters?.latitude,
    longitude: filters?.longitude
  });

  const liveBySlug = new Map<string, CementBrandCatalogItem[]>();
  for (const offer of liveOffers) {
    const existing = liveBySlug.get(offer.slug) ?? [];
    existing.push(offer);
    liveBySlug.set(offer.slug, existing);
  }

  const merged: CementBrandCatalogItem[] = [];
  const usedSlugs = new Set<string>();

  for (const master of CEMENT_MASTER_BRANDS) {
    usedSlugs.add(master.slug);
    const matchingLive = liveBySlug.get(master.slug) ?? [];
    if (matchingLive.length > 0) {
      const preferred = [...matchingLive].sort((a, b) => {
        const distA = a.distance_km ?? Number.POSITIVE_INFINITY;
        const distB = b.distance_km ?? Number.POSITIVE_INFINITY;
        if (distA !== distB) return distA - distB;
        return a.starting_price_per_bag_inr - b.starting_price_per_bag_inr;
      })[0];
      merged.push(preferred);
    } else {
      merged.push({
        ...master,
        variants: master.variants.map((v) => ({ ...v })),
        bulk_slabs: master.bulk_slabs.map((s) => ({ ...s })),
        unloading: { ...master.unloading }
      });
    }
  }

  for (const [slug, offers] of liveBySlug.entries()) {
    if (usedSlugs.has(slug) || offers.length === 0) continue;
    merged.push(offers[0]);
  }

  const qLower = filters?.q?.trim().toLowerCase() ?? "";
  const stage: CementStageFilter = filters?.stage ?? "all";

  return merged.filter((brand) => {
    if (filters?.tier && filters.tier !== "all" && brand.tier !== filters.tier) {
      return false;
    }
    if (!brandMatchesStageFilter(brand, stage)) {
      return false;
    }
    if (qLower) {
      const hay = `${brand.name} ${brand.manufacturer} ${brand.origin_region} ${brand.available_grades.join(" ")} ${brand.variants.map((v) => v.name).join(" ")}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });
}

export async function getCementBrandDetail(
  brandSlug: string,
  location?: {
    city?: string;
    latitude?: number;
    longitude?: number;
  }
): Promise<{ brand: CementBrandCatalogItem; offers: CementBrandCatalogItem[] } | null> {
  const normalizedSlug = brandSlug.trim().toLowerCase();
  const liveOffers = await fetchLiveCementOffers(location);
  const matchingOffers = liveOffers.filter((o) => o.slug === normalizedSlug);
  const master = findMasterCementBrandBySlug(normalizedSlug);

  if (!master && matchingOffers.length === 0) {
    return null;
  }

  if (matchingOffers.length > 0) {
    const preferred = [...matchingOffers].sort((a, b) => {
      const distA = a.distance_km ?? Number.POSITIVE_INFINITY;
      const distB = b.distance_km ?? Number.POSITIVE_INFINITY;
      if (distA !== distB) return distA - distB;
      return a.starting_price_per_bag_inr - b.starting_price_per_bag_inr;
    })[0];

    return {
      brand: preferred,
      offers: matchingOffers
    };
  }

  return {
    brand: {
      ...master!,
      variants: master!.variants.map((v) => ({ ...v })),
      bulk_slabs: master!.bulk_slabs.map((s) => ({ ...s })),
      unloading: { ...master!.unloading }
    },
    offers: []
  };
}
