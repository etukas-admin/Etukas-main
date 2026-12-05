import { describe, expect, it } from "vitest";
import {
  CEMENT_MASTER_BRANDS,
  sellerCementListingSchema
} from "@etukas/shared";
import {
  getCementBrandDetail,
  getMergedCementBrands
} from "../modules/cement/cement.store.js";

describe("Cement Catalog & Validation", () => {
  it("returns all 14 Tier-1 & TS/AP Regional cement brands and filters by stage & tier", async () => {
    const allBrands = await getMergedCementBrands();
    expect(allBrands.length).toBeGreaterThanOrEqual(CEMENT_MASTER_BRANDS.length);

    const tier1 = await getMergedCementBrands({ tier: "tier1" });
    expect(tier1.length).toBeGreaterThanOrEqual(6);
    expect(tier1.every((b) => b.tier === "tier1")).toBe(true);

    const waterproof = await getMergedCementBrands({ stage: "waterproof" });
    expect(waterproof.length).toBeGreaterThanOrEqual(10);
  });

  it("fetches brand detail by slug and returns null for unknown slug", async () => {
    const detail = await getCementBrandDetail("maha-cement");
    expect(detail).not.toBeNull();
    expect(detail!.brand.name).toBe("Maha Cement");
    expect(detail!.brand.variants.some((v) => v.grade === "OPC 53")).toBe(true);
    expect(detail!.brand.variants.some((v) => v.grade === "PPC")).toBe(true);

    const missing = await getCementBrandDetail("nonexistent-cement-brand");
    expect(missing).toBeNull();
  });

  it("validates seller Cement listing payload with Zod", () => {
    const valid = sellerCementListingSchema.safeParse({
      brandSlug: "ultratech-cement",
      brandName: "UltraTech Cement",
      tier: "tier1",
      baseBagPriceInr: 345,
      gstIncluded: true,
      gstPercent: 28,
      moqBags: 10,
      batchDate: "2026-11-28",
      unloadingMode: "extra",
      unloadingChargePerBagInr: 3,
      upperFloorExtraPerBagInr: 4,
      deliveryRadiusKm: 35,
      bulkSlabs: [
        { minBags: 50, maxBags: 199, discountPerBagInr: 12, label: "50–199 Bags" },
        { minBags: 200, maxBags: null, discountPerBagInr: 22, label: "200+ Bags" }
      ],
      variants: [
        {
          grade: "OPC 53",
          name: "OPC 53 Grade (50 kg)",
          isCode: "IS 269",
          bestFor: "RCC Slabs & Columns",
          stageTags: ["rcc"],
          basePricePerBagInr: 345,
          laminatedExtraPerBagInr: 8,
          packagingSupport: "both",
          defaultPackaging: "hdpe",
          stockBags: 500,
          minOrderBags: 1,
          isActive: true
        }
      ]
    });
    expect(valid.success).toBe(true);
  });
});
