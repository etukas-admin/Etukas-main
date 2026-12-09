import { useEffect, useMemo, useState } from "react";
import {
  BRICKS_BREAKAGE_NOTE,
  calculateBricksDeliveryChargeInr,
  calculateUnloadingChargeInr,
  cbmToBrass,
  getApplicableBulkSlab,
  piecesToCbm,
  recommendBricksVehicle,
  type BricksBulkSlab,
  type BricksCatalogItem,
  type BricksCrossSellItem,
  type BricksOrderUom,
  type BricksSubCategory,
  type BricksUnloadingConfig,
  type BricksVariant
} from "../../types/bricks";

export const BRICKS_CART_STORAGE_KEY = "etukas_bricks_cart_batches";
export const BRICKS_CART_CHANGE_EVENT = "etukas_bricks_cart_change";

export interface BricksCartLineItem {
  variantId: string;
  label: string;
  shortLabel: string;
  dimensionsLabel: string;
  blocksPerCbm: number;
  weightPerPieceKg: number;
  pricePerPieceInr: number;
  pricePerCbmInr: number;
  commonUse: string;
  pieces: number;
}

export interface BricksCartAddonItem {
  id: string;
  sku: string;
  name: string;
  unit: string;
  unitPriceInr: number;
  quantity: number;
  categoryLink: string;
  storeProductId?: string;
  variantId?: string;
  variantLabel?: string;
  storeId?: string;
  storeName?: string;
}

export interface BricksResolvedAddonInput extends BricksCrossSellItem {
  quantity: number;
  storeProductId?: string;
  variantId?: string;
  variantLabel?: string;
  storeId?: string;
  storeName?: string;
}

export interface BricksCartBatch {
  id: string;
  subCategory: BricksSubCategory;
  categorySlug: BricksSubCategory;
  itemSlug: string;
  itemName: string;
  teluguSubtitle?: string;
  originOrBrand: string;
  isCode: string;
  compressiveStrengthMpa: string;
  moq: number;
  moqUnit: "Bricks" | "CBM" | "Blocks";
  gstPercent: number;
  showBreakageNote: boolean;
  breakageNote: string;
  unloading: BricksUnloadingConfig;
  deliveryChargePerBrickPerKmInr?: number;
  distanceKm?: number | null;
  bulkSlabs: BricksBulkSlab[];
  uomPreference: BricksOrderUom;
  storeProductId?: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  imageUrl: string;
  lines: BricksCartLineItem[];
  addons: BricksCartAddonItem[];
  updatedAt: string;
}

export function readBricksCartBatches(): BricksCartBatch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BRICKS_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BricksCartBatch[]) : [];
  } catch {
    return [];
  }
}

export function writeBricksCartBatches(batches: BricksCartBatch[]): void {
  if (typeof window === "undefined") return;
  try {
    if (batches.length === 0) {
      window.localStorage.removeItem(BRICKS_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BRICKS_CART_STORAGE_KEY, JSON.stringify(batches));
    }
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(BRICKS_CART_CHANGE_EVENT));
}

