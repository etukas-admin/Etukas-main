import { beforeEach, describe, expect, it } from "vitest";
import {
  BRICKS_MASTER_CATALOG,
  BRICKS_SUBCATEGORIES,
  calculateUnloadingChargeInr,
  calculateWallMaterialEstimate,
  cbmToBrass,
  cbmToPieces,
  computeBricksCrossSellItems,
  getApplicableBulkSlab,
  piecesToCbm,
  recommendBricksVehicle
} from "../../types/bricks";
import {
  clearBricksCartBatches,
  computeBricksBatchTotals,
  readBricksCartBatches,
  updateBricksBatchAddonQuantity,
  updateBricksBatchLineQuantity,
  upsertBricksCartBatch
} from "./bricksCartStore";

describe("Bricks & Blocks domain calculations & master catalog", () => {
  it("exposes all 4 core sub-categories, 4 clay brick regional origins, and all 7 AAC brands", () => {
    expect(BRICKS_SUBCATEGORIES.map((s) => s.slug)).toEqual([
      "red-clay-bricks",
      "fly-ash-bricks",
      "aac-blocks",
      "concrete-blocks"
    ]);

    const claySlugs = BRICKS_MASTER_CATALOG.filter(
      (i) => i.sub_category === "red-clay-bricks"
    ).map((i) => i.slug);
    expect(claySlugs).toEqual([
      "karimnagar-red-bricks",
      "vijayawada-krishna-bricks",
      "rajahmundry-kadiyam-bricks",
      "local-country-bricks"
    ]);

    const aacSlugs = BRICKS_MASTER_CATALOG.filter(
      (i) => i.sub_category === "aac-blocks"
    ).map((i) => i.slug);
    expect(aacSlugs).toEqual([
      "birla-aerocon",
      "ultratech-xtralite",
      "ncl-buildtek",
      "magicrete",
      "acc-aac",
      "renacon",
      "nucon"
    ]);
  });

  it("includes exact AAC block CBM conversion densities (83.3, 55.5, 41.6, 37 blocks/CBM)", () => {
    const birla = BRICKS_MASTER_CATALOG.find((i) => i.slug === "birla-aerocon")!;
    expect(birla.variants.map((v) => v.blocks_per_cbm)).toEqual([
      83.3, 55.5, 41.6, 37
    ]);
    expect(cbmToPieces(2, 41.6)).toBe(84);
    expect(piecesToCbm(416, 41.6)).toBe(10);
    expect(cbmToBrass(2.83168)).toBe(1);
  });

  it("computes Wall Area -> Brick/Block estimates with door/window deductions and +5% wastage buffer", () => {
    // 20 x 10 ft = 200 sq.ft gross; 1 door (21) + 1 window (16) = 37 sq.ft; net = 163 sq.ft
    // 9" full-brick = 163 * 9.24 = 1507 -> +5% = 1583
    const clayEstimate = calculateWallMaterialEstimate({
      subCategory: "red-clay-bricks",
      wallLengthFt: 20,
      wallHeightFt: 10,
      thickness: "9in",
      doorCount: 1,
      windowCount: 1
    });
    expect(clayEstimate.grossAreaSqFt).toBe(200);
    expect(clayEstimate.deductionSqFt).toBe(37);
    expect(clayEstimate.netAreaSqFt).toBe(163);
    expect(clayEstimate.recommendedPieces).toBe(
      Math.ceil(clayEstimate.basePieces * 1.05)
    );
    expect(clayEstimate.targetVariantLabel).toContain('9" × 4" × 3"');

    const aacEstimate = calculateWallMaterialEstimate({
      subCategory: "aac-blocks",
      wallLengthFt: 20,
      wallHeightFt: 10,
      thickness: "200mm",
      doorCount: 0,
      windowCount: 0
    });
    expect(aacEstimate.basePieces).toBe(Math.ceil(200 * 0.76));
    expect(aacEstimate.recommendedPieces).toBe(
      Math.ceil(aacEstimate.basePieces * 1.05)
    );
    expect(aacEstimate.targetVariantLabel).toBe('8" (200 mm)');
  });

  it("recommends the right brick/block transport vehicle across load thresholds", () => {
    expect(
      recommendBricksVehicle({
        subCategory: "red-clay-bricks",
        totalPieces: 0,
        totalCbm: 0
      })
    ).toBeNull();

    expect(
      recommendBricksVehicle({
        subCategory: "red-clay-bricks",
        totalPieces: 600,
        totalCbm: 1.33
      })?.label
    ).toBe("Tata Ace / Auto");

    expect(
      recommendBricksVehicle({
        subCategory: "red-clay-bricks",
        totalPieces: 1500,
        totalCbm: 3.33
      })?.label
    ).toBe("Tractor Trolley");

    expect(
      recommendBricksVehicle({
        subCategory: "red-clay-bricks",
        totalPieces: 3000,
        totalCbm: 6.67
      })?.label
    ).toBe("6-Wheeler Lorry");

    expect(
      recommendBricksVehicle({
        subCategory: "red-clay-bricks",
        totalPieces: 5000,
        totalCbm: 11.11
      })?.label
    ).toBe("10-Wheeler Heavy Truck");

    expect(
      recommendBricksVehicle({
        subCategory: "aac-blocks",
        totalPieces: 500,
        totalCbm: 12
      })?.label
    ).toBe("6-Wheeler Lorry");
  });

  it("computes contextual cross-sell add-ons for AAC Blocks vs Red/Fly Ash Bricks", () => {
    const aacAddons = computeBricksCrossSellItems({
      subCategory: "aac-blocks",
      totalPieces: 250,
      totalCbm: 6
    });
    expect(aacAddons).toHaveLength(1);
    expect(aacAddons[0].name).toContain("Polymer Block Jointing Mortar");
    // 6 CBM / 1.5 = 4 bags
    expect(aacAddons[0].recommendedQty).toBe(4);

    const clayAddons = computeBricksCrossSellItems({
      subCategory: "red-clay-bricks",
      totalPieces: 2000,
      totalCbm: 4.44
    });
    expect(clayAddons).toHaveLength(2);
    expect(clayAddons[0].name).toContain("Cement");
    expect(clayAddons[1].name).toContain("Sand");
  });

  it("evaluates bulk slab discounts and unloading labor charges accurately", () => {
    const karimnagar = BRICKS_MASTER_CATALOG.find(
      (i) => i.slug === "karimnagar-red-bricks"
    )!;
    const slab = getApplicableBulkSlab({
      totalPieces: 3000,
      totalCbm: 6.67,
      slabs: karimnagar.bulk_slabs
    });
    expect(slab?.discount_percent).toBe(5);

    const unloadingExtra = calculateUnloadingChargeInr({
      totalPieces: 2000,
      totalCbm: 4.44,
      subCategory: "red-clay-bricks",
      unloading: { mode: "extra", charge_per_1000_bricks_inr: 500 }
    });
    expect(unloadingExtra).toBe(1000);

    const unloadingIncluded = calculateUnloadingChargeInr({
      totalPieces: 2000,
      totalCbm: 4.44,
      subCategory: "red-clay-bricks",
      unloading: { mode: "included", charge_per_1000_bricks_inr: 500 }
    });
    expect(unloadingIncluded).toBe(0);
  });
});

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    }
  };
}

