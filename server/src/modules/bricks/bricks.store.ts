import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BRICKS_BREAKAGE_NOTE,
  BRICKS_CATEGORY_SLUG,
  BRICKS_MASTER_CATALOG,
  findMasterBricksItem,
  getBricksSubCategoryInfo,
  type BricksCatalogItem,
  type BricksMetadata,
  type BricksSubCategory,
  type BricksVariant
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { isMissingTmtSchemaError } from "../tmt/tmt.store.js";
import { evaluateProductDeliveryRange } from "../../utils/geo.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BRICKS_FALLBACK_FILE = path.resolve(__dirname, "../../../data/bricks-listings.json");

export interface FallbackBricksListingRecord {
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
  title: string;
  presetSlug?: string;
  imageUrl?: string | null;
  metadata: BricksMetadata;
  variants: BricksVariant[];
  updatedAt: string;
}

const memoryBricksListings = new Map<string, FallbackBricksListingRecord>();

function ensureFallbackDir() {
  const dir = path.dirname(BRICKS_FALLBACK_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadFallbackBricksListings(): FallbackBricksListingRecord[] {
  try {
    if (fs.existsSync(BRICKS_FALLBACK_FILE)) {
      const raw = fs.readFileSync(BRICKS_FALLBACK_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const rec of parsed) {
          if (rec?.listingId) {
            memoryBricksListings.set(rec.listingId, rec as FallbackBricksListingRecord);
          }
        }
      }
    }
  } catch {
    // Ignore file read errors in serverless/read-only environments
  }
  return Array.from(memoryBricksListings.values());
}

export function saveFallbackBricksListing(record: FallbackBricksListingRecord): void {
  memoryBricksListings.set(record.listingId, record);
  try {
    ensureFallbackDir();
    fs.writeFileSync(
      BRICKS_FALLBACK_FILE,
      JSON.stringify(Array.from(memoryBricksListings.values()), null, 2),
      "utf8"
    );
  } catch {
    // Non-fatal in read-only serverless file systems
  }
}

export function getFallbackBricksListingById(
  listingId: string
): FallbackBricksListingRecord | undefined {
  const existing = memoryBricksListings.get(listingId);
  if (existing) return existing;
  const loaded = loadFallbackBricksListings();
  return loaded.find((item) => item.listingId === listingId);
}

function mapLiveRecordToBricksOffer(params: {
  rec: FallbackBricksListingRecord;
  distanceKm: number | null;
}): BricksCatalogItem {
  const { rec, distanceKm } = params;
  const meta = rec.metadata;
  const subInfo = getBricksSubCategoryInfo(meta.sub_category);
  const master = rec.presetSlug
    ? findMasterBricksItem(meta.sub_category, rec.presetSlug)
    : findMasterBricksItem(meta.sub_category, meta.item_slug);

  const activeVariants = (rec.variants ?? meta.variants ?? []).filter(
    (v) => v.is_active !== false
  );
  const finalVariants =
    activeVariants.length > 0
      ? activeVariants
      : master?.variants.map((v) => ({ ...v })) ?? [];

  const startingPiece =
    finalVariants.length > 0
      ? Math.min(...finalVariants.map((v) => v.price_per_piece_inr))
      : master?.starting_price_per_piece_inr ?? 10;
  const startingCbm =
    finalVariants.length > 0
      ? Math.min(...finalVariants.map((v) => v.price_per_cbm_inr))
      : master?.starting_price_per_cbm_inr ?? 4500;

  const monogram =
    master?.monogram ??
    meta.origin_or_brand
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");

  return {
    id: master?.id ?? `bricks-live-${rec.listingId}`,
    sub_category: meta.sub_category,
    category_slug: meta.sub_category,
    slug: master?.slug ?? meta.item_slug,
    name: rec.title || master?.name || meta.origin_or_brand,
    telugu_subtitle: master?.telugu_subtitle ?? subInfo.teluguTitle,
    origin_or_brand: meta.origin_or_brand,
    origin_region: master?.origin_region ?? `${rec.storeCity}, ${rec.storeState}`,
    tagline:
      master?.tagline ??
      `${meta.origin_or_brand} ${subInfo.name} (${meta.is_code}) supplied by ${rec.storeName}`,
    is_code: meta.is_code || subInfo.isCode,
    compressive_strength_mpa:
      meta.compressive_strength_mpa || master?.compressive_strength_mpa || "7.5 MPa",
    water_absorption: master?.water_absorption ?? "< 15%",
    dry_density_kg_m3: master?.dry_density_kg_m3 ?? "1,850 kg/m³",
    quick_spec_pill:
      master?.quick_spec_pill ??
      (meta.sub_category === "aac-blocks"
        ? "600 × 200 mm | Lightweight"
        : meta.sub_category === "concrete-blocks"
        ? '16" × 8" × 4"/6"/8" | Heavy Duty'
        : '9" × 4" × 3" | High Strength'),
    badge_text: meta.kiln_mark || master?.badge_text || "Verified Yard Rate",
    monogram: monogram || "BR",
    accent_from: master?.accent_from ?? "#b91c1c",
    accent_to: master?.accent_to ?? "#1e293b",
    starting_price_per_piece_inr: startingPiece,
    starting_price_per_cbm_inr: startingCbm,
    moq: meta.moq,
    moq_unit: meta.moq_unit,
    moq_label: `MOQ: ${meta.moq.toLocaleString("en-IN")} ${meta.moq_unit}`,
    gst_percent: meta.gst_percent,
    show_breakage_note: Boolean(meta.breakage_allowance_note) || subInfo.showBreakageNote,
    supports_cbm_toggle: subInfo.supportsCbmToggle,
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

export function resolveBricksListingMetadata(sp: {
  id: string;
  product?: { category?: { slug?: string } | null; tmtMetadata?: any } | null;
}): BricksMetadata | null {
  const rawMeta = (sp.product as any)?.tmtMetadata as (BricksMetadata & { _kind?: string }) | null | undefined;
  const catSlug = sp.product?.category?.slug;
  if (rawMeta?._kind === "bricks" || (catSlug === BRICKS_CATEGORY_SLUG && rawMeta?.sub_category)) {
    return rawMeta;
  }
  return getFallbackBricksListingById(sp.id)?.metadata ?? null;
}

export function decrementBricksMetadataStock(
  meta: BricksMetadata,
  variantQtys: Map<string, number>
): BricksMetadata {
  return {
    ...meta,
    variants: (meta.variants ?? []).map((v) => {
      const dec = variantQtys.get(v.id) ?? 0;
      if (dec <= 0) return v;
      return { ...v, stock_quantity: Math.max(0, v.stock_quantity - dec) };
    }),
    updated_at: new Date().toISOString()
  };
}

export async function fetchLiveBricksOffers(location?: {
  city?: string;
  latitude?: number;
  longitude?: number;
}): Promise<BricksCatalogItem[]> {
  const offers: BricksCatalogItem[] = [];
  const seenListingIds = new Set<string>();

  try {
    const dbListings = await prisma.storeProduct.findMany({
      where: {
        isActive: true,
        store: {
          isActive: true,
          sellerProfile: { verificationStatus: "APPROVED" }
        },
        product: {
          category: { slug: BRICKS_CATEGORY_SLUG }
        }
      },
      include: {
        store: true,
        product: {
          include: {
            category: true,
            images: { orderBy: { sortOrder: "asc" }, take: 1 }
          }
        }
      },
      orderBy: { updatedAt: "desc" }
    });

    for (const row of dbListings) {
      const fallback = getFallbackBricksListingById(row.id);
      const rawMeta = (row.product as any)?.tmtMetadata as (BricksMetadata & { _kind?: string }) | null;
      const meta =
        rawMeta && (rawMeta._kind === "bricks" || rawMeta.sub_category)
          ? rawMeta
          : fallback?.metadata;
      if (!meta?.sub_category || !meta?.item_slug) continue;

      const range = evaluateProductDeliveryRange({
        customerLat: location?.latitude,
        customerLng: location?.longitude,
        customerCity: location?.city,
        storeLat: row.store.latitude != null ? Number(row.store.latitude) : null,
        storeLng: row.store.longitude != null ? Number(row.store.longitude) : null,
        storeCity: row.store.city,
        productRadiusKm: (row as any).deliveryRadiusKm,
        storeRadiusKm: row.store.serviceRadiusKm
      });

      if (
        location?.latitude !== undefined &&
        location?.longitude !== undefined &&
        !range.isDeliverable
      ) {
        continue;
      }

      seenListingIds.add(row.id);
      const rec: FallbackBricksListingRecord = {
        listingId: row.id,
        productId: row.product.id,
        sellerProfileId: row.store.sellerProfileId,
        storeId: row.store.id,
        storeName: row.store.name,
        storeCity: row.store.city,
        storeState: row.store.state,
        storeLat: row.store.latitude != null ? Number(row.store.latitude) : null,
        storeLng: row.store.longitude != null ? Number(row.store.longitude) : null,
        storeRadiusKm: row.store.serviceRadiusKm ?? 25,
        deliveryRadiusKm: (row as any).deliveryRadiusKm ?? row.store.serviceRadiusKm ?? 25,
        isActive: row.isActive,
        title: row.product.name,
        presetSlug: fallback?.presetSlug,
        imageUrl: row.product.images?.[0]?.url || fallback?.imageUrl || null,
        metadata: meta,
        variants: meta.variants ?? fallback?.variants ?? [],
        updatedAt: row.updatedAt.toISOString()
      };
      offers.push(mapLiveRecordToBricksOffer({ rec, distanceKm: range.distanceKm }));
    }
  } catch (err) {
    if (!isMissingTmtSchemaError(err)) {
      // Fallback gracefully when DB is offline in local dev / tests
    }
  }

  for (const rec of loadFallbackBricksListings()) {
    if (!rec.isActive || seenListingIds.has(rec.listingId)) continue;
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
    offers.push(mapLiveRecordToBricksOffer({ rec, distanceKm: range.distanceKm }));
  }
  return offers;
}

export async function getMergedBricksCatalog(filters?: {
  subCategory?: BricksSubCategory | "all";
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}): Promise<BricksCatalogItem[]> {
  const liveOffers = await fetchLiveBricksOffers({
    city: filters?.city,
    latitude: filters?.latitude,
    longitude: filters?.longitude
  });

  const liveByKey = new Map<string, BricksCatalogItem[]>();
  for (const offer of liveOffers) {
    const key = `${offer.category_slug}__${offer.slug}`;
    const existing = liveByKey.get(key) ?? [];
    existing.push(offer);
    liveByKey.set(key, existing);
  }

  const merged: BricksCatalogItem[] = [];
  const usedKeys = new Set<string>();

  for (const master of BRICKS_MASTER_CATALOG) {
    const key = `${master.category_slug}__${master.slug}`;
    usedKeys.add(key);
    const matchingLive = liveByKey.get(key) ?? [];
    if (matchingLive.length > 0) {
      const preferred = [...matchingLive].sort((a, b) => {
        const distA = a.distance_km ?? Number.POSITIVE_INFINITY;
        const distB = b.distance_km ?? Number.POSITIVE_INFINITY;
        if (distA !== distB) return distA - distB;
        return a.starting_price_per_piece_inr - b.starting_price_per_piece_inr;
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

  for (const [key, offers] of liveByKey.entries()) {
    if (usedKeys.has(key) || offers.length === 0) continue;
    merged.push(offers[0]);
  }

  const qLower = filters?.q?.trim().toLowerCase() ?? "";

  return merged.filter((item) => {
    if (
      filters?.subCategory &&
      filters.subCategory !== "all" &&
      item.sub_category !== filters.subCategory
    ) {
      return false;
    }
    if (qLower) {
      const hay = `${item.name} ${item.telugu_subtitle} ${item.origin_or_brand} ${item.origin_region} ${item.is_code} ${item.quick_spec_pill}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });
}

export async function getBricksItemDetail(
  categorySlug: string,
  itemSlug: string,
  location?: {
    city?: string;
    latitude?: number;
    longitude?: number;
  }
): Promise<{ item: BricksCatalogItem; offers: BricksCatalogItem[] } | null> {
  const normalizedCat = categorySlug.trim().toLowerCase();
  const normalizedSlug = itemSlug.trim().toLowerCase();

  const liveOffers = await fetchLiveBricksOffers(location);
  const matchingOffers = liveOffers.filter(
    (o) =>
      (o.category_slug === normalizedCat && o.slug === normalizedSlug) ||
      o.slug === normalizedSlug
  );

  const master = findMasterBricksItem(normalizedCat, normalizedSlug);
  if (!master && matchingOffers.length === 0) {
    return null;
  }

  if (matchingOffers.length > 0) {
    const preferred = [...matchingOffers].sort((a, b) => {
      const distA = a.distance_km ?? Number.POSITIVE_INFINITY;
      const distB = b.distance_km ?? Number.POSITIVE_INFINITY;
      if (distA !== distB) return distA - distB;
      return a.starting_price_per_piece_inr - b.starting_price_per_piece_inr;
    })[0];

    return {
      item: {
        ...preferred,
        show_breakage_note:
          preferred.show_breakage_note ||
          preferred.sub_category === "red-clay-bricks" ||
          preferred.sub_category === "fly-ash-bricks"
      },
      offers: matchingOffers
    };
  }

  return {
    item: {
      ...master!,
      variants: master!.variants.map((v) => ({ ...v })),
      bulk_slabs: master!.bulk_slabs.map((s) => ({ ...s })),
      unloading: {
        ...master!.unloading,
        note:
          master!.unloading.note ??
          (master!.show_breakage_note ? BRICKS_BREAKAGE_NOTE : undefined)
      }
    },
    offers: []
  };
}
