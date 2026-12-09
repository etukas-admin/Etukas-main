import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BRICKS_CATEGORY_SLUG,
  defaultBulkSlabsForSubCategory,
  getBricksSubCategoryInfo,
  type BricksCatalogItem,
  type BricksMetadata,
  type BricksSubCategory,
  type BricksVariant
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { isMissingTmtSchemaError } from "../tmt/tmt.store.js";
import {
  evaluateProductDeliveryRange,
  selectDynamicRadiusListings
} from "../../utils/geo.js";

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
  productSlug?: string;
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

function getSubCategoryVisualAccent(subCategory: BricksSubCategory): {
  from: string;
  to: string;
  quickSpec: string;
  waterAbsorption: string;
  dryDensity: string;
} {
  switch (subCategory) {
    case "fly-ash-bricks":
      return {
        from: "#475569",
        to: "#1e293b",
        quickSpec: '9" × 4" × 3" | High Strength',
        waterAbsorption: "< 12%",
        dryDensity: "1,850 kg/m³"
      };
    case "aac-blocks":
      return {
        from: "#0369a1",
        to: "#0f172a",
        quickSpec: "600 × 200 mm | Lightweight",
        waterAbsorption: "Low Capillary",
        dryDensity: "550 – 650 kg/m³"
      };
    case "cement-bricks":
      return {
        from: "#64748b",
        to: "#334155",
        quickSpec: '9" × 4" × 3" | Solid Cement',
        waterAbsorption: "< 10%",
        dryDensity: "2,000 kg/m³"
      };
    case "concrete-blocks":
      return {
        from: "#52525b",
        to: "#27272a",
        quickSpec: '16" × 8" × 4"/6"/8" | Heavy Duty',
        waterAbsorption: "< 10%",
        dryDensity: "1,950 kg/m³"
      };
    case "red-clay-bricks":
    default:
      return {
        from: "#b91c1c",
        to: "#7f1d1d",
        quickSpec: '9" × 4" × 3" | Kiln Fired',
        waterAbsorption: "< 15%",
        dryDensity: "1,850 kg/m³"
      };
  }
}

function inferBricksSubCategoryFromName(name: string): BricksSubCategory {
  const lower = name.toLowerCase();
  if (lower.includes("aac")) return "aac-blocks";
  if (lower.includes("fly ash") || lower.includes("fly-ash") || lower.includes("flyash")) {
    return "fly-ash-bricks";
  }
  if (lower.includes("cement brick")) return "cement-bricks";
  if (lower.includes("concrete") || lower.includes("hollow") || lower.includes("solid block")) {
    return "concrete-blocks";
  }
  return "red-clay-bricks";
}

function buildSynthesizedBricksMetadata(row: any): BricksMetadata {
  const name = String(row.product?.name || "Bricks Listing");
  const subCategory = inferBricksSubCategoryFromName(name);
  const subInfo = getBricksSubCategoryInfo(subCategory);
  const unitPriceInr = Math.max(1, Math.round((Number(row.priceMinor || 900) / 100) * 100) / 100);
  const isBlock = subCategory === "aac-blocks" || subCategory === "concrete-blocks";
  const blocksPerCbm = subCategory === "aac-blocks" ? 55.5 : isBlock ? 83.3 : 450;
  const pricePerCbmInr =
    subCategory === "aac-blocks"
      ? Math.max(100, Math.round(unitPriceInr * blocksPerCbm))
      : Math.round(unitPriceInr * blocksPerCbm);
  const itemSlug = String(row.product?.slug || row.id);

  const variant: BricksVariant = {
    id: `${row.productId || row.id}-standard`,
    label: subCategory === "aac-blocks" ? '6" (150 mm)' : isBlock ? '6" (150 mm)' : '9" × 4" × 3" (Standard Size)',
    short_label: subCategory === "aac-blocks" || isBlock ? '6" (150mm)' : '9" × 4" × 3"',
    dimensions_label: subCategory === "aac-blocks" ? "600 × 200 × 150 mm" : isBlock ? '16" × 8" × 6"' : "228 × 101 × 76 mm",
    thickness_mm: subCategory === "aac-blocks" || isBlock ? 150 : 101,
    blocks_per_cbm: blocksPerCbm,
    weight_per_piece_kg: subCategory === "aac-blocks" ? 11.7 : isBlock ? 18.5 : 3.1,
    price_per_piece_inr: unitPriceInr,
    price_per_cbm_inr: pricePerCbmInr,
    common_use: "General Masonry",
    stock_quantity: Math.max(0, Number(row.stockQuantity ?? 0)),
    min_order_quantity: Math.max(1, Number(row.minOrderQuantity ?? 1)),
    is_active: true
  };

  return {
    sub_category: subCategory,
    item_slug: itemSlug,
    origin_or_brand: String(row.product?.brand || row.store?.name || "Partner Yard"),
    area_name: row.store?.city ? String(row.store.city) : undefined,
    is_code: subInfo.isCode,
    compressive_strength_mpa: isBlock ? "4.0 – 5.0 MPa" : "7.5 MPa",
    pricing_unit: subInfo.defaultPricingUnit,
    gst_percent: subCategory === "red-clay-bricks" ? 12 : 18,
    gst_included: true,
    moq: Math.max(1, Number(row.minOrderQuantity ?? subInfo.defaultMoq)),
    moq_unit: subInfo.defaultMoqUnit,
    unloading: { mode: "included", charge_per_1000_bricks_inr: 0 },
    delivery_charge_per_brick_per_km_inr: 0,
    bulk_slabs: defaultBulkSlabsForSubCategory(subCategory),
    variants: [variant],
    updated_at: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString()
  };
}

