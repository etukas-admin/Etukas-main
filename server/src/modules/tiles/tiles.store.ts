import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  calcTilePricePerBox,
  TILES_MARBLES_CATEGORY_SLUG,
  type TileMarbleMetadata
} from "@etukas/shared";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TILE_MARBLE_LISTINGS_FALLBACK_FILE = path.resolve(
  __dirname,
  "../../../data/tile-marble-listings.json"
);

export interface FallbackTileMarbleListingRecord {
  listingId: string;
  productId: string;
  sellerProfileId: string;
  storeId: string;
  title: string;
  description: string;
  priceMinor: number;
  stockQuantity: number;
  deliveryRadiusKm: number;
  isActive: boolean;
  metadata: TileMarbleMetadata;
  updatedAt: string;
}

const memoryTileMarbleListings = new Map<string, FallbackTileMarbleListingRecord>();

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

export function isMissingTilesSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  if (code === "P2021" || code === "P2022") return true;
  const msg = String((error as { message?: string }).message ?? "").toLowerCase();
  return (
    msg.includes("tile_product_mode") ||
    msg.includes("tile_application") ||
    msg.includes("tile_finish") ||
    msg.includes("tile_size_ft") ||
    msg.includes("tile_concept_group_id") ||
    msg.includes("tile_marble_attributes")
  );
}

export function saveFallbackTileMarbleListing(
  record: FallbackTileMarbleListingRecord
): void {
  memoryTileMarbleListings.set(record.listingId, record);
  writeJsonSafe(
    TILE_MARBLE_LISTINGS_FALLBACK_FILE,
    Array.from(memoryTileMarbleListings.values())
  );
}

export function getFallbackTileMarbleListingById(
  listingId: string
): FallbackTileMarbleListingRecord | undefined {
  const existing = memoryTileMarbleListings.get(listingId);
  if (existing) return existing;
  for (const item of readJsonArraySafe<FallbackTileMarbleListingRecord>(
    TILE_MARBLE_LISTINGS_FALLBACK_FILE
  )) {
    if (item?.listingId) {
      memoryTileMarbleListings.set(item.listingId, item);
    }
  }
  return memoryTileMarbleListings.get(listingId);
}

function resolveImageUrl(
  img: { id: string; productId: string; url: string } | undefined
): string | undefined {
  if (!img) return undefined;
  return img.url && img.url.trim() !== ""
    ? img.url
    : `/api/v1/products/${img.productId}/images/${img.id}`;
}

export function resolveTileMarbleListingMetadata(sp: {
  id: string;
  priceMinor?: number;
  stockQuantity?: number;
  product?: {
    id?: string;
    name?: string;
    brand?: string | null;
    category?: { slug?: string } | null;
    tileProductMode?: string | null;
    tileMarbleAttributes?: unknown;
    tmtMetadata?: unknown;
    images?: Array<{
      id: string;
      productId: string;
      url: string;
      sortOrder: number;
    }>;
  } | null;
}): TileMarbleMetadata | null {
  const direct = sp.product?.tileMarbleAttributes as
    | (TileMarbleMetadata & { _kind?: string })
    | null
    | undefined;
  const tmtMeta = sp.product?.tmtMetadata as
    | (TileMarbleMetadata & { _kind?: string })
    | null
    | undefined;
  const catSlug = sp.product?.category?.slug;

  let resolved: TileMarbleMetadata | null = null;
  if (direct && (direct._kind === "tiles_marbles" || direct.productMode)) {
    resolved = direct;
  } else if (
    tmtMeta &&
    (tmtMeta._kind === "tiles_marbles" ||
      (catSlug === TILES_MARBLES_CATEGORY_SLUG && Boolean(tmtMeta.productMode)))
  ) {
    resolved = tmtMeta;
  } else {
    resolved = getFallbackTileMarbleListingById(sp.id)?.metadata ?? null;
  }

  if (!resolved) return null;

  const sortedImages = [...(sp.product?.images ?? [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );
  const flatFromDb = resolveImageUrl(sortedImages.find((i) => i.sortOrder === 0) ?? sortedImages[0]);
  const roomFromDb = resolveImageUrl(sortedImages.find((i) => i.sortOrder === 1));
  const extraFromDb = sortedImages
    .filter((i) => i.sortOrder >= 2)
    .map((i) => resolveImageUrl(i))
    .filter((u): u is string => Boolean(u));

  const pricePerSqFt = Number(resolved.pricePerSqFt || 0);
  const sqFtPerBox = resolved.sqFtPerBox ? Number(resolved.sqFtPerBox) : undefined;
  const pricePerBox =
    resolved.productMode === "TILE" && sqFtPerBox
      ? resolved.pricePerBox ?? calcTilePricePerBox(pricePerSqFt, sqFtPerBox)
      : resolved.pricePerBox;

  return {
    ...resolved,
    _kind: "tiles_marbles",
    pricePerSqFt,
    ...(sqFtPerBox ? { sqFtPerBox } : {}),
    ...(pricePerBox !== undefined ? { pricePerBox } : {}),
    flatImageUrl: resolved.flatImageUrl || flatFromDb || "",
    roomViewImageUrl:
      resolved.roomViewImageUrl !== undefined
        ? resolved.roomViewImageUrl
        : roomFromDb ?? null,
    extraImages:
      resolved.extraImages && resolved.extraImages.length > 0
        ? resolved.extraImages
        : extraFromDb.length > 0
        ? extraFromDb
        : undefined
  };
}
