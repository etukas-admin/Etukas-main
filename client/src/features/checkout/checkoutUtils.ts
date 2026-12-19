import {
  calculateBricksDeliveryChargeInr,
  calculateUnloadingChargeInr,
  getApplicableBulkSlab,
  type BricksBulkSlab,
  type BricksSubCategory,
  type BricksUnloadingConfig
} from "../../types/bricks";
import {
  calculateCementUnloadingInr,
  getApplicableCementBulkSlab,
  type CementBulkSlab,
  type CementPackaging,
  type CementUnloadingConfig,
  type CementUnloadingFloor
} from "../../types/cement";
import { FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";

export const PROTECT_PROMISE_FEE_MINOR = 4900; // ₹49 nominal protection & handling fee
export const FREE_STANDARD_DELIVERY_THRESHOLD_MINOR = 500000; // ₹5,000
export const STANDARD_DELIVERY_FEE_MINOR = 25000; // ₹250

export type BricksBatchPricingMeta = {
  kind: "bricks";
  subCategory: BricksSubCategory;
  basePiecePriceInr: number;
  blocksPerCbm: number;
  moq: number;
  moqUnit: "Bricks" | "CBM" | "Blocks";
  bulkSlabs: BricksBulkSlab[];
  unloading: BricksUnloadingConfig;
  deliveryChargePerBrickPerKmInr?: number;
  distanceKm?: number | null;
};

export type CementBatchPricingMeta = {
  kind: "cement";
  basePricePerBagInr: number;
  laminatedExtraPerBagInr: number;
  packaging: CementPackaging;
  moqBags: number;
  bulkSlabs: CementBulkSlab[];
  unloading: CementUnloadingConfig;
  unloadingFloor: CementUnloadingFloor;
  upperFloorNumber: number;
};

export type CheckoutBatchPricingMeta =
  | BricksBatchPricingMeta
  | CementBatchPricingMeta;

export interface NormalizedCheckoutItem {
  id: string;
  storeProductId?: string;
  variantId?: string;
  variantLabel?: string;
  brandSlug?: string;
  grade?: string;
  plumbingSkuId?: string;
  plumbingFamilyId?: string;
  electricalSkuId?: string;
  electricalFamilyId?: string;
  paintSkuId?: string;
  paintFamilyId?: string;
  shadeCode?: string;
  shadeName?: string;
  shadeConfirmationId?: string;
  selectedVariantOption?: string;
  partnerId?: string;
  leadTimeHours?: number;
  packaging?: CementPackaging;
  includeUnloading?: boolean;
  unloadingFloor?: CementUnloadingFloor;
  upperFloorNumber?: number;
  productName: string;
  unit: string;
  quantity: number;
  priceMinor: number;
  originalPriceMinor: number;
  discountMinor: number;
  imageUrl: string;
  category: string;
  storeId: string;
  storeName: string;
  deliveryEta?: string;
  minOrderQuantity: number;
  stockQuantity?: number;
  rating?: number;
  reviewCount?: number;
  nonReturnable?: boolean;
  _batchPricing?: CheckoutBatchPricingMeta;
}

export interface CategoryQualityCheck {
  title: string;
  details: string[];
  tone: "neutral" | "amber" | "blue";
}

export interface CategoryOrderMeta {
  deliveryLabel: string;
  deliverySubtext?: string;
  qualityCheck: CategoryQualityCheck | null;
}

export interface CheckoutPricingResult {
  effectivePriceByItemId: Map<string, number>;
  canDecrementByItemId: Map<string, boolean>;
  canIncrementByItemId: Map<string, boolean>;
  sellingPriceMinor: number;
  discountedPriceMinor: number;
  discountMinor: number;
  protectPromiseFeeMinor: number;
  bricksDeliveryTotalMinor: number;
  standardDeliveryFeeMinor: number;
  deliveryFeeMinor: number;
  unloadingTotalMinor: number;
  totalAmountMinor: number;
  totalSavingsMinor: number;
  nonCustomDeliverySubtotalMinor: number;
}

/**
 * Resolves the real pre-discount unit price in paise from effective selling price
 * and the partner's configured per-unit `discountMinor`.
 * Never fabricates a markup when no partner discount is set.
 */
export function resolveItemUnitOriginalMinor(
  priceMinor: number,
  discountMinor?: number | null
): number {
  const safePrice = Math.max(0, Math.round(Number(priceMinor) || 0));
  const safeDiscount =
    typeof discountMinor === "number" && Number.isFinite(discountMinor) && discountMinor > 0
      ? Math.round(discountMinor)
      : 0;
  return safePrice + safeDiscount;
}

/**
 * Computes integer discount percentage strictly from real original vs effective prices.
 * Returns 0 when there is no real discount.
 */
export function computeDiscountPercent(
  originalMinor: number,
  effectiveMinor: number
): number {
  if (
    !Number.isFinite(originalMinor) ||
    !Number.isFinite(effectiveMinor) ||
    originalMinor <= 0 ||
    effectiveMinor >= originalMinor
  ) {
    return 0;
  }
  return Math.round(((originalMinor - effectiveMinor) / originalMinor) * 100);
}

/**
 * Normalizes any checkout item source (direct Buy Now, cart route state, or DB cart item)
 * while preserving all trade SKU fields and avoiding fabricated original-price markups.
 */
export function normalizeCheckoutItem(raw: any): NormalizedCheckoutItem {
  const storeProduct = raw?.storeProduct;
  const priceMinor = Math.max(
    0,
    Math.round(Number(raw?.priceMinor ?? storeProduct?.priceMinor ?? 0) || 0)
  );
  const rawDiscountMinor = Number(raw?.discountMinor ?? storeProduct?.discountMinor ?? 0);
  const discountMinor =
    Number.isFinite(rawDiscountMinor) && rawDiscountMinor > 0
      ? Math.round(rawDiscountMinor)
      : 0;

  const providedOriginal = Number(raw?.originalPriceMinor);
  const originalPriceMinor =
    Number.isFinite(providedOriginal) && providedOriginal >= priceMinor && providedOriginal > 0
      ? Math.round(providedOriginal)
      : resolveItemUnitOriginalMinor(priceMinor, discountMinor);

  const minOrderQuantity = Math.max(
    1,
    Math.floor(Number(raw?.minOrderQuantity ?? storeProduct?.minOrderQuantity ?? 1) || 1)
  );
  const rawStock = raw?.stockQuantity ?? storeProduct?.stockQuantity;
  const stockQuantity =
    typeof rawStock === "number" && Number.isFinite(rawStock) && rawStock > 0
      ? Math.floor(rawStock)
      : undefined;

  const rawRating = Number(raw?.rating);
  const rawReviewCount = Number(raw?.reviewCount);
  const rating =
    Number.isFinite(rawRating) && rawRating > 0 && rawRating <= 5
      ? rawRating
      : undefined;
  const reviewCount =
    Number.isFinite(rawReviewCount) && rawReviewCount > 0
      ? Math.floor(rawReviewCount)
      : undefined;

  const rawLeadTime = Number(raw?.leadTimeHours);
  const leadTimeHours =
    Number.isFinite(rawLeadTime) && rawLeadTime > 0 ? Math.round(rawLeadTime) : undefined;

  return {
    id: String(raw?.id || `cart-${raw?.storeProductId || storeProduct?.id || Date.now()}`),
    storeProductId: raw?.storeProductId ?? storeProduct?.id,
    variantId: raw?.variantId,
    variantLabel: raw?.variantLabel,
    brandSlug: raw?.brandSlug,
    grade: raw?.grade,
    plumbingSkuId: raw?.plumbingSkuId,
    plumbingFamilyId: raw?.plumbingFamilyId,
    electricalSkuId: raw?.electricalSkuId,
    electricalFamilyId: raw?.electricalFamilyId,
    paintSkuId: raw?.paintSkuId,
    paintFamilyId: raw?.paintFamilyId,
    shadeCode: raw?.shadeCode,
    shadeName: raw?.shadeName,
    shadeConfirmationId: raw?.shadeConfirmationId,
    selectedVariantOption: raw?.selectedVariantOption,
    partnerId: raw?.partnerId,
    leadTimeHours,
    packaging: raw?.packaging as CementPackaging | undefined,
    includeUnloading: raw?.includeUnloading as boolean | undefined,
    unloadingFloor: raw?.unloadingFloor as CementUnloadingFloor | undefined,
    upperFloorNumber: raw?.upperFloorNumber as number | undefined,
    productName: raw?.productName || storeProduct?.product?.name || "Building Material",
    unit: raw?.unit || storeProduct?.product?.unit || "piece",
    quantity: Math.max(1, Math.floor(Number(raw?.quantity) || 1)),
    priceMinor,
    originalPriceMinor,
    discountMinor,
    imageUrl:
      raw?.imageUrl || storeProduct?.product?.images?.[0]?.url || FALLBACK_PRODUCT_IMAGE,
    category:
      raw?.category || storeProduct?.product?.category?.name || "Building Material",
    storeId: raw?.storeId || storeProduct?.store?.id || "",
    storeName:
      raw?.storeName || storeProduct?.store?.name || "Etukas Verified Partner Store",
    deliveryEta: raw?.deliveryEta || storeProduct?.deliveryEta || undefined,
    minOrderQuantity,
    stockQuantity,
    rating,
    reviewCount,
    nonReturnable:
      typeof raw?.nonReturnable === "boolean"
        ? raw.nonReturnable
        : Boolean(raw?.shadeCode || raw?.shadeConfirmationId),
    _batchPricing: raw?._batchPricing as CheckoutBatchPricingMeta | undefined
  };
}

/**
 * Authoritative client-side pricing calculator mirroring server order allocation rules.
 */
export function computeCheckoutPricing(
  items: NormalizedCheckoutItem[]
): CheckoutPricingResult {
  const groupBySp = new Map<string, NormalizedCheckoutItem[]>();
  for (const it of items) {
    if (!it.storeProductId || !it._batchPricing) continue;
    const list = groupBySp.get(it.storeProductId) ?? [];
    list.push(it);
    groupBySp.set(it.storeProductId, list);
  }

  const effectivePriceByItemId = new Map<string, number>();
  const canDecrementByItemId = new Map<string, boolean>();
  const canIncrementByItemId = new Map<string, boolean>();
  let unloadingTotalMinor = 0;
  let bricksDeliveryTotalMinor = 0;
  const customDeliveryItemIds = new Set<string>();

  for (const [, group] of groupBySp.entries()) {
    const sampleMeta = group[0]._batchPricing;
    if (sampleMeta?.kind === "bricks") {
      const totalPieces = group.reduce((s, x) => s + x.quantity, 0);
      const totalCbm = Number(
        group
          .reduce(
            (s, x) =>
              s +
              x.quantity /
                Math.max(
                  1,
                  x._batchPricing?.kind === "bricks"
                    ? x._batchPricing.blocksPerCbm || 450
                    : 450
                ),
            0
          )
          .toFixed(2)
      );
      const slab = getApplicableBulkSlab({
        totalPieces,
        totalCbm,
        slabs: sampleMeta.bulkSlabs ?? []
      });
      const factor = slab ? 1 - slab.discount_percent / 100 : 1;

      for (const it of group) {
        const pieceRate =
          it._batchPricing?.kind === "bricks"
            ? it._batchPricing.basePiecePriceInr
            : it.originalPriceMinor / 100;
        effectivePriceByItemId.set(
          it.id,
          Math.max(1, Math.round(pieceRate * factor * 100))
        );
        const candidateQty = it.quantity - 1;
        const nextTotalPieces = totalPieces - 1;
        const nextTotalCbm = Number(
          group
            .reduce(
              (s, x) =>
                s +
                (x.id === it.id ? candidateQty : x.quantity) /
                  Math.max(
                    1,
                    x._batchPricing?.kind === "bricks"
                      ? x._batchPricing.blocksPerCbm || 450
                      : 450
                  ),
              0
            )
            .toFixed(2)
        );
        const moqOk =
          sampleMeta.moqUnit === "CBM"
            ? nextTotalCbm + 0.001 >= sampleMeta.moq
            : nextTotalPieces >= sampleMeta.moq;
        canDecrementByItemId.set(it.id, candidateQty >= 1 && moqOk);
      }

      if (
        group.some((x) => x.includeUnloading !== false) &&
        sampleMeta.unloading?.mode === "extra"
      ) {
        unloadingTotalMinor +=
          calculateUnloadingChargeInr({
            totalPieces,
            totalCbm,
            subCategory: sampleMeta.subCategory,
            unloading: sampleMeta.unloading
          }) * 100;
      }

      const customBricksDeliveryInr = calculateBricksDeliveryChargeInr({
        totalPieces,
        distanceKm: sampleMeta.distanceKm,
        ratePerBrickPerKmInr: sampleMeta.deliveryChargePerBrickPerKmInr
      });
      if (customBricksDeliveryInr > 0) {
        bricksDeliveryTotalMinor += Math.round(customBricksDeliveryInr * 100);
        for (const it of group) {
          customDeliveryItemIds.add(it.id);
        }
      }
    } else if (sampleMeta?.kind === "cement") {
      const totalBags = group.reduce((s, x) => s + x.quantity, 0);
      const slab = getApplicableCementBulkSlab(totalBags, sampleMeta.bulkSlabs ?? []);
      const slabDiscount = slab?.discount_per_bag_inr ?? 0;

      for (const it of group) {
        if (it._batchPricing?.kind === "cement") {
          const m = it._batchPricing;
          const bagInr = Math.max(
            1,
            m.basePricePerBagInr +
              (m.packaging === "laminated" ? m.laminatedExtraPerBagInr : 0) -
              slabDiscount
          );
          effectivePriceByItemId.set(it.id, Math.round(bagInr * 100));
        }
        const candidateQty = it.quantity - 1;
        canDecrementByItemId.set(
          it.id,
          candidateQty >= 1 && totalBags - 1 >= sampleMeta.moqBags
        );
      }

      unloadingTotalMinor +=
        calculateCementUnloadingInr({
          totalBags,
          floor: sampleMeta.unloadingFloor,
          upperFloorNumber: sampleMeta.upperFloorNumber,
          unloading: sampleMeta.unloading
        }) * 100;
    }
  }

  for (const it of items) {
    if (!canDecrementByItemId.has(it.id)) {
      canDecrementByItemId.set(it.id, it.quantity > it.minOrderQuantity);
    }
    canIncrementByItemId.set(
      it.id,
      it.stockQuantity === undefined ? true : it.quantity < it.stockQuantity
    );
  }

  const sellingPriceMinor = items.reduce((sum, it) => {
    const unitEffective = effectivePriceByItemId.get(it.id) ?? it.priceMinor;
    const unitOriginal = Math.max(it.originalPriceMinor, unitEffective);
    return sum + unitOriginal * it.quantity;
  }, 0);
  const discountedPriceMinor = items.reduce((sum, it) => {
    const unitPrice = effectivePriceByItemId.get(it.id) ?? it.priceMinor;
    return sum + unitPrice * it.quantity;
  }, 0);
  const nonCustomDeliverySubtotalMinor = items.reduce((sum, it) => {
    if (customDeliveryItemIds.has(it.id)) return sum;
    const unitPrice = effectivePriceByItemId.get(it.id) ?? it.priceMinor;
    return sum + unitPrice * it.quantity;
  }, 0);

  const discountMinor = Math.max(0, sellingPriceMinor - discountedPriceMinor);
  const standardDeliveryFeeMinor =
    nonCustomDeliverySubtotalMinor > 0
      ? nonCustomDeliverySubtotalMinor > FREE_STANDARD_DELIVERY_THRESHOLD_MINOR
        ? 0
        : STANDARD_DELIVERY_FEE_MINOR
      : 0;
  const deliveryFeeMinor = bricksDeliveryTotalMinor + standardDeliveryFeeMinor;
  const protectPromiseFeeMinor = items.length > 0 ? PROTECT_PROMISE_FEE_MINOR : 0;
  const totalAmountMinor =
    discountedPriceMinor +
    unloadingTotalMinor +
    protectPromiseFeeMinor +
    deliveryFeeMinor;

  return {
    effectivePriceByItemId,
    canDecrementByItemId,
    canIncrementByItemId,
    sellingPriceMinor,
    discountedPriceMinor,
    discountMinor,
    protectPromiseFeeMinor,
    bricksDeliveryTotalMinor,
    standardDeliveryFeeMinor,
    deliveryFeeMinor,
    unloadingTotalMinor,
    totalAmountMinor,
    totalSavingsMinor: discountMinor,
    nonCustomDeliverySubtotalMinor
  };
}

/**
 * Returns dynamic, category-specific delivery expectations and quality/verification notes.
 * Returns `qualityCheck: null` for generic products so we never display misleading boilerplate.
 */
export function getCategoryOrderMeta(item: NormalizedCheckoutItem): CategoryOrderMeta {
  const cat = `${item.category} ${item.productName}`.toLowerCase();

  let deliveryLabel = item.deliveryEta
    ? `Estimated delivery: ${item.deliveryEta}`
    : "Dispatch confirmed by partner after order acceptance";
  let deliverySubtext: string | undefined;

  if (item.leadTimeHours && item.leadTimeHours > 0) {
    deliveryLabel = `Dispatched in ~${item.leadTimeHours} hrs (partner-sourced item)`;
    deliverySubtext = "Store confirms exact unloading slot over phone before dispatch.";
  }

  // Paints / Putty / Waterproofing
  if (
    item.paintSkuId ||
    item.paintFamilyId ||
    item.shadeCode ||
    item.shadeConfirmationId ||
    cat.includes("paint") ||
    cat.includes("putty") ||
    cat.includes("waterproof") ||
    cat.includes("primer")
  ) {
    if (item.shadeCode || item.shadeConfirmationId || item.nonReturnable) {
      return {
        deliveryLabel:
          item.leadTimeHours && item.leadTimeHours > 0
            ? deliveryLabel
            : item.deliveryEta
            ? `Estimated delivery: ${item.deliveryEta}`
            : "Mixed & dispatched after dealer confirmation",
        deliverySubtext: deliverySubtext || "Verify shade code before mixing begins.",
        qualityCheck: {
          title: "Custom-Tinted Shade Policy (Non-Returnable)",
          tone: "amber",
          details: [
            item.shadeCode
              ? `Selected shade code: ${item.shadeCode}${item.shadeName ? ` (${item.shadeName})` : ""}.`
              : "Custom-tinted shades are machine-mixed to order.",
            "Custom-tinted cans cannot be cancelled or returned once mixing starts.",
            "Check lid seal and shade label on delivery before signing receipt."
          ]
        }
      };
    }
    return {
      deliveryLabel,
      deliverySubtext,
      qualityCheck: {
        title: "Sealed Factory Pack & Batch Check",
        tone: "blue",
        details: [
          "Inspect intact factory lid seal and manufacturer batch code at delivery.",
          "Verify bucket/bag pack size matches your order before unloading."
        ]
      }
    };
  }

  // TMT Bars / Steel
  if (
    cat.includes("tmt") ||
    cat.includes("steel") ||
    cat.includes("rebar") ||
    cat.includes("iron bar")
  ) {
    return {
      deliveryLabel:
        item.deliveryEta
          ? `Estimated delivery: ${item.deliveryEta}`
          : "Dispatch coordinated by steel yard after confirmation",
      deliverySubtext: "Direct vehicle unloading at accessible road-front site.",
      qualityCheck: {
        title: "Weighbridge & Mill Seal Verification",
        tone: "blue",
        details: [
          "Confirm brand embossing, diameter, and grade (e.g. Fe 500D / Fe 550D) on bars.",
          "Cross-check weighbridge slip against billed bundle count before unloading."
        ]
      }
    };
  }

  // Bricks & Blocks
  if (
    item._batchPricing?.kind === "bricks" ||
    cat.includes("brick") ||
    cat.includes("aac") ||
    cat.includes("block")
  ) {
    return {
      deliveryLabel:
        item.deliveryEta
          ? `Estimated delivery: ${item.deliveryEta}`
          : "Kiln/yard dispatch slot confirmed after order acceptance",
      deliverySubtext: "Keep unloading space clear for tractor/tipper access.",
      qualityCheck: {
        title: "Count & Breakage Check at Site",
        tone: "neutral",
        details: [
          "Verify approximate load count and brick/block dimensions upon arrival.",
          "Normal transport breakage allowance applies; note major damage before signing."
        ]
      }
    };
  }

  // Cement
  if (item._batchPricing?.kind === "cement" || cat.includes("cement")) {
    return {
      deliveryLabel:
        item.deliveryEta
          ? `Estimated delivery: ${item.deliveryEta}`
          : "Depot dispatch confirmed by partner after acceptance",
      deliverySubtext: "Store bags in a dry, elevated area away from moisture.",
      qualityCheck: {
        title: "Manufacturing Week & Bag Seal Check",
        tone: "blue",
        details: [
          "Check week/year printed on bag to ensure fresh stock.",
          "Inspect stitched/laminated bags for moisture lumps or tears before unloading."
        ]
      }
    };
  }

  // Sand & Aggregates
  if (
    cat.includes("sand") ||
    cat.includes("aggregate") ||
    cat.includes("gravel") ||
    cat.includes("jelly") ||
    cat.includes("stone")
  ) {
    return {
      deliveryLabel:
        item.deliveryEta
          ? `Estimated delivery: ${item.deliveryEta}`
          : "Tipper/load dispatch confirmed after order acceptance",
      deliverySubtext: "Ensure tipper clearance and dumping point are marked.",
      qualityCheck: {
        title: "Load Volume & Grade Check",
        tone: "neutral",
        details: [
          "Visually confirm material grade/size and moisture level before tipping.",
          "Verify vehicle load measurement against your booked load size."
        ]
      }
    };
  }

  // Tiles & Marbles
  if (cat.includes("tile") || cat.includes("marble") || cat.includes("granite")) {
    return {
      deliveryLabel,
      deliverySubtext: "Keep boxes stacked flat on a level surface.",
      qualityCheck: {
        title: "Shade Lot & Box Integrity Check",
        tone: "blue",
        details: [
          "Verify all boxes share matching batch/shade lot numbers before laying.",
          "Count sealed boxes and report cracked outer cartons immediately at delivery."
        ]
      }
    };
  }

  // Plumbing & Electricals
  if (
    item.plumbingSkuId ||
    item.plumbingFamilyId ||
    item.electricalSkuId ||
    item.electricalFamilyId ||
    cat.includes("plumbing") ||
    cat.includes("pipe") ||
    cat.includes("electrical") ||
    cat.includes("wire") ||
    cat.includes("switch")
  ) {
    return {
      deliveryLabel,
      deliverySubtext,
      qualityCheck: {
        title: "Brand Seal & Spec Verification",
        tone: "neutral",
        details: [
          "Verify ISI/BIS mark, size/rating label, and sealed coil or pack count.",
          "Confirm selected color/option matches your site requirement before opening."
        ]
      }
    };
  }

  return {
    deliveryLabel,
    deliverySubtext,
    qualityCheck: null
  };
}

export function isValidGstin(value: string): boolean {
  return /^[0-9A-Z]{15}$/.test(value.trim().toUpperCase());
}

export const PENDING_CHECKOUT_STORAGE_KEY = "etukas_pending_checkout_v1";
export const PENDING_CHECKOUT_TTL_MS = 30 * 60 * 1000;

export interface PendingCheckoutPayload {
  directItem?: NormalizedCheckoutItem;
  cartItems?: NormalizedCheckoutItem[];
  hasTmtItems?: boolean;
  hasBricksItems?: boolean;
  hasCementItems?: boolean;
  hasPlumbingItems?: boolean;
  hasElectricalItems?: boolean;
  hasPaintItems?: boolean;
  initialNotes?: string;
  savedAt: number;
}

function getSafeSessionStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || typeof window.sessionStorage === "undefined") {
      return null;
    }
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export function savePendingCheckout(
  payload: Omit<PendingCheckoutPayload, "savedAt">
): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    const record: PendingCheckoutPayload = {
      ...payload,
      savedAt: Date.now()
    };
    storage.setItem(PENDING_CHECKOUT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota or serialization errors safely
  }
}

export function readPendingCheckout(
  nowMs: number = Date.now()
): PendingCheckoutPayload | null {
  const storage = getSafeSessionStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PENDING_CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingCheckoutPayload>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt) ||
      nowMs - parsed.savedAt > PENDING_CHECKOUT_TTL_MS ||
      nowMs < parsed.savedAt - 60_000
    ) {
      storage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
      return null;
    }
    return parsed as PendingCheckoutPayload;
  } catch {
    try {
      storage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}

export function clearPendingCheckout(): void {
  const storage = getSafeSessionStorage();
  if (!storage) return;
  try {
    storage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
  } catch {
    // Ignore cleanup errors
  }
}

export function sanitizeReturnTo(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return null;
  }
  return trimmed;
}
