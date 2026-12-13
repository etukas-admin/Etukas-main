import { describe, expect, it } from "vitest";
import {
  calcTilePricePerBox,
  calculateMarbleRequirement,
  calculateTileRequirement,
  findTileSizePreset,
  formatSizeDisplay,
  getTileMarbleSafetyBanner,
  matchesTileMarbleFilters,
  sellerTileMarbleProductSchema,
  type TileMarbleMetadata
} from "../../types/tilesMarbles";

function makeTileMeta(
  overrides: Partial<TileMarbleMetadata> = {}
): TileMarbleMetadata {
  return {
    _kind: "tiles_marbles",
    productMode: "TILE",
    brand: "Kajaria",
    designName: "Pietra Grey Stone",
    bodyType: "Double Charge",
    application: "Floor & Wall",
    finish: "Matte",
    sizeMm: "600x1200",
    sizeFt: "2x4 ft",
    thicknessMm: 9,
    pricePerSqFt: 68,
    gstIncluded: true,
    sqFtPerBox: 16,
    piecesPerBox: 2,
    pricePerBox: 1088,
    weightPerBoxKg: 32,
    stockBoxes: 140,
    batchCode: "KAJ-26B",
    shadeVariation: "V2",
    flatImageUrl: "https://example.com/flat.jpg",
    roomViewImageUrl: "https://example.com/room.jpg",
    ...overrides
  };
}

function makeMarbleMeta(
  overrides: Partial<TileMarbleMetadata> = {}
): TileMarbleMetadata {
  return {
    _kind: "tiles_marbles",
    productMode: "MARBLE",
    brand: "Italian Marble",
    designName: "Statuario White",
    bodyType: "Italian Marble",
    application: "Floor & Wall",
    finish: "Polished",
    sizeMm: "2600x1600",
    sizeFt: "Large Slabs",
    thicknessMm: 18,
    pricePerSqFt: 450,
    gstIncluded: false,
    lotNumber: "LOT-402",
    availableLotSqFt: 1600,
    avgSlabSqFt: 50,
    origin: "Italian / Imported",
    flatImageUrl: "https://example.com/marble-flat.jpg",
    ...overrides
  };
}

