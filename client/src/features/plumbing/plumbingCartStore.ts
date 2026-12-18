import { useEffect, useMemo, useState } from "react";
import type { PlumbingMode, PlumbingSubCategory } from "@etukas/shared";

export const PLUMBING_CART_STORAGE_KEY = "etukas_plumbing_cart_batches";
export const PLUMBING_CART_CHANGE_EVENT = "etukas_plumbing_cart_change";

export interface PlumbingCartLineItem {
  plumbingSkuId: string;
  skuCode: string;
  variantLabel: string;
  unitLabel: string;
  mrpInr: number;
  effectivePriceInr: number;
  discountPct: number;
  weightKg: number;
  leadTimeHours: number;
  quantity: number;
}

export interface PlumbingCartBatch {
  id: string; // `${familyId}__${storeId}`
  familyId: string;
  familySlug: string;
  familyName: string;
  brandName: string;
  mode: PlumbingMode;
  subCategory: PlumbingSubCategory;
  systemType: string;
  imageUrl?: string | null;
  storeId: string;
  partnerId: string;
  storeName: string;
  storeCity: string;
  lines: PlumbingCartLineItem[];
  updatedAt: string;
}

export function readPlumbingCartBatches(): PlumbingCartBatch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PLUMBING_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlumbingCartBatch[]) : [];
  } catch {
    return [];
  }
}

export function writePlumbingCartBatches(batches: PlumbingCartBatch[]): void {
  if (typeof window === "undefined") return;
  try {
    if (batches.length === 0) {
      window.localStorage.removeItem(PLUMBING_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(PLUMBING_CART_STORAGE_KEY, JSON.stringify(batches));
    }
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(PLUMBING_CART_CHANGE_EVENT));
}

export function computePlumbingBatchTotals(batch: PlumbingCartBatch) {
  let totalItems = 0;
  let totalUnits = 0;
  let totalInr = 0;
  let totalMrpInr = 0;
  let totalWeightKg = 0;
  let maxLeadTimeHours = 0;

  for (const l of batch.lines) {
    totalItems += 1;
    totalUnits += l.quantity;
    totalInr += l.quantity * l.effectivePriceInr;
    totalMrpInr += l.quantity * l.mrpInr;
    totalWeightKg += l.quantity * (l.weightKg || 0);
    if (l.leadTimeHours > maxLeadTimeHours) maxLeadTimeHours = l.leadTimeHours;
  }

  return {
    totalItems,
    totalUnits,
    totalInr,
    totalMinor: Math.round(totalInr * 100),
    totalMrpInr,
    totalSavingsInr: Math.max(0, totalMrpInr - totalInr),
    totalWeightKg: Number(totalWeightKg.toFixed(2)),
    maxLeadTimeHours
  };
}

export function upsertPlumbingCartBatch(params: {
  familyId: string;
  familySlug: string;
  familyName: string;
  brandName: string;
  mode: PlumbingMode;
  subCategory: PlumbingSubCategory;
  systemType: string;
  imageUrl?: string | null;
  storeId: string;
  partnerId: string;
  storeName: string;
  storeCity: string;
  selectedLines: PlumbingCartLineItem[];
}): PlumbingCartBatch | null {
  const validLines = params.selectedLines.filter((l) => l.quantity > 0);
  if (validLines.length === 0) return null;

  const batchId = `${params.familyId}__${params.storeId}`;
  const existing = readPlumbingCartBatches();
  const prevBatch = existing.find((b) => b.id === batchId);

  const lineMap = new Map<string, PlumbingCartLineItem>();
  if (prevBatch) {
    for (const prev of prevBatch.lines) {
      lineMap.set(prev.plumbingSkuId, { ...prev });
    }
  }
  for (const next of validLines) {
    lineMap.set(next.plumbingSkuId, { ...next });
  }

  const nextBatch: PlumbingCartBatch = {
    id: batchId,
    familyId: params.familyId,
    familySlug: params.familySlug,
    familyName: params.familyName,
    brandName: params.brandName,
    mode: params.mode,
    subCategory: params.subCategory,
    systemType: params.systemType,
    imageUrl: params.imageUrl ?? null,
    storeId: params.storeId,
    partnerId: params.partnerId,
    storeName: params.storeName,
    storeCity: params.storeCity,
    lines: Array.from(lineMap.values()),
    updatedAt: new Date().toISOString()
  };

  const remaining = existing.filter((b) => b.id !== batchId);
  writePlumbingCartBatches([nextBatch, ...remaining]);
  return nextBatch;
}

export function updatePlumbingCartLineQty(batchId: string, plumbingSkuId: string, quantity: number) {
  const existing = readPlumbingCartBatches();
  const next = existing
    .map((b) => {
      if (b.id !== batchId) return b;
      const lines =
        quantity <= 0
          ? b.lines.filter((l) => l.plumbingSkuId !== plumbingSkuId)
          : b.lines.map((l) => (l.plumbingSkuId === plumbingSkuId ? { ...l, quantity } : l));
      return { ...b, lines, updatedAt: new Date().toISOString() };
    })
    .filter((b) => b.lines.length > 0);
  writePlumbingCartBatches(next);
}

export function removePlumbingCartBatch(batchId: string) {
  const existing = readPlumbingCartBatches();
  writePlumbingCartBatches(existing.filter((b) => b.id !== batchId));
}

export function clearPlumbingCartBatches() {
  writePlumbingCartBatches([]);
}

export function usePlumbingCart() {
  const [batches, setBatches] = useState<PlumbingCartBatch[]>(() => readPlumbingCartBatches());

  useEffect(() => {
    const sync = () => setBatches(readPlumbingCartBatches());
    window.addEventListener(PLUMBING_CART_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PLUMBING_CART_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const summary = useMemo(() => {
    let totalLines = 0;
    let totalUnits = 0;
    let totalMinor = 0;
    let totalSavingsInr = 0;
    let totalWeightKg = 0;
    for (const batch of batches) {
      const t = computePlumbingBatchTotals(batch);
      totalLines += t.totalItems;
      totalUnits += t.totalUnits;
      totalMinor += t.totalMinor;
      totalSavingsInr += t.totalSavingsInr;
      totalWeightKg += t.totalWeightKg;
    }
    return {
      totalLines,
      totalUnits,
      totalMinor,
      totalSavingsInr,
      totalWeightKg: Number(totalWeightKg.toFixed(2))
    };
  }, [batches]);

  return {
    batches,
    summary,
    updateLineQuantity: updatePlumbingCartLineQty,
    removeBatch: removePlumbingCartBatch,
    clearAll: clearPlumbingCartBatches
  };
}
