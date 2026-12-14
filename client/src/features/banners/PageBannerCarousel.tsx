import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type TouchEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { AD_BANNER_DEFAULT_LINK, resolveAdBannerHref } from "@etukas/shared";
import type { AdBannerImage } from "../../services/api";
import { cn } from "../../lib/utils";
import {
  AD_BANNER_AUTO_SLIDE_MS,
  computeBannerAspectRatio,
  evaluateSwipeDirection,
  getSafeSlideIndex,
  resolveStableBannerAspectRatio,
  sortAdBanners
} from "../home/adBannerUtils";

export type PageBannerCarouselProps = {
  images: AdBannerImage[];
  section: number;
  pageLabel?: string;
  defaultLink?: string;
  className?: string;
  wrapperClassName?: string;
  wrapperAriaLabel?: string;
  wrapperAriaLabelledBy?: string;
  wrapperHeader?: ReactNode;
  autoSlide?: boolean;
  ariaLabel?: string;
};

export function PageBannerCarousel({
  images,
  section,
  pageLabel = "Promotional",
  defaultLink = AD_BANNER_DEFAULT_LINK,
  className,
  wrapperClassName,
  wrapperAriaLabel,
  wrapperAriaLabelledBy,
  wrapperHeader,
  autoSlide = true,
  ariaLabel
}: PageBannerCarouselProps) {
  const sortedImages = useMemo(() => sortAdBanners(images), [images]);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [aspectRatiosById, setAspectRatiosById] = useState<Record<string, number>>({});
  const [failedImageIds, setFailedImageIds] = useState<Record<string, true>>({});

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const dragAxisRef = useRef<"horizontal" | "vertical" | null>(null);
  const didDragRef = useRef(false);
  const didDragResetTimerRef = useRef<number | null>(null);

  const visibleImages = useMemo(
    () => sortedImages.filter((image) => !failedImageIds[image.id]),
    [failedImageIds, sortedImages]
  );

  // Prune stale failed image IDs whenever the banner list updates (e.g. re-uploads).
  useEffect(() => {
    setFailedImageIds((prev) => {
      const currentIds = new Set(sortedImages.map((image) => image.id));
      let changed = false;
      const next: Record<string, true> = {};
      for (const id of Object.keys(prev)) {
        if (currentIds.has(id)) {
          next[id] = true;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [sortedImages]);

  const slideCount = visibleImages.length;
  const safeActiveSlide = getSafeSlideIndex(activeSlide, slideCount);
  const isAutoPlaying = autoSlide && !prefersReducedMotion && slideCount >= 2 && !isPaused;

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);
    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    setActiveSlide((prev) => getSafeSlideIndex(prev, slideCount));
  }, [slideCount]);

  useEffect(() => {
    return () => {
      if (didDragResetTimerRef.current !== null) {
        window.clearTimeout(didDragResetTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isAutoPlaying) {
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveSlide((current) => getSafeSlideIndex(current + 1, slideCount));
    }, AD_BANNER_AUTO_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [isAutoPlaying, safeActiveSlide, slideCount]);

  const handleImageLoad = useCallback((id: string, img: HTMLImageElement) => {
    const ratio = computeBannerAspectRatio(img.naturalWidth, img.naturalHeight);
    setAspectRatiosById((prev) => (prev[id] === ratio ? prev : { ...prev, [id]: ratio }));
  }, []);

  const handleImageError = useCallback((id: string) => {
    setFailedImageIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const goPrev = useCallback(() => {
    setActiveSlide((current) => getSafeSlideIndex(current - 1, slideCount));
  }, [slideCount]);

  const goNext = useCallback(() => {
    setActiveSlide((current) => getSafeSlideIndex(current + 1, slideCount));
  }, [slideCount]);

  const clearDidDragResetTimer = () => {
    if (didDragResetTimerRef.current !== null) {
      window.clearTimeout(didDragResetTimerRef.current);
      didDragResetTimerRef.current = null;
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    clearDidDragResetTimer();
    const touch = event.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    dragAxisRef.current = null;
    didDragRef.current = false;
    setDragOffsetPx(0);
    setIsDragging(false);
    setIsPaused(true);
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.touches[0];
    if (!start || !touch || slideCount < 2) {
      return;
    }
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    if (!dragAxisRef.current) {
      if (Math.abs(deltaX) > Math.abs(deltaY) * 1.1 && Math.abs(deltaX) > 8) {
        dragAxisRef.current = "horizontal";
      } else if (Math.abs(deltaY) > 10) {
        dragAxisRef.current = "vertical";
      }
    }

    if (dragAxisRef.current === "horizontal") {
      didDragRef.current = true;
      setIsDragging(true);
      setDragOffsetPx(Math.max(-140, Math.min(140, deltaX)));
    }
  };

  const finishTouch = (deltaX: number, deltaY: number) => {
    touchStartRef.current = null;
    dragAxisRef.current = null;
    setDragOffsetPx(0);
    setIsDragging(false);
    setIsPaused(false);
    if (didDragRef.current) {
      clearDidDragResetTimer();
      didDragResetTimerRef.current = window.setTimeout(() => {
        didDragRef.current = false;
        didDragResetTimerRef.current = null;
      }, 350);
    }
    if (slideCount < 2) return;
    const direction = evaluateSwipeDirection(deltaX, deltaY);
    if (direction === "next") {
      goNext();
    } else if (direction === "prev") {
      goPrev();
    }
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const touch = event.changedTouches[0];
    if (!start || !touch) {
      finishTouch(0, 0);
      return;
    }
    finishTouch(touch.clientX - start.x, touch.clientY - start.y);
  };

  const handleTouchCancel = () => {
    clearDidDragResetTimer();
    touchStartRef.current = null;
    dragAxisRef.current = null;
    didDragRef.current = false;
    setDragOffsetPx(0);
    setIsDragging(false);
    setIsPaused(false);
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      typeof target.matches === "function" &&
      target.matches(":focus-visible")
    ) {
      setIsPaused(true);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsPaused(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (slideCount < 2) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  };

  const handleSlideClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (didDragRef.current) {
      event.preventDefault();
      clearDidDragResetTimer();
      didDragRef.current = false;
    }
  };

  if (sortedImages.length === 0 || slideCount === 0) {
    return null;
  }

  const stableAspectRatio = resolveStableBannerAspectRatio(visibleImages, aspectRatiosById);
  const trackTransform = `translateX(calc(-${safeActiveSlide * (100 / slideCount)}% + ${dragOffsetPx}px))`;

  const carouselNode = (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel ?? `${pageLabel} banners, section ${section}`}
      tabIndex={slideCount > 1 ? 0 : undefined}
      className={cn("focus-ring mx-auto w-full rounded-2xl", className)}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      <div
        className="group relative w-full overflow-hidden rounded-2xl bg-gray-100 shadow-[0_2px_12px_rgba(17,17,17,0.08)] transition-[aspect-ratio] duration-300"
        style={{ aspectRatio: String(stableAspectRatio) }}
      >
        <div
          className={cn(
            "absolute inset-y-0 left-0 flex will-change-transform motion-reduce:transition-none",
            !isDragging && "transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          )}
          style={{
            width: `${slideCount * 100}%`,
            transform: trackTransform
          }}
        >
          {visibleImages.map((image) => {
            const { href, isExternal } = resolveAdBannerHref(image.linkUrl, defaultLink);
            // Privacy: never read or render `nickname` in customer-facing alt text.
            const altText =
              image.title?.trim() || `${pageLabel} promotional banner ${image.bannerNumber}`;
            const slideClassName =
              "focus-ring relative block h-full flex-none select-none overflow-hidden";
            const slideContent = (
              <img
                src={image.imageUrl}
                alt={altText}
                draggable={false}
                onLoad={(event) => handleImageLoad(image.id, event.currentTarget)}
                onError={() => handleImageError(image.id)}
                className="h-full w-full object-cover object-center"
              />
            );

            return isExternal ? (
              <a
                key={image.id}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleSlideClick}
                style={{ width: `${100 / slideCount}%` }}
                className={slideClassName}
              >
                {slideContent}
              </a>
            ) : (
              <Link
                key={image.id}
                to={href}
                onClick={handleSlideClick}
                style={{ width: `${100 / slideCount}%` }}
                className={slideClassName}
              >
                {slideContent}
              </Link>
            );
          })}
        </div>

        {slideCount > 1 ? (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous banner"
              className="focus-ring absolute left-2.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-gray-900 opacity-0 shadow-md backdrop-blur-xs transition hover:bg-white group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next banner"
              className="focus-ring absolute right-2.5 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-gray-900 opacity-0 shadow-md backdrop-blur-xs transition hover:bg-white group-hover:opacity-100 focus-visible:opacity-100 sm:flex"
            >
              <ChevronRight size={18} />
            </button>
          </>
        ) : null}
      </div>

      {/* Signature Flipkart-style animated capsule progress indicator */}
      {slideCount > 1 ? (
        <div
          className="mt-2.5 flex items-center justify-center gap-1.5"
          aria-label={ariaLabel ? `Choose ${ariaLabel}` : `Choose ${pageLabel} banner`}
        >
          {visibleImages.map((image, index) => {
            const isCurrent = index === safeActiveSlide;
            const buttonLabel =
              image.title?.trim() || `${pageLabel} banner ${image.bannerNumber}`;
            return (
              <button
                key={image.id}
                type="button"
                aria-label={`Show ${buttonLabel}`}
                aria-current={isCurrent}
                onClick={() => setActiveSlide(index)}
                className={cn(
                  "focus-ring relative h-1 overflow-hidden rounded-full transition-all duration-300",
                  isCurrent
                    ? "w-8 bg-gray-200"
                    : "w-3.5 bg-gray-200 hover:bg-gray-300"
                )}
              >
                {isCurrent ? (
                  autoSlide && !prefersReducedMotion ? (
                    <span
                      key={`${safeActiveSlide}-${slideCount}`}
                      className="etukas-banner-progress-fill block h-full w-full rounded-full bg-gray-900"
                      style={{
                        animationDuration: `${AD_BANNER_AUTO_SLIDE_MS}ms`,
                        animationPlayState: isAutoPlaying ? "running" : "paused"
                      }}
                    />
                  ) : (
                    <span className="block h-full w-full rounded-full bg-gray-900" />
                  )
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  if (wrapperClassName) {
    return (
      <section
        aria-label={wrapperAriaLabelledBy ? undefined : wrapperAriaLabel}
        aria-labelledby={wrapperAriaLabelledBy}
        className={wrapperClassName}
      >
        {wrapperHeader}
        {carouselNode}
      </section>
    );
  }

  return carouselNode;
}
