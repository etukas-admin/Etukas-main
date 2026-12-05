import { useEffect, useMemo, useState } from "react";
import {
  bagsToTons,
  calculateCementUnloadingInr,
  CEMENT_MONSOON_STORAGE_NOTE,
  getApplicableCementBulkSlab,
  recommendCementVehicle,
  type CementBrandCatalogItem,
  type CementBrandTier,
  type CementBulkSlab,
  type CementGrade,
  type CementOrderUom,
  type CementPackaging,
  type CementUnloadingConfig,
  type CementUnloadingFloor,
  type CementVariant
} from "../../types/cement";

export const CEMENT_CART_STORAGE_KEY = "etukas_cement_cart_batches";
export const CEMENT_CART_CHANGE_EVENT = "etukas_cement_cart_change";

export interface CementCartLineItem {
  variantId: string;
  grade: CementGrade;
  name: string;
  isCode: string;
  packaging: CementPackaging;
  basePricePerBagInr: number;
  laminatedExtraPerBagInr: number;
  bags: number;
}

export interface CementCartBatch {
  id: string;
  brandSlug: string;
  brandName: string;
  tier: CementBrandTier;
  moqBags: number;
  gstPercent: number;
  batchDate: string;
  isFreshStock: boolean;
  uomPreference: CementOrderUom;
  unloadingFloor: CementUnloadingFloor;
  upperFloorNumber: number;
  unloading: CementUnloadingConfig;
  bulkSlabs: CementBulkSlab[];
  monsoonNote: string;
  storeProductId?: string;
  storeId: string;
  storeName: string;
  storeCity: string;
  imageUrl: string;
  lines: CementCartLineItem[];
  updatedAt: string;
}

export function readCementCartBatches(): CementCartBatch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CEMENT_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CementCartBatch[]) : [];
  } catch {
    return [];
  }
}

export function writeCementCartBatches(batches: CementCartBatch[]): void {
  if (typeof window === "undefined") return;
  try {
    if (batches.length === 0) {
      window.localStorage.removeItem(CEMENT_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CEMENT_CART_STORAGE_KEY, JSON.stringify(batches));
    }
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(CEMENT_CART_CHANGE_EVENT));
}

export function computeCementBatchTotals(batch: CementCartBatch) {
  const totalBags = batch.lines.reduce((sum, l) => sum + l.bags, 0);
  const totalTons = bagsToTons(totalBags);
  const appliedSlab = getApplicableCementBulkSlab(totalBags, batch.bulkSlabs);
  const slabDiscountPerBag = appliedSlab?.discount_per_bag_inr ?? 0;

  let baseSubtotalInr = 0;
  let laminatedExtraTotalInr = 0;

  for (const line of batch.lines) {
    baseSubtotalInr += line.bags * line.basePricePerBagInr;
    if (line.packaging === "laminated") {
      laminatedExtraTotalInr += line.bags * line.laminatedExtraPerBagInr;
    }
  }

  const bulkSavingsInr = totalBags * slabDiscountPerBag;
  const netBagsInr = Math.max(
    0,
    baseSubtotalInr + laminatedExtraTotalInr - bulkSavingsInr
  );
  const unloadingChargeInr = calculateCementUnloadingInr({
    totalBags,
    floor: batch.unloadingFloor,
    upperFloorNumber: batch.upperFloorNumber,
    unloading: batch.unloading
  });
  const grandTotalInr = Math.round(netBagsInr + unloadingChargeInr);
  const grandTotalMinor = Math.round(grandTotalInr * 100);
  const vehicle = recommendCementVehicle(totalBags);

  return {
    totalBags,
    totalTons,
    baseSubtotalInr: Math.round(baseSubtotalInr),
    laminatedExtraTotalInr: Math.round(laminatedExtraTotalInr),
    appliedSlab,
    slabDiscountPerBag,
    bulkSavingsInr: Math.round(bulkSavingsInr),
    netBagsInr: Math.round(netBagsInr),
    unloadingChargeInr,
    grandTotalInr,
    grandTotalMinor,
    vehicle
  };
}

