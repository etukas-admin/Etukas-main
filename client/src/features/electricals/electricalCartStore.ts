import { useEffect, useMemo, useState } from "react";
import type { ElectricalMode, ElectricalSubCategory } from "@etukas/shared";

export const ELECTRICAL_CART_STORAGE_KEY = "etukas_electrical_cart_batches";
export const ELECTRICAL_CART_CHANGE_EVENT = "etukas_electrical_cart_change";

export interface ElectricalCartLineItem {
  lineKey: string; // `${electricalSkuId}::${selectedVariantOption || "default"}`
  electricalSkuId: string;
  skuCode: string;
  variantLabel: string;
  selectedVariantOption?: string;
  unitLabel: string;
  mrpInr: number;
  effectivePriceInr: number;
  discountPct: number;
  leadTimeHours: number;
  quantity: number;
}

export interface ElectricalCartBatch {
  id: string; // `${familyId}__${storeId}`
  familyId: string;
  familySlug: string;
  familyName: string;
  brandName: string;
  mode: ElectricalMode;
  subCategory: ElectricalSubCategory;
  insulationOrGrade: string;
  imageUrl?: string | null;
  storeId: string;
  partnerId: string;
  storeName: string;
  storeCity: string;
  lines: ElectricalCartLineItem[];
  updatedAt: string;
}

export function buildElectricalLineKey(electricalSkuId: string, option?: string): string {
  return `${electricalSkuId}::${(option ?? "").trim().toLowerCase() || "default"}`;
}

export function readElectricalCartBatches(): ElectricalCartBatch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ELECTRICAL_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ElectricalCartBatch[]) : [];
  } catch {
    return [];
  }
}

export function writeElectricalCartBatches(batches: ElectricalCartBatch[]): void {
  if (typeof window === "undefined") return;
  try {
    if (batches.length === 0) {
      window.localStorage.removeItem(ELECTRICAL_CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ELECTRICAL_CART_STORAGE_KEY, JSON.stringify(batches));
    }
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new Event(ELECTRICAL_CART_CHANGE_EVENT));
}

export function computeElectricalBatchTotals(batch: ElectricalCartBatch) {
  let totalItems = 0;
  let totalUnits = 0;
  let totalInr = 0;
  let totalMrpInr = 0;
  for (const l of batch.lines) {
    totalItems += 1;
    totalUnits += l.quantity;
    totalInr += l.quantity * l.effectivePriceInr;
    totalMrpInr += l.quantity * l.mrpInr;
  }
  return {
    totalItems,
    totalUnits,
    totalInr,
    totalMinor: Math.round(totalInr * 100),
    totalMrpInr,
    totalSavingsInr: Math.max(0, totalMrpInr - totalInr)
  };
}

export function upsertElectricalCartBatch(params: {
  familyId: string;
  familySlug: string;
  familyName: string;
  brandName: string;
  mode: ElectricalMode;
  subCategory: ElectricalSubCategory;
  insulationOrGrade: string;
  imageUrl?: string | null;
  storeId: string;
  partnerId: string;
  storeName: string;
  storeCity: string;
  selectedLines: Array<Omit<ElectricalCartLineItem, "lineKey">>;
}): ElectricalCartBatch | null {
  const valid = params.selectedLines.filter((l) => l.quantity > 0);
  if (valid.length === 0) return null;

  const batchId = `${params.familyId}__${params.storeId}`;
  const existing = readElectricalCartBatches();
  const prevBatch = existing.find((b) => b.id === batchId);

  const lineMap = new Map<string, ElectricalCartLineItem>();
  if (prevBatch) {
    for (const prev of prevBatch.lines) lineMap.set(prev.lineKey, { ...prev });
  }
  for (const next of valid) {
    const lineKey = buildElectricalLineKey(next.electricalSkuId, next.selectedVariantOption);
    lineMap.set(lineKey, { ...next, lineKey });
  }

  const nextBatch: ElectricalCartBatch = {
    id: batchId,
    familyId: params.familyId,
    familySlug: params.familySlug,
    familyName: params.familyName,
    brandName: params.brandName,
    mode: params.mode,
    subCategory: params.subCategory,
    insulationOrGrade: params.insulationOrGrade,
    imageUrl: params.imageUrl ?? null,
    storeId: params.storeId,
    partnerId: params.partnerId,
    storeName: params.storeName,
    storeCity: params.storeCity,
    lines: Array.from(lineMap.values()),
    updatedAt: new Date().toISOString()
  };

  writeElectricalCartBatches([nextBatch, ...existing.filter((b) => b.id !== batchId)]);
  return nextBatch;
}

export function updateElectricalCartLineQty(batchId: string, lineKey: string, quantity: number) {
  const existing = readElectricalCartBatches();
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
  writeElectricalCartBatches(next);
}

export function removeElectricalCartBatch(batchId: string) {
  writeElectricalCartBatches(readElectricalCartBatches().filter((b) => b.id !== batchId));
}

export function clearElectricalCartBatches() {
  writeElectricalCartBatches([]);
}

export function useElectricalCart() {
  const [batches, setBatches] = useState<ElectricalCartBatch[]>(() => readElectricalCartBatches());

  useEffect(() => {
    const sync = () => setBatches(readElectricalCartBatches());
    window.addEventListener(ELECTRICAL_CART_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ELECTRICAL_CART_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const summary = useMemo(() => {
    let totalLines = 0;
    let totalUnits = 0;
    let totalMinor = 0;
    let totalSavingsInr = 0;
    for (const batch of batches) {
      const t = computeElectricalBatchTotals(batch);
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
    updateLineQuantity: updateElectricalCartLineQty,
    removeBatch: removeElectricalCartBatch,
    clearAll: clearElectricalCartBatches
  };
}
