import { MapPin, Star } from "lucide-react";
import { StoreProduct, getProductImageUrl } from "../../services/api";
import { formatMoney } from "../../lib/utils";

const DEFAULT_SUPPLY_IMAGE =
  "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=800&q=80";

// Deterministic ratings for rich marketplace presentation
export function getProductRating(id: string) {
  const hash = id.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const rating = (4.5 + (hash % 5) * 0.1).toFixed(1);
  const reviewsCount = 28 + (hash % 95);
  return { rating, reviewsCount };
}

interface MarketplaceProductCardProps {
  item: StoreProduct;
  onSelect?: (product: StoreProduct) => void;
}

/**
 * Shared marketplace product card used on both the Home Page and category catalog pages
 * so customers see the exact same card layout, pricing, and click-through behaviour.
 */
export function MarketplaceProductCard({ item, onSelect }: MarketplaceProductCardProps) {
  const discountMinor = item.discountMinor ?? 0;
  const originalMrp =
    discountMinor > 0
      ? item.priceMinor + discountMinor
      : Math.round(item.priceMinor * 1.18);
  const discountPercent = Math.max(
    5,
    Math.round(((originalMrp - item.priceMinor) / originalMrp) * 100)
  );
  const savingsAmount = originalMrp - item.priceMinor;
  const { rating, reviewsCount } = getProductRating(item.id);

  return (
    <article
      tabIndex={0}
      role="button"
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect?.(item);
        }
      }}
      onClick={() => onSelect?.(item)}
      className="group flex cursor-pointer flex-col justify-between overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-red-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-etukas-red/40"
    >
      {/* High-res Thumbnail & Overlay Tags */}
      <div className="relative aspect-square w-full overflow-hidden bg-gray-50">
        <img
          src={getProductImageUrl(
            item.product.images[0],
            item.product.id,
            DEFAULT_SUPPLY_IMAGE
          )}
          alt={item.product.images[0]?.altText || item.product.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_SUPPLY_IMAGE;
          }}
        />

        {/* Discount Tag */}
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          <span className="inline-flex items-center rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
            {discountPercent}% OFF
          </span>
        </div>

        {/* Category Label */}
        <div className="absolute right-2 top-2">
          <span className="rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-bold text-gray-800 shadow-sm backdrop-blur-sm">
            {item.product.category?.name ?? "Supplies"}
          </span>
        </div>

        {/* Verified Local Seller Banner on bottom */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 text-white">
          <div className="flex items-center justify-between text-[10px]">
            <span className="flex max-w-[130px] items-center gap-1 truncate font-semibold">
              <MapPin size={10} className="shrink-0 text-red-400" />
              <span className="truncate">{item.store.name}</span>
            </span>
            <span className="font-medium text-gray-200">
              {item.distanceKm != null ? `${item.distanceKm} km away` : item.deliveryEta}
            </span>
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          {/* Ratings & Stock Status */}
          <div className="flex items-center justify-between gap-1 text-[11px]">
            <span className="inline-flex items-center gap-1 font-bold text-amber-500">
              <Star size={12} className="fill-amber-400 text-amber-400" />
              <span className="text-gray-800">{rating}</span>
              <span className="font-normal text-gray-400">({reviewsCount})</span>
            </span>

            {item.stockQuantity > 20 ? (
              <span className="text-[10px] font-semibold text-emerald-600">
                In Stock ({item.stockQuantity})
              </span>
            ) : (
              <span className="text-[10px] font-bold text-amber-600">
                Only {item.stockQuantity} left
              </span>
            )}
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
            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-gray-500">
              {item.product.description}
            </p>
          )}

          {/* Updated Price & Delivery Range Note */}
          <p className="mt-1 text-[10px] text-gray-500">
            Delivers up to {item.deliveryRadiusKm ?? item.store.serviceRadiusKm ?? 25} km • Live seller price
          </p>
        </div>

        {/* Pricing Block & MOQ */}
        <div className="mt-3.5 border-t border-gray-100 pt-2.5">
          {item.product.tileMarbleMetadata ? (
            <>
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-1">
                  <span className="text-base font-extrabold text-gray-900 sm:text-lg">
                    ₹{item.product.tileMarbleMetadata.pricePerSqFt.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[11px] font-semibold text-gray-500">
                    / sq. ft.
                  </span>
                </div>
                <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-700">
                  {item.product.tileMarbleMetadata.sizeFt.replace(/x/gi, "×")}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[11px]">
                <span className="font-medium text-gray-500">
                  {item.product.tileMarbleMetadata.productMode === "TILE"
                    ? `₹${(item.product.tileMarbleMetadata.pricePerBox ?? Math.round(item.priceMinor / 100)).toLocaleString("en-IN")} / box`
                    : `Avg. slab: ${item.product.tileMarbleMetadata.avgSlabSqFt ?? 50} sq. ft.`}
                </span>
                <span className="text-[10px] font-semibold text-gray-500">
                  {item.product.tileMarbleMetadata.finish}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <div className="flex items-baseline gap-1">
                  <span className="text-base font-extrabold text-gray-900 sm:text-lg">
                    {formatMoney(item.priceMinor)}
                  </span>
                  <span className="text-[11px] font-semibold text-gray-500">
                    /{item.product.unit}
                  </span>
                </div>
                <span className="text-[11px] text-gray-400 line-through">
                  {formatMoney(originalMrp)}
                </span>
              </div>

              <div className="mt-0.5 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-emerald-600">
                  Save {formatMoney(savingsAmount)}
                </span>
                <span className="text-[10px] text-gray-500">
                  Min Order {item.minOrderQuantity}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