describe("tilesMarblesUtils", () => {
  it("calculates box price and tile requirement with and without +10% wastage", () => {
    expect(calcTilePricePerBox(68, 16)).toBe(1088);

    const withWastage = calculateTileRequirement({
      areaSqFt: 200,
      sqFtPerBox: 16,
      pricePerSqFt: 68,
      weightPerBoxKg: 32,
      addWastage: true
    });
    // 200 + 10% = 220 sq ft / 16 = 13.75 => ceil = 14 boxes
    expect(withWastage.wastageSqFt).toBe(20);
    expect(withWastage.boxesNeeded).toBe(14);
    expect(withWastage.totalCoverageSqFt).toBe(224);
    expect(withWastage.approxWeightKg).toBe(448);
    expect(withWastage.pricePerBox).toBe(1088);
    expect(withWastage.totalPriceInr).toBe(14 * 1088);

    const noWastage = calculateTileRequirement({
      areaSqFt: 200,
      sqFtPerBox: 16,
      pricePerSqFt: 68,
      weightPerBoxKg: 32,
      addWastage: false
    });
    // 200 / 16 = 12.5 => ceil = 13 boxes
    expect(noWastage.wastageSqFt).toBe(0);
    expect(noWastage.boxesNeeded).toBe(13);
  });

  it("calculates marble requirement with +15% wastage, +7% skirting, and single-lot coverage", () => {
    const sufficient = calculateMarbleRequirement({
      areaSqFt: 1000,
      pricePerSqFt: 450,
      avgSlabSqFt: 50,
      availableLotSqFt: 1600,
      addWastage: true,
      addSkirting: true
    });
    // 1000 + 150 + 70 = 1220 sq. ft. => ceil(1220/50) = 25 slabs
    expect(sufficient.wastageSqFt).toBe(150);
    expect(sufficient.skirtingSqFt).toBe(70);
    expect(sufficient.totalSqFtToOrder).toBe(1220);
    expect(sufficient.approxSlabs).toBe(25);
    expect(sufficient.singleLotSufficient).toBe(true);
    expect(sufficient.shortfallSqFt).toBe(0);

    const shortfall = calculateMarbleRequirement({
      areaSqFt: 1600,
      pricePerSqFt: 450,
      avgSlabSqFt: 50,
      availableLotSqFt: 1600,
      addWastage: true,
      addSkirting: false
    });
    // 1600 + 240 = 1840 > 1600 => shortfall 240
    expect(shortfall.singleLotSufficient).toBe(false);
    expect(shortfall.shortfallSqFt).toBe(240);
  });

  it("filters tiles and marbles across mode, roomUse, sizeFt, finish, and brand", () => {
    const kajariaMatte = makeTileMeta();
    const orientbellGlossyWall = makeTileMeta({
      brand: "Orientbell",
      designName: "Carrara Light Wall",
      application: "Wall Only",
      finish: "Glossy",
      sizeFt: "1x2 ft",
      sizeMm: "300x600"
    });
    const statuarioMarble = makeMarbleMeta();

    expect(
      matchesTileMarbleFilters(kajariaMatte, "Kajaria Pietra Grey", {
        productMode: "TILE",
        roomUse: "Floor",
        sizeFt: "2x4 ft",
        finish: "Matte",
        brand: "Kajaria"
      })
    ).toBe(true);

    expect(
      matchesTileMarbleFilters(orientbellGlossyWall, "Orientbell Glossy Wall", {
        productMode: "TILE",
        roomUse: "Floor"
      })
    ).toBe(false);

    expect(
      matchesTileMarbleFilters(statuarioMarble, "Italian Marble Statuario", {
        productMode: "MARBLE",
        sizeFt: "Large Slabs",
        finish: "Polished"
      })
    ).toBe(true);
  });

  it("returns appropriate safety banners and formats sizes with feet first", () => {
    const glossyBanner = getTileMarbleSafetyBanner(
      makeTileMeta({ finish: "Glossy", application: "Wall Only" })
    );
    expect(glossyBanner.tone).toBe("amber");
    expect(glossyBanner.message).toContain("Anti-Skid");

    const marbleBanner = getTileMarbleSafetyBanner(makeMarbleMeta());
    expect(marbleBanner.tone).toBe("blue");

    expect(formatSizeDisplay("2x4 ft", "600x1200")).toBe("2×4 ft (600×1200 mm)");
    expect(findTileSizePreset("600x1200")?.sqFtPerBox).toBe(16);
  });

  it("validates partner TILE and MARBLE payloads with Zod schema", () => {
    const validTile = sellerTileMarbleProductSchema.safeParse({
      productMode: "TILE",
      brand: "Kajaria",
      designName: "Pietra Grey Stone",
      bodyType: "Double Charge",
      application: "Floor & Wall",
      finish: "Matte",
      sizeMm: "600x1200",
      sizeFt: "2x4 ft",
      thicknessMm: 9,
      pricePerSqFt: 68,
      gstIncluded: true,
      sqFtPerBox: 16,
      piecesPerBox: 2,
      weightPerBoxKg: 32,
      stockBoxes: 140,
      flatImageBase64: "data:image/jpeg;base64,AAAA"
    });
    expect(validTile.success).toBe(true);

    const missingLotMarble = sellerTileMarbleProductSchema.safeParse({
      productMode: "MARBLE",
      brand: "Italian Marble",
      designName: "Statuario",
      bodyType: "Italian Marble",
      application: "Floor & Wall",
      finish: "Polished",
      sizeMm: "2400x1500",
      sizeFt: "Large Slabs",
      thicknessMm: 18,
      pricePerSqFt: 450,
      gstIncluded: false,
      availableLotSqFt: 1200,
      flatImageBase64: "data:image/jpeg;base64,AAAA"
    });
    expect(missingLotMarble.success).toBe(false);
  });
});
