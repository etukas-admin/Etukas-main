import { describe, expect, it } from "vitest";
import type { AdBannerImage } from "../../services/api";
import {
  computeBannerAspectRatio,
  DEFAULT_BANNER_ASPECT_RATIO,
  getSafeSlideIndex,
  MAX_BANNER_ASPECT_RATIO,
  MIN_BANNER_ASPECT_RATIO,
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
});
