import { beforeEach, describe, expect, it } from "vitest";
import {
  BRICKS_MASTER_CATALOG,
  BRICKS_SUBCATEGORIES,
  buildDefaultVariantsForSubCategory,
  calculateBricksDeliveryChargeInr,
  calculateUnloadingChargeInr,
  calculateWallMaterialEstimate,
  cbmToBrass,
  cbmToPieces,
  computeBricksCrossSellItems,
  defaultBulkSlabsForSubCategory,
  getApplicableBulkSlab,
  piecesToCbm,
  recommendBricksVehicle,
  type BricksCatalogItem
} from "../../types/bricks";
import {
  clearBricksCartBatches,
  computeBricksBatchTotals,
  readBricksCartBatches,
  updateBricksBatchAddonQuantity,
  updateBricksBatchLineQuantity,
  upsertBricksCartBatch
} from "./bricksCartStore";

function makeSampleBricksItem(overrides?: Partial<BricksCatalogItem>): BricksCatalogItem {
  const subCategory = overrides?.sub_category ?? "red-clay-bricks";
  const variants =
    overrides?.variants ??
    buildDefaultVariantsForSubCategory({
      subCategory,
      slug: overrides?.slug ?? "kakinada-red-bricks",
      basePiecePriceInr: 10,
      baseCbmPriceInr: 4650
    });
  return {
    id: "listing-1",
    sub_category: subCategory,
    category_slug: subCategory,
    slug: "kakinada-red-bricks",
    name: "Kakinada 1st Class Clay Bricks",
    origin_or_brand: "Kakinada Kilns",
    origin_region: "Kakinada, Andhra Pradesh",
    area_name: "Kakinada",
    tagline: "Kiln fired clay bricks",
    is_code: "IS 1077",
    compressive_strength_mpa: "8.0 MPa",
    water_absorption: "< 15%",
    dry_density_kg_m3: "1,850 kg/m³",
    quick_spec_pill: '9" × 4" × 3" | Kiln Fired',
    badge_text: "Verified Yard Rate",
    monogram: "KK",
    accent_from: "#b91c1c",
    accent_to: "#7f1d1d",
    starting_price_per_piece_inr: 10,
    starting_price_per_cbm_inr: 4500,
    moq: 500,
    moq_unit: subCategory === "aac-blocks" ? "CBM" : "Bricks",
    moq_label: "MOQ: 500 Bricks",
    gst_percent: 12,
    show_breakage_note: true,
    supports_cbm_toggle: subCategory === "aac-blocks" || subCategory === "concrete-blocks",
    unloading: { mode: "extra", charge_per_1000_bricks_inr: 500 },
    delivery_charge_per_brick_per_km_inr: 0,
    delivery_radius_km: 50,
    bulk_slabs: defaultBulkSlabsForSubCategory(subCategory),
    variants,
    store_product_id: "sp-1",
    store_id: "store-1",
    store_name: "Kakinada Kiln Yard",
    store_city: "Kakinada",
    distance_km: 10,
    has_live_seller_listing: true,
    ...overrides
  };
}