export function computeBricksBatchTotals(batch: BricksCartBatch) {
  const totalPieces = batch.lines.reduce((sum, l) => sum + l.pieces, 0);
  const totalCbm = Number(
    batch.lines
      .reduce((sum, l) => sum + l.pieces / Math.max(1, l.blocksPerCbm), 0)
      .toFixed(2)
  );
  const totalBrass = cbmToBrass(totalCbm);
  const totalWeightKg = Number(
    batch.lines
      .reduce((sum, l) => sum + l.pieces * l.weightPerPieceKg, 0)
      .toFixed(1)
  );
  const totalTons = Number((totalWeightKg / 1000).toFixed(2));
  const materialSubtotalInr = Math.round(
    batch.lines.reduce((sum, l) => sum + l.pieces * l.pricePerPieceInr, 0)
  );
  const appliedSlab = getApplicableBulkSlab({
    totalPieces,
    totalCbm,
    slabs: batch.bulkSlabs
  });
  const bulkDiscountInr = appliedSlab
    ? Math.round((materialSubtotalInr * appliedSlab.discount_percent) / 100)
    : 0;
  const netMaterialInr = Math.max(0, materialSubtotalInr - bulkDiscountInr);
  const unloadingChargeInr = calculateUnloadingChargeInr({
    totalPieces,
    totalCbm,
    subCategory: batch.subCategory,
    unloading: batch.unloading
  });
  const deliveryChargeInr = calculateBricksDeliveryChargeInr({
    totalPieces,
    distanceKm: batch.distanceKm,
    ratePerBrickPerKmInr: batch.deliveryChargePerBrickPerKmInr
  });
  const addonsTotalInr = Math.round(
    batch.addons.reduce((sum, a) => sum + a.quantity * a.unitPriceInr, 0)
  );
  const grandTotalInr =
    netMaterialInr + unloadingChargeInr + deliveryChargeInr + addonsTotalInr;
  const grandTotalMinor = Math.round(grandTotalInr * 100);
  const vehicle = recommendBricksVehicle({
    subCategory: batch.subCategory,
    totalPieces,
    totalCbm
  });

  return {
    totalPieces,
    totalCbm,
    totalBrass,
    totalWeightKg,
    totalTons,
    materialSubtotalInr,
    appliedSlab,
    bulkDiscountInr,
    netMaterialInr,
    unloadingChargeInr,
    deliveryChargeInr,
    addonsTotalInr,
    grandTotalInr,
    grandTotalMinor,
    vehicle
  };
}

export function upsertBricksCartBatch(params: {
  item: BricksCatalogItem;
  uomPreference: BricksOrderUom;
  piecesByVariantLabel: Record<string, number>;
  variants: BricksVariant[];
  addons?: BricksResolvedAddonInput[];
}): BricksCartBatch | null {
  const { item, uomPreference, piecesByVariantLabel, variants, addons = [] } = params;
  const selectedLines: BricksCartLineItem[] = [];

  for (const variant of variants) {
    const pieces = Math.max(0, Math.round(piecesByVariantLabel[variant.label] ?? 0));
    if (pieces <= 0) continue;
    selectedLines.push({
      variantId: variant.id,
      label: variant.label,
      shortLabel: variant.short_label,
      dimensionsLabel: variant.dimensions_label,
      blocksPerCbm: variant.blocks_per_cbm,
      weightPerPieceKg: variant.weight_per_piece_kg,
      pricePerPieceInr: variant.price_per_piece_inr,
      pricePerCbmInr: variant.price_per_cbm_inr,
      commonUse: variant.common_use,
      pieces
    });
  }

  if (selectedLines.length === 0) return null;

  const storeId = item.store_id || `bricks-yard-${item.slug}`;
  const batchId = `${item.category_slug}__${item.slug}__${storeId}`;
  const existing = readBricksCartBatches();

  const normalizedAddons: BricksCartAddonItem[] = addons
    .filter((a) => a.quantity > 0)
    .map((a) => ({
      id: a.id,
      sku: a.sku,
      name: a.name,
      unit: a.unit,
      unitPriceInr: a.unitPriceInr,
      quantity: Math.round(a.quantity),
      categoryLink: a.categoryLink,
      storeProductId: a.storeProductId,
      variantId: a.variantId,
      variantLabel: a.variantLabel,
      storeId: a.storeId,
      storeName: a.storeName
    }));

  const nextBatch: BricksCartBatch = {
    id: batchId,
    subCategory: item.sub_category,
    categorySlug: item.category_slug,
    itemSlug: item.slug,
    itemName: item.name,
    originOrBrand: item.origin_or_brand,
    isCode: item.is_code,
    compressiveStrengthMpa: item.compressive_strength_mpa,
    moq: item.moq,
    moqUnit: item.moq_unit,
    gstPercent: item.gst_percent,
    showBreakageNote: item.show_breakage_note,
    breakageNote: item.show_breakage_note ? BRICKS_BREAKAGE_NOTE : "",
    unloading: item.unloading,
    deliveryChargePerBrickPerKmInr: item.delivery_charge_per_brick_per_km_inr ?? 0,
    distanceKm: item.distance_km ?? null,
    bulkSlabs: item.bulk_slabs,
    uomPreference,
    storeProductId: item.store_product_id,
    storeId,
    storeName: item.store_name || `${item.origin_or_brand} Authorized Depot`,
    storeCity: item.store_city || "Hyderabad",
    imageUrl:
      item.image_url && item.image_url !== "/images/pngimages/bricks-blocks.webp"
        ? item.image_url
        : "",
    lines: selectedLines,
    addons: normalizedAddons,
    updatedAt: new Date().toISOString()
  };

  const nextBatches = [...existing.filter((b) => b.id !== batchId), nextBatch];
  writeBricksCartBatches(nextBatches);
  return nextBatch;
}