function mapLiveRecordToBricksOffer(params: {
  rec: FallbackBricksListingRecord;
  distanceKm: number | null;
}): BricksCatalogItem {
  const { rec, distanceKm } = params;
  const meta = rec.metadata;
  const subInfo = getBricksSubCategoryInfo(meta.sub_category);
  const accent = getSubCategoryVisualAccent(meta.sub_category);

  const activeVariants = (rec.variants ?? meta.variants ?? []).filter(
    (v) => v.is_active !== false
  );

  const startingPiece =
    activeVariants.length > 0
      ? Math.min(...activeVariants.map((v) => v.price_per_piece_inr))
      : 10;
  const startingCbm =
    activeVariants.length > 0
      ? Math.min(...activeVariants.map((v) => v.price_per_cbm_inr))
      : 4500;

  const monogram =
    meta.origin_or_brand
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "BR";

  const areaClean = meta.area_name?.trim();
  const cityClean = rec.storeCity?.trim();
  const originRegion =
    areaClean && cityClean && areaClean.toLowerCase() !== cityClean.toLowerCase()
      ? `${areaClean}, ${cityClean}`
      : areaClean || (cityClean ? `${cityClean}${rec.storeState ? `, ${rec.storeState}` : ""}` : "Local Yard");

  const resolvedSlug = rec.productSlug || meta.item_slug || rec.listingId;

  return {
    id: rec.listingId,
    sub_category: meta.sub_category,
    category_slug: meta.sub_category,
    slug: resolvedSlug,
    product_slug: rec.productSlug || meta.item_slug,
    name: rec.title || meta.origin_or_brand,
    origin_or_brand: meta.origin_or_brand,
    origin_region: originRegion,
    area_name: areaClean || undefined,
    tagline: `${meta.origin_or_brand} ${subInfo.name} (${meta.is_code || subInfo.isCode}) supplied by ${rec.storeName}`,
    is_code: meta.is_code || subInfo.isCode,
    compressive_strength_mpa: meta.compressive_strength_mpa || "7.5 MPa",
    water_absorption: accent.waterAbsorption,
    dry_density_kg_m3: accent.dryDensity,
    quick_spec_pill: accent.quickSpec,
    badge_text: meta.kiln_mark || "Verified Yard Rate",
    monogram,
    accent_from: accent.from,
    accent_to: accent.to,
    starting_price_per_piece_inr: startingPiece,
    starting_price_per_cbm_inr: startingCbm,
    moq: meta.moq,
    moq_unit: meta.moq_unit,
    moq_label: `MOQ: ${meta.moq.toLocaleString("en-IN")} ${meta.moq_unit}`,
    gst_percent: meta.gst_percent,
    show_breakage_note: Boolean(meta.breakage_allowance_note) || subInfo.showBreakageNote,
    supports_cbm_toggle: subInfo.supportsCbmToggle,
    unloading: meta.unloading,
    delivery_charge_per_brick_per_km_inr: Math.max(
      0,
      Number(meta.delivery_charge_per_brick_per_km_inr ?? 0) || 0
    ),
    delivery_radius_km: rec.deliveryRadiusKm,
    bulk_slabs: meta.bulk_slabs,
    variants: activeVariants,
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
          : fallback?.metadata ?? buildSynthesizedBricksMetadata(row);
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

      const firstImg = row.product.images?.[0];
      const resolvedImageUrl = firstImg
        ? firstImg.url && firstImg.url.trim() !== ""
          ? firstImg.url
          : `/api/v1/products/${firstImg.productId}/images/${firstImg.id}`
        : fallback?.imageUrl || null;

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
        deliveryRadiusKm: range.deliveryRadiusKm,
        isActive: row.isActive,
        title: row.product.name,
        productSlug: row.product.slug,
        presetSlug: fallback?.presetSlug,
        imageUrl: resolvedImageUrl,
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

export async function getDynamicBricksCatalog(filters?: {
  subCategory?: BricksSubCategory | "all";
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}): Promise<{
  items: BricksCatalogItem[];
  appliedRadiusKm: number | null;
  radiusExpanded: boolean;
  includesLongRangeManufacturers: boolean;
}> {
  const liveOffers = await fetchLiveBricksOffers({
    city: filters?.city,
    latitude: filters?.latitude,
    longitude: filters?.longitude
  });

  const qLower = filters?.q?.trim().toLowerCase() ?? "";

  const filtered = liveOffers.filter((item) => {
    if (
      filters?.subCategory &&
      filters.subCategory !== "all" &&
      item.sub_category !== filters.subCategory
    ) {
      return false;
    }
    if (qLower) {
      const hay = `${item.name} ${item.origin_or_brand} ${item.origin_region} ${item.area_name ?? ""} ${item.store_name ?? ""} ${item.store_city ?? ""} ${item.is_code} ${item.quick_spec_pill}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const hasCoords =
    filters?.latitude !== undefined && filters?.longitude !== undefined;

  const wrapped = filtered.map((offer) => ({
    offer,
    distanceKm: offer.distance_km ?? null,
    deliveryRadiusKm: offer.delivery_radius_km ?? 25
  }));

  const dynamic = selectDynamicRadiusListings(wrapped, hasCoords);

  const sortedItems = [...dynamic.items]
    .sort((a, b) => {
      const distA = a.distanceKm ?? Number.POSITIVE_INFINITY;
      const distB = b.distanceKm ?? Number.POSITIVE_INFINITY;
      if (distA !== distB) return distA - distB;
      return (
        a.offer.starting_price_per_piece_inr -
        b.offer.starting_price_per_piece_inr
      );
    })
    .map((entry) => entry.offer);

  return {
    items: sortedItems,
    appliedRadiusKm: dynamic.appliedRadiusKm,
    radiusExpanded: dynamic.radiusExpanded,
    includesLongRangeManufacturers: dynamic.includesLongRangeManufacturers
  };
}

export async function getMergedBricksCatalog(filters?: {
  subCategory?: BricksSubCategory | "all";
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}): Promise<BricksCatalogItem[]> {
  const result = await getDynamicBricksCatalog(filters);
  return result.items;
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
  const rawSlug = itemSlug.trim();
  const normalizedSlug = rawSlug.toLowerCase();

  const liveOffers = await fetchLiveBricksOffers(location);
  const matchingOffers = liveOffers.filter((o) => {
    const slugMatch =
      o.store_product_id === rawSlug ||
      o.slug.toLowerCase() === normalizedSlug ||
      (o.product_slug?.toLowerCase() === normalizedSlug);
    if (!slugMatch) return false;
    return !normalizedCat || o.category_slug === normalizedCat || o.store_product_id === rawSlug;
  });

  if (matchingOffers.length === 0) {
    return null;
  }

  const sortedOffers = [...matchingOffers].sort((a, b) => {
    const distA = a.distance_km ?? Number.POSITIVE_INFINITY;
    const distB = b.distance_km ?? Number.POSITIVE_INFINITY;
    if (distA !== distB) return distA - distB;
    return a.starting_price_per_piece_inr - b.starting_price_per_piece_inr;
  });

  const preferred = sortedOffers[0];
  return {
    item: {
      ...preferred,
      show_breakage_note:
        preferred.show_breakage_note ||
        preferred.sub_category === "red-clay-bricks" ||
        preferred.sub_category === "fly-ash-bricks" ||
        preferred.sub_category === "cement-bricks"
    },
    offers: sortedOffers
  };
}
