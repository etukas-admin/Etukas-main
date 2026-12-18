import { beforeEach, describe, expect, it } from "vitest";
import { computeEffectiveElectricalPrice } from "@etukas/shared";
import { getCategoryHref, resolveActiveCategorySlug } from "../categories/categoryVisuals";
import {
  clearElectricalCartBatches,
  computeElectricalBatchTotals,
  readElectricalCartBatches,
  upsertElectricalCartBatch
} from "./electricalCartStore";

describe("Electricals pricing, multi-color cart store & routing", () => {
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
    clearElectricalCartBatches();
  });

  it("routes and highlights electrical-materials hub and PDP pages", () => {
    expect(getCategoryHref("electrical-materials")).toBe("/products/electrical-materials");
    expect(resolveActiveCategorySlug("/products/electrical-materials")).toBe("electrical-materials");
    expect(resolveActiveCategorySlug("/products/electrical-materials/polycab-fr-lsh-house-wires")).toBe("electrical-materials");
    expect(resolveActiveCategorySlug("/categories/electrical-materials")).toBe("electrical-materials");
  });

  it("computes effective prices up to 85% off MRP", () => {
    expect(computeEffectiveElectricalPrice(1000, 40, null).effectivePrice).toBe(600);
    expect(computeEffectiveElectricalPrice(1000, 40, 550).effectivePrice).toBe(550);
    expect(computeEffectiveElectricalPrice(1000, 90, null).discountPct).toBe(85);
  });

  it("keeps distinct color/CCT selections as separate lines for the same SKU", () => {
    const batch = upsertElectricalCartBatch({
      familyId: "fam-poly",
      familySlug: "polycab-fr-lsh-house-wires",
      familyName: "Polycab FR-LSH House Wires",
      brandName: "Polycab",
      mode: "rough_in",
      subCategory: "wires",
      insulationOrGrade: "FR-LSH",
      storeId: "store-e1",
      partnerId: "prof-e1",
      storeName: "Suresh Electricals",
      storeCity: "Vijayawada",
      selectedLines: [
        {
          electricalSkuId: "sku-15",
          skuCode: "POLY-1P5",
          variantLabel: "1.5 sq.mm • 90m Coil",
          selectedVariantOption: "Red",
          unitLabel: "90m Coil",
          mrpInr: 2000,
          effectivePriceInr: 1300,
          discountPct: 35,
          leadTimeHours: 0,
          quantity: 2
        },
        {
          electricalSkuId: "sku-15",
          skuCode: "POLY-1P5",
          variantLabel: "1.5 sq.mm • 90m Coil",
          selectedVariantOption: "Black",
          unitLabel: "90m Coil",
          mrpInr: 2000,
          effectivePriceInr: 1300,
          discountPct: 35,
          leadTimeHours: 0,
          quantity: 1
        }
      ]
    });

    expect(batch).not.toBeNull();
    expect(readElectricalCartBatches()[0].lines).toHaveLength(2);
    const totals = computeElectricalBatchTotals(batch!);
    expect(totals.totalUnits).toBe(3);
    expect(totals.totalInr).toBe(3900);
    expect(totals.totalSavingsInr).toBe(2100);
  });
});
