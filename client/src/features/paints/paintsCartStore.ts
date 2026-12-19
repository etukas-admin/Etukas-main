import { useEffect, useMemo, useState } from "react";
import type { PaintMode, PaintSubCategory } from "@etukas/shared";

export const PAINTS_CART_STORAGE_KEY = "etukas_paints_cart_batches";
export const PAINTS_CART_CHANGE_EVENT = "etukas_paints_cart_change";

export interface PaintCartLineItem {
  lineKey: string; // `${paintSkuId}::${shadeConfirmationId || shadeCode || "base"}`
  paintSkuId: string;
  skuCode: string;
  variantLabel: string;
  packSizeValue: number;
  packUnit: string;
  mrpInr: number;
  effectiveUnitPriceInr: number;
  tintChargePerUnitInr?: number;
  discountPct: number;
  weightKg: number;
  leadTimeHours: number;
  shadeCode?: string;
  shadeName?: string;
  shadeConfirmationId?: string;
  nonReturnable?: boolean;
  quantity: number;
}

export interface PaintCartBatch {
  id: string; // `${familyId}__${storeId}`
  familyId: string;
  familySlug: string;
  familyName: string;
  brandName: string;
  mode: PaintMode;
  subCategory: PaintSubCategory;
  imageUrl?: string | null;
  storeId: string;
  partnerId: string;
  storeName: string;
  storeCity: string;
  lines: PaintCartLineItem[];
  updatedAt: string;
}

export function buildPaintLineKey(
  paintSkuId: string,
  shadeCode?: string,
  shadeConfirmationId?: string
): string {
  const tag = shadeConfirmationId || (shadeCode ? shadeCode.trim().toUpperCase() : "base");
  return `${paintSkuId}::${tag}`;
}

export function readPaintsCartBatches(): PaintCartBatch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PAINTS_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PaintCartBatch[]) : [];
  } catch {
    return [];
  }
}

export function writePaintsCartBatches(batches: PaintCartBatch[]): void {
  if (typeof window === "undefined") return;
  try {
    if (batches.length === 0) {
      window.localStorage.removeItem(PAINTS_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PAINTS_CART_STORAGE_KEY, JSON.stringify(batches));
    }
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(PAINTS_CART_CHANGE_EVENT));
}

export function computePaintBatchTotals(batch: PaintCartBatch) {
  let totalItems = 0;
  let totalUnits = 0;
  let totalInr = 0;
  let totalMrpInr = 0;
  let totalWeightKg = 0;
  for (const l of batch.lines) {
    totalItems += 1;
    totalUnits += l.quantity;
    totalInr += l.quantity * l.effectiveUnitPriceInr;
    totalMrpInr += l.quantity * Math.max(l.mrpInr, l.effectiveUnitPriceInr);
    totalWeightKg += l.quantity * (l.weightKg || 0);
  }
  return {
    totalItems,
    totalUnits,
    totalInr,
    totalMinor: Math.round(totalInr * 100),
    totalMrpInr,
    totalSavingsInr: Math.max(0, totalMrpInr - totalInr),
    totalWeightKg: Number(totalWeightKg.toFixed(1))
  };
}

export function upsertPaintCartBatch(params: {
  familyId: string;
  familySlug: string;
  familyName: string;
  brandName: string;
  mode: PaintMode;
  subCategory: PaintSubCategory;
  imageUrl?: string | null;
  storeId: string;
  partnerId: string;
  storeName: string;
  storeCity: string;
  selectedLines: Array<Omit<PaintCartLineItem, "lineKey">>;
}): PaintCartBatch | null {
  const valid = params.selectedLines.filter((l) => l.quantity > 0);
  if (valid.length === 0) return null;

  const batchId = `${params.familyId}__${params.storeId}`;
  const existing = readPaintsCartBatches();
  const prev = existing.find((b) => b.id === batchId);

  const lineMap = new Map<string, PaintCartLineItem>();
  if (prev) {
    for (const p of prev.lines) lineMap.set(p.lineKey, { ...p });
  }
  for (const n of valid) {
    const lineKey = buildPaintLineKey(n.paintSkuId, n.shadeCode, n.shadeConfirmationId);
    lineMap.set(lineKey, { ...n, lineKey });
  }

  const nextBatch: PaintCartBatch = {
    id: batchId,
    familyId: params.familyId,
    familySlug: params.familySlug,
    familyName: params.familyName,
    brandName: params.brandName,
    mode: params.mode,
    subCategory: params.subCategory,
    imageUrl: params.imageUrl ?? null,
    storeId: params.storeId,
    partnerId: params.partnerId,
    storeName: params.storeName,
    storeCity: params.storeCity,
    lines: Array.from(lineMap.values()),
    updatedAt: new Date().toISOString()
  };

  writePaintsCartBatches([nextBatch, ...existing.filter((b) => b.id !== batchId)]);
  return nextBatch;
}

export function updatePaintCartLineQty(batchId: string, lineKey: string, quantity: number) {
  const existing = readPaintsCartBatches();
  const next = existing
    .map((b) => {
      if (b.id !== batchId) return b;
      const lines =
        quantity <= 0
          ? b.lines.filter((l) => l.lineKey !== lineKey)
          : b.lines.map((l) => (l.lineKey === lineKey ? { ...l, quantity } : l));
      return { ...b, lines, updatedAt: new Date().toISOString() };
    })
    .filter((b) => b.lines.length > 0);
  writePaintsCartBatches(next);
}

export function removePaintCartBatch(batchId: string) {
  writePaintsCartBatches(readPaintsCartBatches().filter((b) => b.id !== batchId));
}

export function clearPaintsCartBatches() {
  writePaintsCartBatches([]);
}

export function usePaintsCart() {
  const [batches, setBatches] = useState<PaintCartBatch[]>(() => readPaintsCartBatches());

  useEffect(() => {
    const sync = () => setBatches(readPaintsCartBatches());
    window.addEventListener(PAINTS_CART_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PAINTS_CART_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const summary = useMemo(() => {
    let totalLines = 0;
    let totalUnits = 0;
    let totalMinor = 0;
    let totalSavingsInr = 0;
    for (const b of batches) {
      const t = computePaintBatchTotals(b);
      totalLines += t.totalItems;
      totalUnits += t.totalUnits;
      totalMinor += t.totalMinor;
      totalSavingsInr += t.totalSavingsInr;
    }
    return { totalLines, totalUnits, totalMinor, totalSavingsInr };
  }, [batches]);

  return {
    batches,
    summary,
    updateLineQuantity: updatePaintCartLineQty,
    removeBatch: removePaintCartBatch,
    clearAll: clearPaintsCartBatches
  };
}
