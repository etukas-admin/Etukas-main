import { beforeEach, describe, expect, it } from "vitest";
import { computeEffectivePlumbingPrice } from "@etukas/shared";
import { resolveActiveCategorySlug } from "../categories/categoryVisuals";
import {
  clearPlumbingCartBatches,
  computePlumbingBatchTotals,
  readPlumbingCartBatches,
  updatePlumbingCartLineQty,
  upsertPlumbingCartBatch
} from "./plumbingCartStore";

describe("Plumbing pricing, cart store & route highlighting", () => {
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
    clearPlumbingCartBatches();
  });

  it("highlights plumbing category strip on /products/plumbing routes", () => {
    expect(resolveActiveCategorySlug("/products/plumbing")).toBe("plumbing");
    expect(resolveActiveCategorySlug("/products/plumbing/sudhakar-group-cpvc-pipes-is15778")).toBe("plumbing");
    expect(resolveActiveCategorySlug("/categories/plumbing")).toBe("plumbing");
  });

  it("computes effective prices from discount rule and custom override", () => {
    expect(computeEffectivePlumbingPrice(500, 20, null).effectivePrice).toBe(400);
    expect(computeEffectivePlumbingPrice(500, 20, 380).effectivePrice).toBe(380);
    expect(computeEffectivePlumbingPrice(500, 20, 380).isCustomOverride).toBe(true);
  });

  it("manages multi-row plumbing cart batches accurately", () => {
    const batch = upsertPlumbingCartBatch({
      familyId: "fam-1",
      familySlug: "sudhakar-cpvc",
      familyName: "Sudhakar CPVC Pipes",
      brandName: "Sudhakar Group",
      mode: "rough_in",
      subCategory: "pipes",
      systemType: "CPVC",
      storeId: "store-1",
      partnerId: "partner-1",
      storeName: "Sri Sai Plumbing",
      storeCity: "Hyderabad",
      selectedLines: [
        {
          plumbingSkuId: "sku-1",
          skuCode: "SUDH-15",
          variantLabel: '1/2" SDR 11',
          unitLabel: "3m Length",
          mrpInr: 300,
          effectivePriceInr: 225,
          discountPct: 25,
          weightKg: 0.4,
          leadTimeHours: 0,
          quantity: 4
        },
        {
          plumbingSkuId: "sku-2",
          skuCode: "SUDH-20",
          variantLabel: '3/4" SDR 11',
          unitLabel: "3m Length",
          mrpInr: 400,
          effectivePriceInr: 300,
          discountPct: 25,
          weightKg: 0.65,
          leadTimeHours: 0,
          quantity: 2
        }
      ]
    });

    expect(batch).not.toBeNull();
    const totals = computePlumbingBatchTotals(batch!);
    expect(totals.totalUnits).toBe(6);
    expect(totals.totalInr).toBe(1500);
    expect(totals.totalSavingsInr).toBe(500);

    updatePlumbingCartLineQty(batch!.id, "sku-2", 0);
    const updated = readPlumbingCartBatches();
    expect(updated[0].lines).toHaveLength(1);
    clearPlumbingCartBatches();
    expect(readPlumbingCartBatches()).toHaveLength(0);
  });
});
