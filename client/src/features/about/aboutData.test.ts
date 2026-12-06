import { describe, expect, it } from "vitest";
import {
  ABOUT_AUDIENCE_GROUPS,
  ABOUT_COMMITMENT_ITEMS,
  ABOUT_HOW_IT_WORKS,
  ABOUT_PRODUCT_CATEGORIES,
  ABOUT_SEO,
  ABOUT_STORY_PILLARS,
  ABOUT_STRUCTURED_DATA,
  ABOUT_SUPPLIER_TYPES,
  ABOUT_TRANSPARENCY_NOTE,
  ABOUT_WHY_CHOOSE
} from "./aboutData";

describe("About Us page content & SEO data", () => {
  it("exposes all 7 construction material categories with valid internal routes and images", () => {
    expect(ABOUT_PRODUCT_CATEGORIES).toHaveLength(7);
    expect(ABOUT_PRODUCT_CATEGORIES.map((c) => c.title)).toEqual([
      "Bricks & Blocks",
      "Cement",
      "Sand & Aggregates",
      "Steel & Iron",
      "Tiles & Flooring",
      "Paints & Finishes",
      "Cement Products & Other Materials"
    ]);

    for (const category of ABOUT_PRODUCT_CATEGORIES) {
      expect(category.href.startsWith("/")).toBe(true);
      expect(category.image.startsWith("/images/pngimages/")).toBe(true);
      expect(category.items.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("includes story pillars, audience groups, benefits, 5 workflow steps, partner types, and commitments", () => {
    expect(ABOUT_STORY_PILLARS).toHaveLength(3);
    expect(ABOUT_AUDIENCE_GROUPS).toHaveLength(5);
    expect(ABOUT_WHY_CHOOSE).toHaveLength(5);
    expect(ABOUT_HOW_IT_WORKS).toHaveLength(5);
    expect(ABOUT_HOW_IT_WORKS.map((s) => s.step)).toEqual(["01", "02", "03", "04", "05"]);
    expect(ABOUT_SUPPLIER_TYPES).toHaveLength(4);
    expect(ABOUT_COMMITMENT_ITEMS).toHaveLength(5);
  });

  it("provides accurate SEO metadata, JSON-LD structured data, and follows business accuracy rules", () => {
    expect(ABOUT_SEO.canonicalPath).toBe("/about");
    expect(ABOUT_SEO.title).toContain("About Etukas");
    expect(ABOUT_SEO.description).toContain("Andhra Pradesh");
    expect(ABOUT_SEO.keywords).toContain("building materials marketplace");

    const serialized = JSON.stringify({
      ABOUT_SEO,
      ABOUT_STRUCTURED_DATA,
      ABOUT_STORY_PILLARS,
      ABOUT_AUDIENCE_GROUPS,
      ABOUT_PRODUCT_CATEGORIES,
      ABOUT_WHY_CHOOSE,
      ABOUT_HOW_IT_WORKS,
      ABOUT_SUPPLIER_TYPES,
      ABOUT_COMMITMENT_ITEMS,
      ABOUT_TRANSPARENCY_NOTE
    });

    expect(serialized).toContain("Andhra Pradesh");
    expect(serialized).not.toContain("East Godavari");
    expect(serialized.toLowerCase()).toContain("independent suppliers");

    const forbiddenPhrases = [
      "nationwide delivery",
      "lowest price",
      "guaranteed delivery",
      "payment protection",
      "verified certification",
      "14+ brands",
      "10,000+"
    ];
    for (const phrase of forbiddenPhrases) {
      expect(serialized.toLowerCase()).not.toContain(phrase);
    }
  });
});
