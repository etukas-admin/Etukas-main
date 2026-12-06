import { type TouchEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { AdBannerImage } from "../../services/api";
import { cn } from "../../lib/utils";
import {
  computeBannerAspectRatio,
  DEFAULT_BANNER_ASPECT_RATIO,
  getSafeSlideIndex,
  sortAdBanners
} from "./adBannerUtils";

type AdBannerDisplayProps = {
  images: AdBannerImage[];
  section: number;
  className?: string;
  autoSlide?: boolean;
};

const SWIPE_THRESHOLD_PX = 40;

export function AdBannerDisplay({
  images,
  section,
  className,
  autoSlide = true
}: AdBannerDisplayProps) {
  const sortedImages = useMemo(() => sortAdBanners(images), [images]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [aspectRatiosById, setAspectRatiosById] = useState<Record<string, number>>({});
  const touchStartXRef = useRef<number | null>(null);

  const slideCount = sortedImages.length;
  const safeActiveSlide = getSafeSlideIndex(activeSlide, slideCount);

  useEffect(() => {
    setActiveSlide((prev) => getSafeSlideIndex(prev, slideCount));
  }, [slideCount]);

  useEffect(() => {
    if (!autoSlide || slideCount < 2 || isPaused) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlide((current) => getSafeSlideIndex(current + 1, slideCount));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [autoSlide, isPaused, slideCount]);

  const handleImageLoad = useCallback((id: string, img: HTMLImageElement) => {
    const ratio = computeBannerAspectRatio(img.naturalWidth, img.naturalHeight);
    setAspectRatiosById((prev) => (prev[id] === ratio ? prev : { ...prev, [id]: ratio }));
  }, []);

  const goPrev = useCallback(() => {
    setActiveSlide((current) => getSafeSlideIndex(current - 1, slideCount));
  }, [slideCount]);

  const goNext = useCallback(() => {
    setActiveSlide((current) => getSafeSlideIndex(current + 1, slideCount));
  }, [slideCount]);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = event.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    setIsPaused(false);
    if (startX === null || slideCount < 2) {
      return;
    }
    const endX = event.changedTouches[0]?.clientX;
    if (typeof endX !== "number") {
      return;
    }
    const deltaX = endX - startX;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      if (deltaX < 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  if (slideCount === 0) {
    return null;
  }

  const activeImage = sortedImages[safeActiveSlide];
  const activeAspectRatio =
    (activeImage && aspectRatiosById[activeImage.id]) ?? DEFAULT_BANNER_ASPECT_RATIO;

  return (
    <div
      className={cn("mx-auto w-full", className)}
      aria-label={`Homepage ad banners, section ${section}`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="group relative w-full overflow-hidden rounded-2xl bg-gray-100 shadow-sm transition-[aspect-ratio] duration-300"
        style={{ aspectRatio: String(activeAspectRatio) }}
      >
        <div
          className="absolute inset-y-0 left-0 flex transition-transform duration-700 ease-in-out motion-reduce:transition-none"
          style={{
            width: `${slideCount * 100}%`,
            transform: `translateX(-${safeActiveSlide * (100 / slideCount)}%)`
          }}
        >
          {sortedImages.map((image) => (
            <Link
              key={image.id}
              to="/products"
              style={{ width: `${100 / slideCount}%` }}
              className="focus-ring relative block h-full flex-none overflow-hidden"
            >
              <img
                src={image.imageUrl}
                alt={`Sponsored banner ${image.bannerNumber}`}
                onLoad={(event) => handleImageLoad(image.id, event.currentTarget)}
                className="h-full w-full object-cover object-center"
              />
              <span className="absolute right-2.5 top-2.5 rounded bg-black/55 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white sm:right-3 sm:top-3 sm:px-2.5 sm:py-1">
                AD
              </span>
            </Link>
          ))}
        </div>

        {slideCount > 1 ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous banner"
              className="focus-ring absolute left-2.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-xs transition hover:bg-black/65 group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next banner"
              className="focus-ring absolute right-2.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white opacity-0 backdrop-blur-xs transition hover:bg-black/65 group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronRight size={18} />
            </button>
          </>
        ) : null}
      </div>

      {slideCount > 1 ? (
        <div
          className="mt-2.5 flex items-center justify-center gap-1.5"
          aria-label={`Choose section ${section} banner`}
        >
          {sortedImages.map((image, index) => (
            <button
              key={image.id}
              type="button"
              aria-label={`Show banner ${image.bannerNumber}`}
              aria-current={index === safeActiveSlide}
              onClick={() => setActiveSlide(index)}
              className={`focus-ring h-1.5 rounded-full transition-all ${
                index === safeActiveSlide
                  ? "w-8 bg-etukas-black"
                  : "w-4 bg-gray-300 hover:bg-gray-400"
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
