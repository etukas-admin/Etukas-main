import { AD_BANNER_ASPECT_RATIO, resolveAdBannerHref, sanitizeAdBannerLink } from "@etukas/shared";
import type { AdBannerImage } from "../../services/api";

export const DEFAULT_BANNER_ASPECT_RATIO = AD_BANNER_ASPECT_RATIO;
export const MIN_BANNER_ASPECT_RATIO = 1.5;
export const MAX_BANNER_ASPECT_RATIO = 4;

export const AD_BANNER_AUTO_SLIDE_MS = 4500;
export const AD_BANNER_SWIPE_THRESHOLD_PX = 40;
export const AD_BANNER_SWIPE_AXIS_RATIO = 1.2;

export { resolveAdBannerHref, sanitizeAdBannerLink };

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

/**
 * Evaluates a touch gesture delta and returns slide direction only for deliberate
 * horizontal swipes (preventing vertical page scrolling from triggering slide changes).
 */
export function evaluateSwipeDirection(
  deltaX: number,
  deltaY: number,
  threshold = AD_BANNER_SWIPE_THRESHOLD_PX
): "next" | "prev" | null {
  if (!Number.isFinite(deltaX) || !Number.isFinite(deltaY)) {
    return null;
  }
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);
  if (absX < threshold || absX <= absY * AD_BANNER_SWIPE_AXIS_RATIO) {
    return null;
  }
  return deltaX < 0 ? "next" : "prev";
}

/**
 * Locks the carousel aspect ratio to the first available loaded banner in sorted order
 * so container height never jumps between slides.
 */
export function resolveStableBannerAspectRatio(
  images: readonly AdBannerImage[],
  ratiosById: Readonly<Record<string, number>>
): number {
  for (const image of images) {
    const ratio = ratiosById[image.id];
    if (typeof ratio === "number" && Number.isFinite(ratio)) {
      return ratio;
    }
  }
  return DEFAULT_BANNER_ASPECT_RATIO;
}
