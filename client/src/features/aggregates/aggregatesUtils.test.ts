import { describe, expect, it } from "vitest";
import {
  buildAggregateQualityBadges,
  estimateAggregateLoadForWork,
  matchesAggregateSizeChip,
  matchesAggregateVehicleChip,
  suggestVehicleLoadPricesFromBaseRate,
  type AggregateMetadata
} from "../../types/aggregates";

function makeAggregateMeta(
  overrides: Partial<AggregateMetadata> = {}
): AggregateMetadata {
  return {
    _kind: "aggregates",
    aggregate_size: "20mm",
    size_badge: "20 mm",
    crushing_type: "vsi_cubical",
    is_383_compliant: true,
    quality_badges: ["VSI Cubical", "IS 383:2016", "Low Dust"],
    pricing_unit: "tonne",
    base_price_inr: 950,
    vehicle_load_pricing: {
      tipper_10t: {
        enabled: true,
        price_inr: 11500,
        capacity_tonnes: 10,
        label: "6-Tyre Tipper (10T)"
      },
      lorry_18t: {
        enabled: true,
        price_inr: 19800,
        capacity_tonnes: 18,
        label: "10-Tyre Lorry (18T)"
      }
    },
    transport_charge_mode: "included",
    transport_rate_per_km_inr: 0,
    delivery_radius_km: 35,
    moq_value: 5,
    moq_unit: "Tonnes",
    transit_pass_included: true,
    in_stock: true,
    ...overrides
  };
}

describe("aggregatesUtils", () => {
  it("matches aggregate size chips accurately including combined gsb_dust chip", () => {
    const meta20 = makeAggregateMeta({ aggregate_size: "20mm" });
    const metaGsb = makeAggregateMeta({ aggregate_size: "gsb", size_badge: "GSB" });
    const metaDust = makeAggregateMeta({
      aggregate_size: "stone_dust",
      size_badge: "Stone Dust"
    });

    expect(matchesAggregateSizeChip(meta20, "", "all")).toBe(true);
    expect(matchesAggregateSizeChip(meta20, "", "20mm")).toBe(true);
    expect(matchesAggregateSizeChip(meta20, "", "12mm")).toBe(false);

    expect(matchesAggregateSizeChip(metaGsb, "", "gsb_dust")).toBe(true);
    expect(matchesAggregateSizeChip(metaDust, "", "gsb_dust")).toBe(true);
    expect(matchesAggregateSizeChip(meta20, "", "gsb_dust")).toBe(false);
  });

  it("matches vehicle load chips including 18-20T lorry group", () => {
    const meta18 = makeAggregateMeta();
    const meta20Only = makeAggregateMeta({
      vehicle_load_pricing: {
        lorry_20t: {
          enabled: true,
          price_inr: 21800,
          capacity_tonnes: 20,
          label: "12-Tyre Lorry (20T)"
        }
      }
    });

    expect(matchesAggregateVehicleChip(meta18, "all")).toBe(true);
    expect(matchesAggregateVehicleChip(meta18, "tipper_10t")).toBe(true);
    expect(matchesAggregateVehicleChip(meta18, "tractor_3_5t")).toBe(false);
    expect(matchesAggregateVehicleChip(meta18, "lorry_18_20t")).toBe(true);
    expect(matchesAggregateVehicleChip(meta20Only, "lorry_18_20t")).toBe(true);
  });

  it("builds expected quality badges from crushing type and IS 383:2016 compliance", () => {
    expect(buildAggregateQualityBadges("vsi_cubical", true)).toEqual([
      "VSI Cubical",
      "IS 383:2016",
      "Low Dust"
    ]);
    expect(buildAggregateQualityBadges("jaw_crushed", false)).toEqual([
      "Jaw Crushed"
    ]);
    expect(buildAggregateQualityBadges("washed", true)).toEqual([
      "Washed / Dust-Free",
      "IS 383:2016",
      "Low Dust"
    ]);
  });

  it("suggests rounded vehicle load prices from per-tonne base rate", () => {
    expect(suggestVehicleLoadPricesFromBaseRate(950, "tonne")).toEqual({
      tractor_3_5t: 3300,
      tipper_10t: 9500,
      lorry_18t: 17100,
      lorry_20t: 19000
    });
    expect(suggestVehicleLoadPricesFromBaseRate(0, "tonne")).toEqual({
      tractor_3_5t: 0,
      tipper_10t: 0,
      lorry_18t: 0,
      lorry_20t: 0
    });
  });

  it("estimates stone size and truck type from plain work type and area", () => {
    const smallRepair = estimateAggregateLoadForWork("flooring", 200);
    expect(smallRepair.recommendedSize).toBe("12mm");
    expect(smallRepair.recommendedVehicleChip).toBe("tractor_3_5t");

    const houseSlab = estimateAggregateLoadForWork("slab", 1000);
    expect(houseSlab.recommendedSize).toBe("20mm");
    expect(houseSlab.estimatedTonnes).toBe(25);
    expect(houseSlab.recommendedVehicleChip).toBe("lorry_18_20t");
  });
});
