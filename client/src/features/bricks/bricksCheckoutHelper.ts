import type { StoreProduct } from "../../services/api";
import type {
  BricksMetadata,
  BricksSubCategory,
  BricksVariant
} from "../../types/bricks";
import type { DeliveryAddress } from "../location/locationStore";

function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(6371 * c * 10) / 10;
}

/**
 * Extracts BricksMetadata from a StoreProduct returned by `/products`, `/cart`, or `/products/:id`.
 */
export function resolveBricksMetaFromStoreProduct(
  storeProduct: StoreProduct
): BricksMetadata | null {
  const direct = storeProduct.product.bricksMetadata;
  if (direct && direct.sub_category) return direct;
  const raw = storeProduct.product.tmtMetadata as
    | (BricksMetadata & { _kind?: string })
    | undefined;
  if (raw && (raw._kind === "bricks" || raw.sub_category)) return raw;
  return null;
}

/**
 * Infers the normalized BricksSubCategory for filtering/matching store products.
 */
export function resolveBricksSubCategory(
  storeProduct: StoreProduct
): BricksSubCategory {
  const meta = resolveBricksMetaFromStoreProduct(storeProduct);
  if (meta?.sub_category) return meta.sub_category;
  const text = `${storeProduct.product.name} ${storeProduct.product.slug || ""}`.toLowerCase();
  if (text.includes("aac")) return "aac-blocks";
  if (text.includes("fly ash") || text.includes("fly-ash") || text.includes("flyash")) {
    return "fly-ash-bricks";
  }
  if (text.includes("cement brick") || text.includes("cement-brick")) return "cement-bricks";
  if (
    text.includes("concrete") ||
    text.includes("solid block") ||
    text.includes("hollow")
  ) {
    return "concrete-blocks";
  }
  return "red-clay-bricks";
}

/**
 * Picks the active variant matching `priceMinor` (or cheapest active variant)
 * for standard Home-Page / Bricks-Page `/product/:id` ordering without explicit variant selection.
 */
export function resolveDefaultBricksVariant(
  bricksMeta: BricksMetadata,
  priceMinor: number
): BricksVariant | undefined {
  const active = (bricksMeta.variants ?? []).filter((v) => v.is_active !== false);
  if (active.length === 0) return bricksMeta.variants?.[0];
  return (
    active.find((v) => Math.round(v.price_per_piece_inr * 100) === priceMinor) ??
    [...active].sort((a, b) => a.price_per_piece_inr - b.price_per_piece_inr)[0]
  );
}

/**
 * Builds checkout metadata fields (`variantId`, `variantLabel`, `_batchPricing`)
 * for bricks listings ordered via Buy Now or standard Add to Cart so Checkout
 * displays accurate MOQ, bulk slabs, unloading fees, and per-brick distance delivery charges.
 */
export function buildBricksCheckoutFields(
  storeProduct: StoreProduct,
  selectedAddress?: Partial<DeliveryAddress> | null
) {
  const bricksMeta = resolveBricksMetaFromStoreProduct(storeProduct);
  if (!bricksMeta) return {};

  const defaultVariant = resolveDefaultBricksVariant(
    bricksMeta,
    storeProduct.priceMinor
  );
  const storeLat = storeProduct.store.latitude;
  const storeLng = storeProduct.store.longitude;
  const addrLat = selectedAddress?.latitude;
  const addrLng = selectedAddress?.longitude;
  const distanceKm =
    storeProduct.distanceKm != null
      ? storeProduct.distanceKm
      : typeof addrLat === "number" &&
          typeof addrLng === "number" &&
          typeof storeLat === "number" &&
          typeof storeLng === "number"
        ? haversineDistanceKm(addrLat, addrLng, storeLat, storeLng)
        : null;

  return {
    variantId: defaultVariant?.id,
    variantLabel: defaultVariant?.label,
    _batchPricing: {
      kind: "bricks" as const,
      subCategory: bricksMeta.sub_category,
      basePiecePriceInr: storeProduct.priceMinor / 100,
      blocksPerCbm: defaultVariant?.blocks_per_cbm || 450,
      moq: Math.max(1, storeProduct.minOrderQuantity || bricksMeta.moq || 1),
      moqUnit:
        storeProduct.minOrderQuantity && storeProduct.minOrderQuantity > 1
          ? bricksMeta.moq_unit
          : "Bricks",
      bulkSlabs: bricksMeta.bulk_slabs ?? [],
      unloading: bricksMeta.unloading ?? {
        mode: "included" as const,
        charge_per_1000_bricks_inr: 0
      },
      deliveryChargePerBrickPerKmInr: Number(
        bricksMeta.delivery_charge_per_brick_per_km_inr ?? 0
      ),
      distanceKm
    }
  };
}