describe("Bricks & Blocks domain calculations & categories", () => {
  it("exposes all 5 clean English sub-categories without Telugu or fixed regional catalog items", () => {
    expect(BRICKS_MASTER_CATALOG).toHaveLength(0);
    expect(BRICKS_SUBCATEGORIES.map((s) => s.slug)).toEqual([
      "red-clay-bricks",
      "fly-ash-bricks",
      "aac-blocks",
      "cement-bricks",
      "concrete-blocks"
    ]);
    const serialized = JSON.stringify(BRICKS_SUBCATEGORIES);
    expect(/[\u0C00-\u0C7F]/.test(serialized)).toBe(false);
    expect(serialized).not.toContain("Karimnagar");
    expect(serialized).not.toContain("East Godavari");
  });

  it("includes exact AAC block CBM conversion densities (83.3, 55.5, 41.6, 37 blocks/CBM)", () => {
    const aacVariants = buildDefaultVariantsForSubCategory({
      subCategory: "aac-blocks",
      slug: "aac-sample",
      baseCbmPriceInr: 4650
    });
    expect(aacVariants.map((v) => v.blocks_per_cbm)).toEqual([
      83.3, 55.5, 41.6, 37
    ]);
    expect(cbmToPieces(2, 41.6)).toBe(84);
    expect(piecesToCbm(416, 41.6)).toBe(10);
    expect(cbmToBrass(2.83168)).toBe(1);
  });

  it("computes Wall Area -> Brick/Block estimates with door/window deductions and +5% wastage buffer", () => {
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
        subCategory: "cement-bricks",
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

  it("computes contextual cross-sell add-ons for AAC Blocks vs Clay/Cement Bricks", () => {
    const aacAddons = computeBricksCrossSellItems({
      subCategory: "aac-blocks",
      totalPieces: 250,
      totalCbm: 6
    });
    expect(aacAddons).toHaveLength(1);
    expect(aacAddons[0].name).toContain("Polymer Block Jointing Mortar");
    expect(aacAddons[0].recommendedQty).toBe(4);

    const clayAddons = computeBricksCrossSellItems({
      subCategory: "cement-bricks",
      totalPieces: 2000,
      totalCbm: 4.44
    });
    expect(clayAddons).toHaveLength(2);
    expect(clayAddons[0].name).toContain("Cement");
    expect(clayAddons[1].name).toContain("Sand");
  });

  it("evaluates bulk slab discounts, unloading labor charges, and per-brick distance delivery charges", () => {
    const slabs = defaultBulkSlabsForSubCategory("red-clay-bricks");
    const slab = getApplicableBulkSlab({
      totalPieces: 3000,
      totalCbm: 6.67,
      slabs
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

    expect(
      calculateBricksDeliveryChargeInr({
        totalPieces: 1000,
        distanceKm: 20,
        ratePerBrickPerKmInr: 0.1
      })
    ).toBe(2000);
    expect(
      calculateBricksDeliveryChargeInr({
        totalPieces: 1000,
        distanceKm: null,
        ratePerBrickPerKmInr: 0.1
      })
    ).toBe(0);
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

  it("saves bricks + cross-sell add-ons, applies bulk discount, unloading & distance delivery charge", () => {
    const sample = makeSampleBricksItem({
      delivery_charge_per_brick_per_km_inr: 0.1,
      distance_km: 15
    });
    const standardVariant = sample.variants[0];
    const addons = computeBricksCrossSellItems({
      subCategory: "red-clay-bricks",
      totalPieces: 1000,
      totalCbm: 2.22
    });

    const batch = upsertBricksCartBatch({
      item: sample,
      uomPreference: "pieces",
      piecesByVariantLabel: {
        [standardVariant.label]: 1000
      },
      variants: sample.variants,
      addons: [{ ...addons[0], quantity: 3 }]
    });

    expect(batch).not.toBeNull();
    const totals = computeBricksBatchTotals(batch!);
    expect(totals.totalPieces).toBe(1000);
    expect(totals.appliedSlab?.discount_percent).toBe(2.5);
    expect(totals.unloadingChargeInr).toBe(500);
    expect(totals.deliveryChargeInr).toBe(1500);
    expect(totals.addonsTotalInr).toBe(3 * addons[0].unitPriceInr);
    expect(totals.vehicle?.label).toBe("Tractor Trolley");

    updateBricksBatchAddonQuantity(batch!.id, addons[0].id, 0);
    updateBricksBatchLineQuantity(batch!.id, standardVariant.label, 2500);
    const updated = readBricksCartBatches();
    expect(updated[0].addons).toHaveLength(0);
    expect(updated[0].lines[0].pieces).toBe(2500);
  });

  it("preserves live seller add-on storeProductId and sums unrounded CBM across sizes", () => {
    const aacItem = makeSampleBricksItem({
      sub_category: "aac-blocks",
      category_slug: "aac-blocks",
      slug: "aac-partner-blocks",
      name: "Partner AAC Blocks",
      moq: 5,
      moq_unit: "CBM",
      unloading: { mode: "included", charge_per_1000_bricks_inr: 0 },
      store_product_id: "sp-aac-1",
      store_id: "store-1"
    });
    const v1 = aacItem.variants[0]; // 83.3 blocks/CBM
    const v2 = aacItem.variants[1]; // 55.5 blocks/CBM
    const mortar = computeBricksCrossSellItems({
      subCategory: "aac-blocks",
      totalPieces: 200,
      totalCbm: 3
    })[0];

    const batch = upsertBricksCartBatch({
      item: aacItem,
      uomPreference: "cbm",
      piecesByVariantLabel: {
        [v1.label]: 100,
        [v2.label]: 100
      },
      variants: aacItem.variants,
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
