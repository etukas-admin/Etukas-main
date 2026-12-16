import { useRef } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { StoreProduct, getProductImageUrl } from "../../services/api";
import { formatMoney } from "../../lib/utils";
import { Skeleton } from "../../components/ui/Skeleton";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";
import { filterFlashDealProducts, formatDistanceLabel } from "./homeUtils";

interface FlashDealsCarouselProps {
  products?: StoreProduct[];
  isLoading?: boolean;
  locationCity?: string;
  onProductSelect?: (product: StoreProduct) => void;
}

export function FlashDealsCarousel({ products, isLoading, locationCity, onProductSelect }: FlashDealsCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const scrollAmount = direction === "left" ? -320 : 320;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  const flashProducts = filterFlashDealProducts(products);

  return (
    <section className="relative mx-auto max-w-7xl px-3 py-3 sm:px-4 sm:py-5 lg:px-6">
      {/* Header with Title and Scroll Controls */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-bold tracking-tight text-gray-900 sm:text-lg">
              Fast-Moving Building Materials
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Live Rates
            </span>
          </div>
          <p className="mt-0.5 line-clamp-1 text-[11px] text-gray-500 sm:text-xs">
            Cement, TMT steel, bricks &amp; sand delivering to {locationCity || "your area"}
          </p>
        </div>

        {/* Desktop Controls & View All */}
        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/products"
            className="whitespace-nowrap text-xs font-semibold text-etukas-red hover:underline"
          >
            View all &rarr;
          </Link>
          <div className="hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={() => scroll("left")}
              aria-label="Scroll left"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:bg-gray-100 hover:text-etukas-red active:scale-95"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              aria-label="Scroll right"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition hover:bg-gray-100 hover:text-etukas-red active:scale-95"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Scroll Track */}
      <div
        ref={scrollRef}
        tabIndex={0}
        aria-label="Fast-moving building materials carousel"
        className="no-scrollbar flex gap-3 overflow-x-auto scroll-smooth py-1 snap-x snap-mandatory focus:outline-none focus-visible:ring-2 focus-visible:ring-etukas-red/20 rounded-xl"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {isLoading
          ? Array.from({ length: 5 }).map((_, index) => (
              <div
                key={index}
                className="w-[210px] shrink-0 snap-start rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:w-[248px]"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-lg" />
                <Skeleton className="mt-3 h-4 w-3/4" />
                <Skeleton className="mt-2 h-3 w-1/2" />
                <div className="mt-4 flex items-center justify-between">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
              </div>
            ))
          : flashProducts.length === 0 ? (
            <div className="w-full rounded-xl border border-dashed border-gray-200 bg-gray-50/80 p-6 text-center">
              <p className="text-sm font-bold text-gray-800">
                No sellers currently deliver materials to {locationCity || "your location"}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Only products whose seller delivery radius covers your site are displayed here.
              </p>
              <Link
                to="/location"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                <MapPin size={13} /> Change Delivery Location
              </Link>
            </div>
          ) : flashProducts.map((item) => {
              const discountMinor = item.discountMinor ?? 0;
              const hasRealDiscount = discountMinor > 0;
              const originalMrp = hasRealDiscount ? item.priceMinor + discountMinor : 0;
              const discountPercent = hasRealDiscount
                ? Math.max(1, Math.round((discountMinor / originalMrp) * 100))
                : 0;
              const distanceLabel = formatDistanceLabel(item.distanceKm, item.deliveryEta, "");

              return (
                <article
                  key={item.id}
                  tabIndex={0}
                  role="button"
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onProductSelect?.(item);
                    }
                  }}
                  onClick={() => onProductSelect?.(item)}
                  className="group relative flex w-[210px] shrink-0 snap-start cursor-pointer flex-col justify-between rounded-xl border border-gray-200 bg-white p-2.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-etukas-red/40 sm:w-[248px] sm:p-3"
                >
                  {/* Top Image & Floating Badges */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-gray-50">
                    <img
                      src={getProductImageUrl(
                        item.product.images[0],
                        item.product.id,
                        FALLBACK_PRODUCT_IMAGE
                      )}
                      alt={item.product.images[0]?.altText || item.product.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                      onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                    />

                    {/* Real Discount Badge */}
                    {hasRealDiscount && (
                      <div className="absolute left-2 top-2">
                        <span className="inline-flex items-center rounded-md bg-etukas-red px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                          {discountPercent}% OFF
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="mt-2.5 flex flex-1 flex-col justify-between">
                    <div>
                      {/* Local Seller Tag */}
                      <div className="flex items-center justify-between gap-1.5 text-[11px] text-gray-500">
                        <span className="flex min-w-0 items-center gap-1 truncate font-medium">
                          <MapPin size={11} className="shrink-0 text-etukas-red" />
                          <span className="truncate">{item.store.name}</span>
                        </span>
                        <span className="shrink-0 rounded bg-green-50 px-1.5 py-0.5 text-[10px] font-bold text-green-700">
                          {distanceLabel}
                        </span>
                      </div>

                      {/* Product Title */}
                      <span
                        className="mt-1.5 block line-clamp-2 text-xs font-bold leading-snug text-gray-900 transition-colors group-hover:text-etukas-red sm:text-sm"
                        title={item.product.name}
                      >
                        {item.product.name}
                      </span>

                      {/* Product Description */}
                      {item.product.description && item.product.description !== item.product.name && (
                        <p className="mt-1 line-clamp-1 text-[11px] leading-relaxed text-gray-500">
                          {item.product.description}
                        </p>
                      )}

                      {/* Stock status indicator */}
                      <div className="mt-1 text-[11px] text-gray-500">
                        {item.stockQuantity > 50 ? (
                          <span className="flex items-center gap-1.5 font-medium text-emerald-600">
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" /> Available in local yard
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 font-medium text-amber-600">
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-500" /> Low stock: {item.stockQuantity} left
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Price */}
                    <div className="mt-3 border-t border-gray-100 pt-2">
                      <div className="flex items-baseline gap-1">
                        <span className="tabular-nums text-base font-extrabold text-gray-900 sm:text-lg">
                          {formatMoney(item.priceMinor)}
                        </span>
                        <span className="text-[11px] font-semibold text-gray-500">
                          /{item.product.unit}
                        </span>
                      </div>
                      {hasRealDiscount && (
                        <div className="tabular-nums text-[11px] text-gray-400 line-through">
                          MRP {formatMoney(originalMrp)}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
      </div>
    </section>
  );
}

