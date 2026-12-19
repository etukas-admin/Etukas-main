import { describe, expect, it, beforeEach } from "vitest";
import { computePaintCoverageEstimate } from "@etukas/shared";
import { resolveActiveCategorySlug } from "../categories/categoryVisuals";
import {
  buildPaintLineKey,
  computePaintBatchTotals,
  PAINTS_CART_STORAGE_KEY,
  readPaintsCartBatches,
  upsertPaintCartBatch
} from "./paintsCartStore";

describe("Paints, Putty & Waterproofing client helpers & cart store", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => store.set(k, v),
          removeItem: (k: string) => store.delete(k)
        },
        dispatchEvent: () => true
      },
      configurable: true
    });
    window.localStorage.removeItem(PAINTS_CART_STORAGE_KEY);
  });

  it("resolves /products/paints as active paints category", () => {
    expect(resolveActiveCategorySlug("/products/paints")).toBe("paints");
    expect(resolveActiveCategorySlug("/products/paints/asian-paints-tractor-shyne")).toBe("paints");
    expect(resolveActiveCategorySlug("/categories/paints")).toBe("paints");
  });

  it("calculates optimal bucket/bag split from coverageSqftPerUnit", () => {
    const res = computePaintCoverageEstimate({
      areaSqft: 1000,
      coverageSqftPerUnit: 135,
      coats: 2,
      recommendedCoats: 2,
      availablePacks: [
        { skuId: "s1", packSizeValue: 1, packUnit: "L", variantLabel: "1L" },
        { skuId: "s4", packSizeValue: 4, packUnit: "L", variantLabel: "4L" },
        { skuId: "s10", packSizeValue: 10, packUnit: "L", variantLabel: "10L" }
      ]
    });
    expect(res.requiredUnits).toBeCloseTo(7.4, 1);
    expect(res.totalProvidedUnits).toBeGreaterThanOrEqual(res.requiredUnits);
    expect(res.recommendedSplit.length).toBeGreaterThan(0);
  });

  it("separates base white and locked custom-shade lines in paintsCartStore", () => {
    expect(buildPaintLineKey("sku-4l")).toBe("sku-4l::base");
    expect(buildPaintLineKey("sku-4l", "AP-0319")).toBe("sku-4l::AP-0319");
    expect(buildPaintLineKey("sku-4l", "AP-0319", "sc-99")).toBe("sku-4l::sc-99");

    const batch = upsertPaintCartBatch({
      familyId: "fam-1",
      familySlug: "asian-paints-tractor-shyne",
      familyName: "Tractor Shyne",
      brandName: "Asian Paints",
      mode: "finishes",
      subCategory: "interior_paints",
      storeId: "store-1",
      partnerId: "partner-1",
      storeName: "Sri Lakshmi Colour Bank",
      storeCity: "Hyderabad",
      selectedLines: [
        {
          paintSkuId: "sku-4l",
          skuCode: "AP-TS-4L",
          variantLabel: "4L Bucket",
          packSizeValue: 4,
          packUnit: "L",
          mrpInr: 1200,
          effectiveUnitPriceInr: 960,
          discountPct: 20,
          weightKg: 5.2,
          leadTimeHours: 0,
          quantity: 1
        },
        {
          paintSkuId: "sku-4l",
          skuCode: "AP-TS-4L",
          variantLabel: "4L Bucket",
          packSizeValue: 4,
          packUnit: "L",
          mrpInr: 1200,
          effectiveUnitPriceInr: 1100,
          tintChargePerUnitInr: 140,
          discountPct: 8,
          weightKg: 5.2,
          leadTimeHours: 0,
          shadeCode: "AP-0319",
          shadeName: "Ivory Mist",
          shadeConfirmationId: "sc-99",
          nonReturnable: true,
          quantity: 2
        }
      ]
    });

    expect(batch).not.toBeNull();
    const all = readPaintsCartBatches();
    expect(all).toHaveLength(1);
    expect(all[0].lines).toHaveLength(2);
    const totals = computePaintBatchTotals(all[0]);
    expect(totals.totalUnits).toBe(3);
    expect(totals.totalInr).toBe(960 + 2200);
    expect(totals.totalWeightKg).toBeCloseTo(15.6, 1);
  });
});
