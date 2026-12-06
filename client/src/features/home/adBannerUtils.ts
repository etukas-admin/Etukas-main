import type { AdBannerImage } from "../../services/api";

export const DEFAULT_BANNER_ASPECT_RATIO = 16 / 9;
export const MIN_BANNER_ASPECT_RATIO = 1.5;
export const MAX_BANNER_ASPECT_RATIO = 4;

export function sortAdBanners(banners: readonly AdBannerImage[]): AdBannerImage[] {
  return [...banners].sort((a, b) => {
    if (a.bannerNumber !== b.bannerNumber) {
      return a.bannerNumber - b.bannerNumber;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function computeBannerAspectRatio(
  naturalWidth?: number,
  naturalHeight?: number
): number {
  if (
    !naturalWidth ||
    !naturalHeight ||
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0
  ) {
    return DEFAULT_BANNER_ASPECT_RATIO;
  }

  const ratio = naturalWidth / naturalHeight;
  return Math.min(MAX_BANNER_ASPECT_RATIO, Math.max(MIN_BANNER_ASPECT_RATIO, ratio));
}

export function getSafeSlideIndex(index: number, count: number): number {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  const normalized = Math.trunc(index);
  return ((normalized % count) + count) % count;
}