export function updateBricksBatchLineQuantity(
  batchId: string,
  label: string,
  pieces: number
): void {
  const safeQty = Math.max(0, Math.round(pieces));
  const existing = readBricksCartBatches();
  const next = existing
    .map((batch) => {
      if (batch.id !== batchId) return batch;
      const updatedLines =
        safeQty === 0
          ? batch.lines.filter((l) => l.label !== label)
          : batch.lines.map((l) =>
              l.label === label ? { ...l, pieces: safeQty } : l
            );
      return {
        ...batch,
        lines: updatedLines,
        updatedAt: new Date().toISOString()
      };
    })
    .filter((batch) => batch.lines.length > 0);

  writeBricksCartBatches(next);
}

export function updateBricksBatchAddonQuantity(
  batchId: string,
  addonId: string,
  quantity: number
): void {
  const safeQty = Math.max(0, Math.round(quantity));
  const existing = readBricksCartBatches();
  const next = existing.map((batch) => {
    if (batch.id !== batchId) return batch;
    const updatedAddons =
      safeQty === 0
        ? batch.addons.filter((a) => a.id !== addonId)
        : batch.addons.map((a) =>
            a.id === addonId ? { ...a, quantity: safeQty } : a
          );
    return {
      ...batch,
      addons: updatedAddons,
      updatedAt: new Date().toISOString()
    };
  });
  writeBricksCartBatches(next);
}

export function removeBricksCartBatch(batchId: string): void {
  const existing = readBricksCartBatches();
  writeBricksCartBatches(existing.filter((b) => b.id !== batchId));
}

export function clearBricksCartBatches(): void {
  writeBricksCartBatches([]);
}

export function useBricksCart() {
  const [batches, setBatches] = useState<BricksCartBatch[]>(readBricksCartBatches);

  useEffect(() => {
    const sync = () => setBatches(readBricksCartBatches());
    window.addEventListener(BRICKS_CART_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BRICKS_CART_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const summary = useMemo(() => {
    let totalBatches = batches.length;
    let totalLines = 0;
    let totalPieces = 0;
    let totalCbm = 0;
    let totalWeightKg = 0;
    let totalMinor = 0;

    for (const batch of batches) {
      const t = computeBricksBatchTotals(batch);
      totalLines += batch.lines.length + batch.addons.length;
      totalPieces += t.totalPieces;
      totalCbm += t.totalCbm;
      totalWeightKg += t.totalWeightKg;
      totalMinor += t.grandTotalMinor;
    }

    const totalTons = Number((totalWeightKg / 1000).toFixed(2));
    return {
      totalBatches,
      totalLines,
      totalPieces,
      totalCbm: Number(totalCbm.toFixed(2)),
      totalBrass: cbmToBrass(totalCbm),
      totalWeightKg: Number(totalWeightKg.toFixed(1)),
      totalTons,
      totalMinor,
      totalInr: Math.round(totalMinor / 100)
    };
  }, [batches]);

  return {
    batches,
    summary,
    upsertBatch: upsertBricksCartBatch,
    updateLineQuantity: updateBricksBatchLineQuantity,
    updateAddonQuantity: updateBricksBatchAddonQuantity,
    removeBatch: removeBricksCartBatch,
    clearAll: clearBricksCartBatches
  };
}