describe("bricksCartStore batch operations", () => {
  beforeEach(() => {
    const localStorage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: {
        localStorage,
        dispatchEvent: () => true
      },
      configurable: true
    });
    Object.defineProperty(globalThis, "Event", {
      value: class FakeEvent {
        constructor(public type: string) {}
      },
      configurable: true
    });
    clearBricksCartBatches();
  });

  it("saves bricks + cross-sell add-ons, applies bulk discount & unloading, and updates quantities", () => {
    const karimnagar = BRICKS_MASTER_CATALOG.find(
      (i) => i.slug === "karimnagar-red-bricks"
    )!;
    const standardVariant = karimnagar.variants[0];
    const addons = computeBricksCrossSellItems({
      subCategory: "red-clay-bricks",
      totalPieces: 1000,
      totalCbm: 2.22
    });

    const batch = upsertBricksCartBatch({
      item: karimnagar,
      uomPreference: "pieces",
      piecesByVariantLabel: {
        [standardVariant.label]: 1000
      },
      variants: karimnagar.variants,
      addons: [{ ...addons[0], quantity: 3 }]
    });

    expect(batch).not.toBeNull();
    const totals = computeBricksBatchTotals(batch!);
    expect(totals.totalPieces).toBe(1000);
    expect(totals.appliedSlab?.discount_percent).toBe(2.5);
    expect(totals.unloadingChargeInr).toBe(500);
    expect(totals.addonsTotalInr).toBe(3 * addons[0].unitPriceInr);
    expect(totals.vehicle?.label).toBe("Tractor Trolley");

    updateBricksBatchAddonQuantity(batch!.id, addons[0].id, 0);
    updateBricksBatchLineQuantity(batch!.id, standardVariant.label, 2500);
    const updated = readBricksCartBatches();
    expect(updated[0].addons).toHaveLength(0);
    expect(updated[0].lines[0].pieces).toBe(2500);
  });

  it("preserves live seller add-on storeProductId and sums unrounded CBM across sizes", () => {
    const birla = BRICKS_MASTER_CATALOG.find((i) => i.slug === "birla-aerocon")!;
    const v1 = birla.variants[0]; // 83.3 blocks/CBM
    const v2 = birla.variants[1]; // 55.5 blocks/CBM
    const mortar = computeBricksCrossSellItems({
      subCategory: "aac-blocks",
      totalPieces: 200,
      totalCbm: 3
    })[0];

    const batch = upsertBricksCartBatch({
      item: { ...birla, store_product_id: "sp-aac-1", store_id: "store-1" },
      uomPreference: "cbm",
      piecesByVariantLabel: {
        [v1.label]: 100, // 1.20048 CBM
        [v2.label]: 100  // 1.80180 CBM -> sum = 3.00228 -> 3.00 CBM
      },
      variants: birla.variants,
      addons: [
        {
          ...mortar,
          quantity: 2,
          storeProductId: "sp-mortar-99",
          storeId: "store-mortar-1",
          storeName: "Sri Mortar Supply"
        }
      ]
    });

    expect(batch).not.toBeNull();
    expect(batch!.addons[0].storeProductId).toBe("sp-mortar-99");
    const totals = computeBricksBatchTotals(batch!);
    expect(totals.totalCbm).toBe(3);
  });
});
