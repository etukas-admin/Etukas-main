import { describe, expect, it } from "vitest";
import {
  DEFAULT_SEARCH_PLACEHOLDER,
  formatCartCount,
  getSearchPlaceholder,
  MOBILE_NAV_ITEMS,
  PRIMARY_NAV_ITEMS
} from "./navigationConfig";

describe("navigationConfig", () => {
  it("formats cart counts with a 99+ cap", () => {
    expect(formatCartCount(0)).toBe("0");
    expect(formatCartCount(5)).toBe("5");
    expect(formatCartCount(99)).toBe("99");
    expect(formatCartCount(100)).toBe("99+");
  });

  it("builds default and category-contextual search placeholders", () => {
    expect(getSearchPlaceholder()).toBe(DEFAULT_SEARCH_PLACEHOLDER);
    expect(getSearchPlaceholder(null)).toBe(DEFAULT_SEARCH_PLACEHOLDER);
    expect(getSearchPlaceholder("Cement")).toBe("Search in Cement...");
  });

  it("includes every primary nav item inside mobile drawer nav items without drift", () => {
    const mobileHrefs = MOBILE_NAV_ITEMS.map((item) => item.href);
    for (const primary of PRIMARY_NAV_ITEMS) {
      expect(mobileHrefs).toContain(primary.href);
    }
    expect(MOBILE_NAV_ITEMS.length).toBeGreaterThanOrEqual(PRIMARY_NAV_ITEMS.length);
  });
});
