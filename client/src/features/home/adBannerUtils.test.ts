import { describe, expect, it } from "vitest";
import {
  formatAdminBannerSlotLabel,
  getAdBannerPageConfig,
  getAdBannerSectionsForPage,
  isValidAdBannerSectionForPage
} from "@etukas/shared";
import type { AdBannerImage } from "../../services/api";
import {
  computeBannerAspectRatio,
  DEFAULT_BANNER_ASPECT_RATIO,
  evaluateSwipeDirection,
  getSafeSlideIndex,
  MAX_BANNER_ASPECT_RATIO,
  MIN_BANNER_ASPECT_RATIO,
  resolveAdBannerHref,
  resolveStableBannerAspectRatio,
  sanitizeAdBannerLink,
  sortAdBanners
} from "./adBannerUtils";

function makeBanner(
  overrides: Partial<AdBannerImage> & Pick<AdBannerImage, "id" | "bannerNumber">
): AdBannerImage {
  return {
    section: 2,
    imageUrl: `https://example.com/${overrides.id}.jpg`,
    contentType: "image/jpeg",
    sizeBytes: 120000,
    isCurrent: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides
  };
}

describe("adBannerUtils", () => {
  it("sorts banners by bannerNumber ascending without mutating input", () => {
    const input = [
      makeBanner({ id: "b3", bannerNumber: 3 }),
      makeBanner({ id: "b1", bannerNumber: 1, createdAt: "2026-12-02T10:00:00.000Z" }),
      makeBanner({ id: "b2", bannerNumber: 2 }),
      makeBanner({ id: "b1-old", bannerNumber: 1, createdAt: "2026-12-01T10:00:00.000Z" })
    ];

    const sorted = sortAdBanners(input);
    expect(sorted.map((b) => b.id)).toEqual(["b1-old", "b1", "b2", "b3"]);
    expect(input[0].id).toBe("b3");
  });

  it("computes and clamps natural banner aspect ratios safely", () => {
    expect(computeBannerAspectRatio(undefined, undefined)).toBeCloseTo(
      DEFAULT_BANNER_ASPECT_RATIO
    );
    expect(computeBannerAspectRatio(0, 900)).toBeCloseTo(DEFAULT_BANNER_ASPECT_RATIO);
    expect(DEFAULT_BANNER_ASPECT_RATIO).toBeCloseTo(3198 / 1560);
    expect(computeBannerAspectRatio(3198, 1560)).toBeCloseTo(2.05);
    expect(computeBannerAspectRatio(1600, 780)).toBeCloseTo(1600 / 780);
    expect(computeBannerAspectRatio(1600, 900)).toBeCloseTo(16 / 9);
    expect(computeBannerAspectRatio(2100, 700)).toBeCloseTo(3);

    // Tall/square upload gets clamped to minimum banner ratio so it doesn't stretch vertically
    expect(computeBannerAspectRatio(800, 800)).toBe(MIN_BANNER_ASPECT_RATIO);
    // Ultra-wide strip gets clamped to max ratio
    expect(computeBannerAspectRatio(3000, 400)).toBe(MAX_BANNER_ASPECT_RATIO);
  });

  it("clamps carousel indices with safe modulo wrap-around", () => {
    expect(getSafeSlideIndex(0, 0)).toBe(0);
    expect(getSafeSlideIndex(2, 0)).toBe(0);
    expect(getSafeSlideIndex(0, 3)).toBe(0);
    expect(getSafeSlideIndex(3, 3)).toBe(0);
    expect(getSafeSlideIndex(-1, 3)).toBe(2);
    expect(getSafeSlideIndex(5, 3)).toBe(2);
  });

  it("only treats deliberate horizontal gestures as swipes so vertical scrolling does not change slides", () => {
    expect(evaluateSwipeDirection(-60, 10)).toBe("next");
    expect(evaluateSwipeDirection(60, -8)).toBe("prev");
    expect(evaluateSwipeDirection(-25, 0)).toBeNull();
    expect(evaluateSwipeDirection(-50, 90)).toBeNull();
    expect(evaluateSwipeDirection(45, 45)).toBeNull();
  });

  it("stabilizes aspect ratio to the first available loaded banner in sorted order", () => {
    const banners = [
      makeBanner({ id: "b1", bannerNumber: 1 }),
      makeBanner({ id: "b2", bannerNumber: 2 })
    ];

    expect(resolveStableBannerAspectRatio(banners, {})).toBeCloseTo(
      DEFAULT_BANNER_ASPECT_RATIO
    );
    expect(resolveStableBannerAspectRatio(banners, { b2: 2.5 })).toBe(2.5);
    expect(resolveStableBannerAspectRatio(banners, { b1: 1.8, b2: 3.2 })).toBe(1.8);
  });

  it("sanitizes ad banner links and falls back safely to /products", () => {
    expect(sanitizeAdBannerLink(" /products/cement ")).toBe("/products/cement");
    expect(sanitizeAdBannerLink("https://etukas.com/offers?ref=ad")).toBe(
      "https://etukas.com/offers?ref=ad"
    );
    expect(sanitizeAdBannerLink("//evil.com/phish")).toBeNull();
    expect(sanitizeAdBannerLink("javascript:alert(1)")).toBeNull();
    expect(sanitizeAdBannerLink("http://insecure.example.com")).toBeNull();

    expect(resolveAdBannerHref(null)).toEqual({ href: "/products", isExternal: false });
    expect(resolveAdBannerHref("javascript:alert(1)")).toEqual({
      href: "/products",
      isExternal: false
    });
    expect(resolveAdBannerHref("/products/cement")).toEqual({
      href: "/products/cement",
      isExternal: false
    });
    expect(resolveAdBannerHref("https://partner.example.com/promo")).toEqual({
      href: "https://partner.example.com/promo",
      isExternal: true
    });
  });

  it("provides page-specific banner configs, valid section checks, and admin nickname formatting", () => {
    expect(getAdBannerPageConfig("bricks-blocks")).toMatchObject({
      key: "bricks-blocks",
      label: "Bricks Page Banners",
      defaultLink: "/products/bricks-blocks"
    });
    expect(getAdBannerPageConfig("unknown-page").key).toBe("home");

    expect(getAdBannerSectionsForPage("home")).toHaveLength(3);
    expect(getAdBannerSectionsForPage("cement")).toHaveLength(1);
    expect(isValidAdBannerSectionForPage("home", 2)).toBe(true);
    expect(isValidAdBannerSectionForPage("bricks-blocks", 1)).toBe(true);
    expect(isValidAdBannerSectionForPage("bricks-blocks", 3)).toBe(false);

    expect(formatAdminBannerSlotLabel(1, "Monsoon Offer")).toBe("Banner 1 (Monsoon Offer)");
    expect(formatAdminBannerSlotLabel(2, "   ")).toBe("Banner 2");
    expect(formatAdminBannerSlotLabel(3)).toBe("Banner 3");

    expect(getAdBannerPageConfig("partner-hub")).toMatchObject({
      key: "partner-hub",
      audience: "partner",
      defaultLink: "/partner-hub"
    });
    expect(getAdBannerPageConfig("partner-dashboard")).toMatchObject({
      key: "partner-dashboard",
      audience: "partner",
      defaultLink: "/partner-dashboard"
    });
    expect(getAdBannerSectionsForPage("partner-hub")).toHaveLength(1);
    expect(getAdBannerSectionsForPage("partner-dashboard")).toHaveLength(1);

    expect(getAdBannerPageConfig("technicians")).toMatchObject({
      key: "technicians",
      label: "Technicians Page Banners",
      audience: "customer",
      defaultLink: "/technicians"
    });
    expect(isValidAdBannerSectionForPage("technicians", 1)).toBe(true);
    expect(isValidAdBannerSectionForPage("technicians", 2)).toBe(false);

    expect(getAdBannerPageConfig("machinery")).toMatchObject({
      key: "machinery",
      label: "Machinery Page Banners",
      audience: "customer",
      defaultLink: "/products?category=machinery"
    });
    expect(isValidAdBannerSectionForPage("machinery", 1)).toBe(true);
    expect(isValidAdBannerSectionForPage("machinery", 2)).toBe(false);
  });
});