export function upsertCementCartBatch(params: {
  brand: CementBrandCatalogItem;
  uomPreference: CementOrderUom;
  bagsByVariantId: Record<string, number>;
  packagingByVariantId: Record<string, CementPackaging>;
  variants: CementVariant[];
  unloadingFloor: CementUnloadingFloor;
  upperFloorNumber: number;
}): CementCartBatch | null {
  const {
    brand,
    uomPreference,
    bagsByVariantId,
    packagingByVariantId,
    variants,
    unloadingFloor,
    upperFloorNumber
  } = params;

  const selectedLines: CementCartLineItem[] = [];
  for (const v of variants) {
    const bags = Math.max(0, Math.round(bagsByVariantId[v.id] ?? 0));
    if (bags <= 0) continue;
    const chosenPkg = packagingByVariantId[v.id] ?? v.default_packaging;
    const packaging: CementPackaging =
      v.packaging_support === "laminated"
        ? "laminated"
        : v.packaging_support === "hdpe"
        ? "hdpe"
        : chosenPkg;

    selectedLines.push({
      variantId: v.id,
      grade: v.grade,
      name: v.name,
      isCode: v.is_code,
      packaging,
      basePricePerBagInr: v.base_price_per_bag_inr,
      laminatedExtraPerBagInr: v.laminated_extra_per_bag_inr,
      bags
    });
  }

  if (selectedLines.length === 0) return null;

  const storeId = brand.store_id || `cement-depot-${brand.slug}`;
  const batchId = `${brand.slug}__${storeId}`;
  const existing = readCementCartBatches();

  const nextBatch: CementCartBatch = {
    id: batchId,
    brandSlug: brand.slug,
    brandName: brand.name,
    tier: brand.tier,
    moqBags: brand.moq_bags,
    gstPercent: brand.gst_percent,
    batchDate: brand.batch_date,
    isFreshStock: brand.is_fresh_stock,
    uomPreference,
    unloadingFloor,
    upperFloorNumber,
    unloading: brand.unloading,
    bulkSlabs: brand.bulk_slabs,
    monsoonNote: CEMENT_MONSOON_STORAGE_NOTE,
    storeProductId: brand.store_product_id,
    storeId,
    storeName: brand.store_name || `${brand.name} Authorized Depot`,
    storeCity: brand.store_city || "Hyderabad",
    imageUrl: brand.image_url || "/images/pngimages/cement.webp",
    lines: selectedLines,
    updatedAt: new Date().toISOString()
  };

  const nextBatches = [...existing.filter((b) => b.id !== batchId), nextBatch];
  writeCementCartBatches(nextBatches);
  return nextBatch;
}

export function updateCementBatchLineQuantity(
  batchId: string,
  variantId: string,
  bags: number
): void {
  const safeQty = Math.max(0, Math.round(bags));
  const existing = readCementCartBatches();
  const next = existing
    .map((batch) => {
      if (batch.id !== batchId) return batch;
      const updatedLines =
        safeQty === 0
          ? batch.lines.filter((l) => l.variantId !== variantId)
          : batch.lines.map((l) =>
              l.variantId === variantId ? { ...l, bags: safeQty } : l
            );
      return {
        ...batch,
        lines: updatedLines,
        updatedAt: new Date().toISOString()
      };
    })
    .filter((batch) => batch.lines.length > 0);

  writeCementCartBatches(next);
}

export function removeCementCartBatch(batchId: string): void {
  const existing = readCementCartBatches();
  writeCementCartBatches(existing.filter((b) => b.id !== batchId));
}

export function setCementBatchUnloading(
  batchId: string,
  unloadingFloor: CementUnloadingFloor,
  upperFloorNumber: number = 1
): void {
  const safeFloorNum = Math.max(1, Math.min(20, Math.round(upperFloorNumber)));
  const existing = readCementCartBatches();
  const next = existing.map((batch) =>
    batch.id === batchId
      ? {
          ...batch,
          unloadingFloor,
          upperFloorNumber: unloadingFloor === "upper" ? safeFloorNum : 1,
          updatedAt: new Date().toISOString()
        }
      : batch
  );
  writeCementCartBatches(next);
}

export function clearCementCartBatches(): void {
  writeCementCartBatches([]);
}

export function useCementCart() {
  const [batches, setBatches] = useState<CementCartBatch[]>(readCementCartBatches);

  useEffect(() => {
    const sync = () => setBatches(readCementCartBatches());
    window.addEventListener(CEMENT_CART_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CEMENT_CART_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const summary = useMemo(() => {
    let totalBatches = batches.length;
    let totalLines = 0;
    let totalBags = 0;
    let totalBulkSavingsInr = 0;
    let totalMinor = 0;

    for (const batch of batches) {
      const t = computeCementBatchTotals(batch);
      totalLines += batch.lines.length;
      totalBags += t.totalBags;
      totalBulkSavingsInr += t.bulkSavingsInr;
      totalMinor += t.grandTotalMinor;
    }

    return {
      totalBatches,
      totalLines,
      totalBags,
      totalTons: bagsToTons(totalBags),
      totalBulkSavingsInr,
      totalMinor,
      totalInr: Math.round(totalMinor / 100),
      vehicle: recommendCementVehicle(totalBags)
    };
  }, [batches]);

  return {
    batches,
    summary,
    upsertBatch: upsertCementCartBatch,
    updateLineQuantity: updateCementBatchLineQuantity,
    setBatchUnloading: setCementBatchUnloading,
    removeBatch: removeCementCartBatch,
    clearAll: clearCementCartBatches
  };
}
