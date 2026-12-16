import { describe, expect, it } from "vitest";
import type { StoreProduct } from "../../services/api";
import {
  buildBuildingSupplyTabs,
  filterBuildingSupplies,
  filterFlashDealProducts,
  formatDistanceLabel
} from "./homeUtils";

function makeStoreProduct(
  id: string,
  categorySlug: string,
  categoryName: string,
  discountMinor = 0
): StoreProduct {
  return {
    id,
    priceMinor: 10000,
    currency: "INR",
    discountMinor,
    stockQuantity: 100,
    minOrderQuantity: 1,
    deliveryEta: "Same day",
    store: {
      id: `store-${id}`,
      name: "Local Depot",
      city: "Hyderabad",
      state: "Telangana",
      serviceRadiusKm: 25
    },
    product: {
      id: `prod-${id}`,
      name: `Product ${id}`,
      description: `Description for ${id}`,
      unit: "unit",
      images: [],
      category: { id: `cat-${categorySlug}`, name: categoryName, slug: categorySlug, icon: "package" }
    }
  };
}

describe("homeUtils", () => {
  it("shows every category under All Supplies and filters strictly per category tab", () => {
    const products = [
      makeStoreProduct("1", "bricks-blocks", "Bricks and blocks"),
      makeStoreProduct("2", "cement", "Cement"),
      makeStoreProduct("3", "steel-iron-bars", "TMT Steel"),
      makeStoreProduct("4", "sand-aggregates", "Sand"),
      makeStoreProduct("5", "tiles-flooring", "Tiles & Flooring"),
      makeStoreProduct("6", "paints", "Paints & Finishes")
    ];

    const allSupplies = filterBuildingSupplies(products, "all");
    expect(allSupplies).toHaveLength(6);
    expect(allSupplies.map((item) => item.id)).toEqual(["1", "2", "3", "4", "5", "6"]);

    const cementOnly = filterBuildingSupplies(products, "cement");
    expect(cementOnly.map((item) => item.id)).toEqual(["2"]);

    // Empty category must return [] instead of falling back to unrelated items
    expect(filterBuildingSupplies(products, "plumbing")).toEqual([]);
    expect(filterBuildingSupplies(undefined, "all")).toEqual([]);
  });

  it("builds dynamic supply category tabs with accurate counts sorted by count", () => {
    const products = [
      makeStoreProduct("1", "cement", "Cement"),
      makeStoreProduct("2", "cement", "Cement"),
      makeStoreProduct("3", "bricks-blocks", "Bricks & Blocks"),
      makeStoreProduct("4", "sand-aggregates", "Sand")
    ];

    expect(buildBuildingSupplyTabs(products)).toEqual([
      { slug: "all", label: "All Supplies", count: 4 },
      { slug: "cement", label: "Cement", count: 2 },
      { slug: "bricks-blocks", label: "Bricks & Blocks", count: 1 },
      { slug: "sand-aggregates", label: "Sand", count: 1 }
    ]);
  });

  it("prioritizes fast-moving and discounted deals with a safe fallback", () => {
    const fastProduct = makeStoreProduct("1", "cement", "Cement");
    const discountedPaint = makeStoreProduct("2", "paints", "Paints", 500);
    const regularTile = makeStoreProduct("3", "tiles-flooring", "Tiles");

    expect(
      filterFlashDealProducts([fastProduct, discountedPaint, regularTile]).map((p) => p.id)
    ).toEqual(["1", "2"]);

    expect(filterFlashDealProducts([regularTile]).map((p) => p.id)).toEqual(["3"]);
    expect(filterFlashDealProducts([])).toEqual([]);
  });

  it("formats distance labels cleanly without showing 0 km away", () => {
    expect(formatDistanceLabel(0, "Same day")).toBe("Nearby");
    expect(formatDistanceLabel(0.24, "Same day")).toBe("Nearby");
    expect(formatDistanceLabel(4.52, "Same day")).toBe("4.5 km away");
    expect(formatDistanceLabel(4.52, "Same day", "")).toBe("4.5 km");
    expect(formatDistanceLabel(null, "2-4 hrs")).toBe("2-4 hrs");
    expect(formatDistanceLabel(undefined, "")).toBe("Local delivery");
  });
});
