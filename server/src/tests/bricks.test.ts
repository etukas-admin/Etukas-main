import { describe, expect, it } from "vitest";
import {
  BRICKS_MASTER_CATALOG,
  sellerBricksListingSchema
} from "@etukas/shared";
import {
  getBricksItemDetail,
  getMergedBricksCatalog
} from "../modules/bricks/bricks.store.js";

describe("Bricks & Blocks Catalog & Validation", () => {
  it("returns all 4 sub-categories including regional clay origins and 7 AAC brands", async () => {
    const allItems = await getMergedBricksCatalog();
    expect(allItems.length).toBeGreaterThanOrEqual(BRICKS_MASTER_CATALOG.length);

    const aacItems = await getMergedBricksCatalog({ subCategory: "aac-blocks" });
    expect(aacItems.length).toBeGreaterThanOrEqual(7);
    expect(aacItems.every((i) => i.sub_category === "aac-blocks")).toBe(true);
  });

  it("filters Bricks & Blocks catalog by search query and fetches detail by slug", async () => {
    const karimnagarList = await getMergedBricksCatalog({ q: "Karimnagar" });
    expect(karimnagarList.some((i) => i.slug === "karimnagar-red-bricks")).toBe(true);

    const detail = await getBricksItemDetail("aac-blocks", "birla-aerocon");
    expect(detail).not.toBeNull();
    expect(detail!.item.name).toBe("Birla Aerocon (HIL)");
    expect(detail!.item.variants).toHaveLength(4);

    const missing = await getBricksItemDetail("red-clay-bricks", "nonexistent-kiln");
    expect(missing).toBeNull();
  });

  it("validates seller Bricks & Blocks listing payload with Zod", () => {
    const valid = sellerBricksListingSchema.safeParse({
      subCategory: "red-clay-bricks",
      presetSlug: "karimnagar-red-bricks",
      title: "Karimnagar Wire-Cut 1st Class Red Bricks",
      originOrBrand: "Karimnagar",
      kilnMark: "SVB",
      isCode: "IS 1077",
      compressiveStrengthMpa: "8.5 MPa",
      pricingUnit: "piece",
      baseRateInr: 10,
      gstPercent: 12,
      gstIncluded: true,
      moq: 500,
      moqUnit: "Bricks",
      unloadingMode: "extra",
      unloadingChargePer1000Inr: 500,
      includeBreakageNote: true,
      deliveryRadiusKm: 40,
      bulkSlabs: [
        { minQty: 1000, unit: "pieces", discountPercent: 2.5, label: "1,000+ pcs" },
        { minQty: 3000, unit: "pieces", discountPercent: 5, label: "3,000+ pcs" }
      ],
      variants: [
        {
          label: '9" × 4" × 3" (Standard TS/AP Size)',
          shortLabel: '9" × 4" × 3"',
          dimensionsLabel: "228 × 101 × 76 mm",
          thicknessMm: 101,
          blocksPerCbm: 450,
          weightPerPieceKg: 3.1,
          pricePerPieceInr: 10,
          pricePerCbmInr: 4500,
          commonUse: "Main Walls",
          stockQuantity: 25000,
          minOrderQuantity: 1,
          isActive: true
        }
      ]
    });
    expect(valid.success).toBe(true);
  });
});
