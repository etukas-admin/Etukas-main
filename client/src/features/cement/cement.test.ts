import { beforeEach, describe, expect, it } from "vitest";
import {
  bagsToTons,
  brandMatchesStageFilter,
  calculateCementBagEstimate,
  calculateCementUnloadingInr,
  CEMENT_MASTER_BRANDS,
  getApplicableCementBulkSlab,
  getDefaultOpc53PriceForBrand,
  getNextCementBulkSlab,
  isBatchDateFresh,
  normalizeCementBulkSlabs,
  recommendCementVehicle,
  tonsToBags
} from "../../types/cement";
import {
  clearCementCartBatches,
  computeCementBatchTotals,
  readCementCartBatches,
  setCementBatchUnloading,
  updateCementBatchLineQuantity,
  upsertCementCartBatch
} from "./cementCartStore";

describe("Cement domain calculations & 14-brand master catalog", () => {
  it("exposes all 6 Tier-1 National and 8 TS/AP Regional cement brands", () => {
    const tier1 = CEMENT_MASTER_BRANDS.filter((b) => b.tier === "tier1");
    const regional = CEMENT_MASTER_BRANDS.filter((b) => b.tier === "regional");

    expect(tier1.map((b) => b.slug)).toEqual([
      "ultratech-cement",
      "bharathi-cement",
      "ramco-cement",
      "acc-cement",
      "ambuja-cement",
      "dalmia-cement"
    ]);

    expect(regional.map((b) => b.slug)).toEqual([
      "maha-cement",
      "nagarjuna-cement",
      "priya-cement",
      "penna-cement",
      "zuari-cement",
      "kcp-cement",
      "coromandel-king",
      "sagar-cement"
    ]);
  });

  it("converts Bags (50 kg) <-> Metric Tons (20 bags/MT) and evaluates batch freshness", () => {
    expect(bagsToTons(20)).toBe(1);
    expect(bagsToTons(100)).toBe(5);
    expect(tonsToBags(2.5)).toBe(50);

    const now = new Date("2026-12-06T00:00:00Z");
    expect(isBatchDateFresh("2026-11-20", now)).toBe(true);
    expect(isBatchDateFresh("2026-10-01", now)).toBe(false);
  });

  it("matches stage filters and computes dynamic bulk slab discounts & next slab hints", () => {
    const ultratech = CEMENT_MASTER_BRANDS.find(
      (b) => b.slug === "ultratech-cement"
    )!;
    expect(brandMatchesStageFilter(ultratech, "rcc")).toBe(true);
    expect(brandMatchesStageFilter(ultratech, "brickwork")).toBe(true);
    expect(brandMatchesStageFilter(ultratech, "waterproof")).toBe(true);

    expect(getApplicableCementBulkSlab(25, ultratech.bulk_slabs)?.discount_per_bag_inr).toBe(0);
    expect(getApplicableCementBulkSlab(50, ultratech.bulk_slabs)?.discount_per_bag_inr).toBe(12);
    expect(getApplicableCementBulkSlab(220, ultratech.bulk_slabs)?.discount_per_bag_inr).toBe(22);

    const next = getNextCementBulkSlab(40, ultratech.bulk_slabs);
    expect(next?.bagsNeeded).toBe(10);
    expect(next?.slab.discount_per_bag_inr).toBe(12);
  });

  it("recommends the right cement vehicle across 50 kg bag thresholds", () => {
    expect(recommendCementVehicle(0)).toBeNull();
    expect(recommendCementVehicle(25)?.label).toBe("Tata Ace / Auto");
    expect(recommendCementVehicle(80)?.label).toBe("DCM / Mini Truck");
    expect(recommendCementVehicle(180)?.label).toBe("6-Wheeler Lorry");
    expect(recommendCementVehicle(300)?.label).toBe("10-Wheeler Heavy Truck");
  });

  it("computes Cement Bag Calculator estimates for RCC, Brickwork, and Plastering", () => {
    const rcc = calculateCementBagEstimate({
      tab: "rcc",
      areaSqFt: 1000,
      slabThicknessInches: 5,
      concreteGrade: "M20"
    });
    expect(rcc.recommendedGrade).toBe("OPC 53");
    expect(rcc.recommendedBags).toBeGreaterThan(80);

    const brick = calculateCementBagEstimate({
      tab: "brickwork",
      wallAreaSqFt: 400,
      wallThickness: "9in"
    });
    expect(brick.recommendedGrade).toBe("PPC");
    expect(brick.recommendedBags).toBe(Math.ceil(Math.ceil(400 * 0.052) * 1.05));

    const plaster = calculateCementBagEstimate({
      tab: "plastering",
      plasterAreaSqFt: 800,
      plasterThicknessMm: "12mm"
    });
    expect(plaster.recommendedGrade).toBe("PPC");
    expect(plaster.recommendedBags).toBe(Math.ceil(Math.ceil(800 * 0.0095) * 1.05));
  });

  it("computes ground vs upper floor unloading charges accurately", () => {
    expect(
      calculateCementUnloadingInr({
        totalBags: 50,
        floor: "ground",
        unloading: { mode: "included", charge_per_bag_inr: 0, upper_floor_extra_per_bag_inr: 4 }
      })
    ).toBe(0);

    expect(
      calculateCementUnloadingInr({
        totalBags: 50,
        floor: "upper",
        upperFloorNumber: 2,
        unloading: { mode: "extra", charge_per_bag_inr: 3, upper_floor_extra_per_bag_inr: 4 }
      })
    ).toBe(50 * (3 + 8));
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

describe("cementCartStore multi-grade batch operations", () => {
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
    clearCementCartBatches();
  });

  it("groups multi-grade cement orders with HDPE/Laminated packaging and bulk slab savings", () => {
    const bharathi = CEMENT_MASTER_BRANDS.find((b) => b.slug === "bharathi-cement")!;
    const opc = bharathi.variants.find((v) => v.grade === "OPC 53")!;
    const ppc = bharathi.variants.find((v) => v.grade === "PPC")!;

    const batch = upsertCementCartBatch({
      brand: bharathi,
      uomPreference: "bags",
      bagsByVariantId: {
        [opc.id]: 40,
        [ppc.id]: 20
      },
      packagingByVariantId: {
        [opc.id]: "hdpe",
        [ppc.id]: "laminated"
      },
      variants: bharathi.variants,
      unloadingFloor: "ground",
      upperFloorNumber: 1
    });

    expect(batch).not.toBeNull();
    const totals = computeCementBatchTotals(batch!);
    expect(totals.totalBags).toBe(60);
    expect(totals.totalTons).toBe(3);
    expect(totals.slabDiscountPerBag).toBe(12);
    expect(totals.bulkSavingsInr).toBe(60 * 12);
    expect(totals.laminatedExtraTotalInr).toBe(20 * ppc.laminated_extra_per_bag_inr);
    expect(totals.vehicle?.label).toBe("DCM / Mini Truck");

    updateCementBatchLineQuantity(batch!.id, ppc.id, 0);
    const updated = readCementCartBatches();
    expect(updated[0].lines).toHaveLength(1);

    setCementBatchUnloading(batch!.id, "upper", 3);
    const withUpper = readCementCartBatches();
    expect(withUpper[0].unloadingFloor).toBe("upper");
    expect(withUpper[0].upperFloorNumber).toBe(3);
  });

  it("normalizes contiguous cement bulk slabs and extracts default OPC 53 rate", () => {
    const normalized = normalizeCementBulkSlabs([
      { min_bags: 200, discount_per_bag_inr: 22 },
      { min_bags: 50, discount_per_bag_inr: 12 },
      { min_bags: 10, discount_per_bag_inr: 0 }
    ]);
    expect(normalized).toEqual([
      { min_bags: 10, max_bags: 49, discount_per_bag_inr: 0, label: "10–49 Bags" },
      { min_bags: 50, max_bags: 199, discount_per_bag_inr: 12, label: "50–199 Bags" },
      { min_bags: 200, max_bags: null, discount_per_bag_inr: 22, label: "200+ Bags" }
    ]);

    const ultratech = CEMENT_MASTER_BRANDS.find((b) => b.slug === "ultratech-cement")!;
    expect(getDefaultOpc53PriceForBrand(ultratech)).toBe(
      ultratech.variants.find((v) => v.grade === "OPC 53")!.base_price_per_bag_inr
    );
  });
});
