import { Link } from "react-router-dom";
import { MapPin, Sparkles, Star, Truck } from "lucide-react";
import { useComplementarySuggestions } from "../../hooks/useMarketplace";
import { formatMoney } from "../../lib/utils";
import { marketplaceApi } from "../../services/api";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";
import { getSelectedAddress } from "../location/locationStore";

interface ComplementaryProductsStripProps {
  sourceCategory?: string;
  sourceCategories?: string[];
  excludeProductIds?: string[];
  cartStoreIds?: string[];
  title?: string;
  subtitle?: string;
  limit?: number;
}

export function ComplementaryProductsStrip({
  sourceCategory,
  sourceCategories,
  excludeProductIds,
  cartStoreIds,
  title = "Often Bought Together for Your Site",
  subtitle = "In-stock local materials deliverable to your construction site",
  limit = 6
}: ComplementaryProductsStripProps) {
  const address = getSelectedAddress();

  const suggestionsQuery = useComplementarySuggestions({
    sourceCategory,
    sourceCategories,
    excludeProductIds,
    cartStoreIds,
    city: address?.city || address?.district,
    latitude: address?.latitude,
    longitude: address?.longitude,
    limit
  });

  const items = suggestionsQuery.data?.items ?? [];
  if (suggestionsQuery.isLoading || items.length === 0) {
    return null;
  }

  return (
    <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-black text-gray-900 sm:text-lg">
            <Sparkles size={17} className="text-etukas-red" />
            <span>{title}</span>
          </h2>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
        <span className="rounded-full bg-etukas-pink px-2.5 py-1 text-[10px] font-bold text-etukas-red">
          Locally Ranked
        </span>
      </div>

      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {items.map((item, idx) => (
          <Link
            key={item.storeProductId}
            to={`/product/${encodeURIComponent(item.storeProductId)}`}
            onClick={() =>
              void marketplaceApi.logRankingEvents([
                {
                  eventType: "CLICK",
                  storeProductId: item.storeProductId,
                  storeId: item.storeId,
                  categorySlug: item.categorySlug,
                  surface: "cross_sell",
                  position: idx,
                  isPromoted: false,
                  distanceKm: item.distanceKm,
                  landedPriceMinor: item.estimatedLandedPriceMinor
                }
              ])
            }
            className="group flex w-52 shrink-0 flex-col justify-between rounded-xl border border-gray-200/80 bg-gray-50/40 p-3 transition hover:border-etukas-red hover:bg-white hover:shadow-md sm:w-56"
          >
            <div>
              <div className="relative overflow-hidden rounded-lg bg-white">
                <img
                  src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
                  alt={item.productName}
                  className="aspect-[4/3] w-full object-contain p-1"
                  onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                />
                {item.sameYardBonusApplied ? (
                  <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-extrabold text-white shadow-xs">
                    <Truck size={9} /> Same yard • Save delivery
                  </span>
                ) : null}
              </div>

              <span className="mt-2 inline-block rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-etukas-red">
                {item.reasonLabel}
              </span>
              <h3 className="mt-1 line-clamp-2 text-xs font-bold text-gray-900 group-hover:text-etukas-red">
                {item.productName}
              </h3>
              <p className="mt-0.5 truncate text-[11px] text-gray-500">{item.storeName}</p>
            </div>

            <div className="mt-2.5 border-t border-gray-100 pt-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-600">
                {item.distanceKm !== null ? (
                  <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                    <MapPin size={10} /> {item.distanceKm.toFixed(1)} km
                  </span>
                ) : null}
                {item.verifiedRating !== null ? (
                  <span className="inline-flex items-center gap-0.5 font-bold text-amber-700">
                    <Star size={10} className="fill-amber-400 text-amber-400" />
                    {item.verifiedRating.toFixed(1)} ({item.reviewsCount})
                  </span>
                ) : null}
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="tabular-nums text-sm font-black text-gray-900">
                  {formatMoney(item.priceMinor)}
                  <span className="text-[10px] font-normal text-gray-500">/{item.unit}</span>
                </span>
                <span className="text-[11px] font-bold text-etukas-red group-hover:underline">
                  View &rarr;
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
