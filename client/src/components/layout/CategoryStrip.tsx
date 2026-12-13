import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Package } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCategories } from "../../hooks/useMarketplace";
import {
  buildOrderedMaterialCategories,
  FOR_YOU_CATEGORY_SLUG,
  getCategoryHref,
  getCategoryIconComponent,
  resolveActiveCategorySlug,
  resolveCategoryImage,
  type CategoryIconComponent
} from "../../features/categories/categoryVisuals";
import { ForYouIcon } from "../icons/CategoryIcons";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";
import { cn } from "../../lib/utils";

type CategoryStripProps = {
  isCompact?: boolean;
};

type CategoryStripItem = {
  slug: string;
  name: string;
  href: string;
  isForYou?: boolean;
  imageUrl?: string | null;
  IconComponent?: CategoryIconComponent | null;
};

export function CategoryStrip({ isCompact = false }: CategoryStripProps) {
  const location = useLocation();
  const categoriesQuery = useCategories();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const materialCategories = useMemo(
    () => buildOrderedMaterialCategories(categoriesQuery.data ?? []),
    [categoriesQuery.data]
  );

  const stripItems = useMemo<CategoryStripItem[]>(() => {
    const forYouItem: CategoryStripItem = {
      slug: FOR_YOU_CATEGORY_SLUG,
      name: "For You",
      href: getCategoryHref(FOR_YOU_CATEGORY_SLUG),
      isForYou: true
    };

    const catalogItems: CategoryStripItem[] = materialCategories.map((category) => ({
      slug: category.slug,
      name: category.name,
      href: getCategoryHref(category.slug),
      imageUrl: resolveCategoryImage(category),
      IconComponent: getCategoryIconComponent(category.slug)
    }));

    return [forYouItem, ...catalogItems];
  }, [materialCategories]);

  const activeSlug = resolveActiveCategorySlug(location.pathname, location.search);

  const updateScrollButtons = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollContainerRef.current;
    if (!el) return;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateScrollButtons);
      observer.observe(el);
    }
    window.addEventListener("resize", updateScrollButtons, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [stripItems.length, updateScrollButtons]);

  useEffect(() => {
    if (!activeSlug) return;
    const activeEl = itemRefs.current[activeSlug];
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center"
      });
    }
  }, [activeSlug]);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 280, behavior: "smooth" });
  };

  return (
    <nav
      aria-label="Shop by category"
      className={cn(
        "sticky top-[var(--etukas-header-height,0px)] z-30 w-full border-b border-gray-200/80 bg-white/95 backdrop-blur-sm transition-shadow duration-300 md:static md:bg-white md:shadow-none md:backdrop-blur-none",
        isCompact && "shadow-[0_4px_12px_-6px_rgba(17,17,17,0.12)]"
      )}
    >
      <div className="relative mx-auto max-w-7xl px-2 sm:px-3 md:px-4 lg:px-6">
        {canScrollLeft ? (
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label="Scroll categories left"
            className="focus-ring absolute left-1 top-1/2 z-20 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-gray-700 shadow-md transition hover:border-etukas-red/40 hover:text-etukas-red md:flex"
          >
            <ChevronLeft size={16} />
          </button>
        ) : null}

        <div
          ref={scrollContainerRef}
          onScroll={updateScrollButtons}
          className="category-strip flex items-stretch gap-1 overflow-x-auto scroll-smooth sm:gap-2 md:gap-2.5 lg:justify-between"
        >
          {stripItems.map((item) => {
            const isActive = activeSlug === item.slug;
            const IconComponent = item.IconComponent;

            return (
              <Link
                key={item.slug}
                ref={(el) => {
                  itemRefs.current[item.slug] = el;
                }}
                to={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  if (!isActive) {
                    window.scrollTo({ top: 0, behavior: "auto" });
                  }
                }}
                className={cn(
                  "focus-ring group relative flex min-w-[68px] shrink-0 flex-col items-center justify-start px-1.5 text-center transition-all duration-200 sm:min-w-[76px] md:min-w-[82px] md:px-2",
                  isCompact ? "pb-1.5 pt-1.5 md:py-2.5" : "pb-2 pt-2 md:py-2.5"
                )}
              >
                <div
                  className={cn(
                    "relative mx-auto flex items-center justify-center rounded-2xl transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95",
                    isCompact
                      ? "h-8 w-8 md:h-11 md:w-11"
                      : "h-11 w-11 sm:h-12 sm:w-12 md:h-11 md:w-11 lg:h-12 lg:w-12",
                    isActive
                      ? "bg-etukas-pink/90 shadow-2xs ring-1 ring-etukas-red/25"
                      : "bg-gray-50/80 ring-1 ring-transparent group-hover:-translate-y-0.5 group-hover:bg-etukas-pink/50"
                  )}
                >
                  {item.isForYou ? (
                    <ForYouIcon
                      size={isCompact ? 26 : 38}
                      className="h-[82%] w-[82%] transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="h-[84%] w-[84%] object-contain drop-shadow-2xs transition-transform duration-200 group-hover:scale-110"
                      loading="eager"
                      onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                    />
                  ) : IconComponent ? (
                    <IconComponent
                      size={isCompact ? 24 : 36}
                      className="h-[82%] w-[82%] transition-transform duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <Package size={isCompact ? 18 : 22} className="text-etukas-red" />
                  )}
                </div>

                <span
                  className={cn(
                    "mt-1 line-clamp-2 max-w-[68px] text-[10.5px] leading-[1.15] transition-colors sm:max-w-[74px] sm:text-[11px] md:mt-1.5 md:max-w-[84px] md:text-[11.5px]",
                    isActive
                      ? "font-extrabold text-etukas-red"
                      : "font-semibold text-gray-700 group-hover:text-etukas-red"
                  )}
                >
                  {item.name}
                </span>

                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-etukas-red transition-all duration-200",
                    isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                  )}
                />
              </Link>
            );
          })}
        </div>

        {canScrollRight ? (
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label="Scroll categories right"
            className="focus-ring absolute right-1 top-1/2 z-20 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white/95 text-gray-700 shadow-md transition hover:border-etukas-red/40 hover:text-etukas-red md:flex"
          >
            <ChevronRight size={16} />
          </button>
        ) : null}
      </div>
    </nav>
  );
}
