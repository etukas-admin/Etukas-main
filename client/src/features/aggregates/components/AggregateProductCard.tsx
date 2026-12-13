import { useMemo, useState } from "react";
import { Check, Clock, MapPin, ShieldCheck, ShoppingCart, Truck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  getProductImageUrl,
  getStoredUser,
  marketplaceApi,
  type StoreProduct
} from "../../../services/api";
import { queryKeys } from "../../../lib/queryKeys";
import {
  AGGREGATE_VEHICLE_LOADS,
  getAggregatePricingUnitShort,
  type AggregateMetadata,
  type AggregateVehicleLoadKey
} from "../../../types/aggregates";
import { createSafeImageHandler } from "../../../utils/imageFallback";
import { cn } from "../../../lib/utils";

const FALLBACK_AGGREGATE_IMAGE = "/images/categories/stones-aggregates.webp";

interface AggregateProductCardProps {
  item: StoreProduct;
  onAddedToast?: (msg: string) => void;
}

export function AggregateProductCard({
  item,
  onAddedToast
}: AggregateProductCardProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const meta = (item.product.aggregateMetadata ??
    (item.product.tmtMetadata as (AggregateMetadata & { _kind?: string }) | undefined) ??
    null) as AggregateMetadata | null;

  const enabledLoads = useMemo(() => {
    const pricing = meta?.vehicle_load_pricing ?? {};
    return AGGREGATE_VEHICLE_LOADS.filter((load) => {
      const entry = pricing[load.key];
      return Boolean(entry?.enabled && entry.price_inr > 0);
    }).map((load) => ({
      key: load.key,
      label: load.shortLabel,
      capacityTonnes: load.capacityTonnes,
      priceInr: pricing[load.key]!.price_inr
    }));
  }, [meta]);

  const [selectedLoadKey, setSelectedLoadKey] = useState<AggregateVehicleLoadKey | "unit">(
    enabledLoads.length > 0 && meta?.pricing_unit === "vehicle_load"
      ? enabledLoads[0].key
      : "unit"
  );
  const [isAdding, setIsAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [isOrdering, setIsOrdering] = useState(false);

  const selectedLoad =
    selectedLoadKey !== "unit"
      ? enabledLoads.find((l) => l.key === selectedLoadKey) ?? null
      : null;

  const unitLabel = meta?.pricing_unit
    ? getAggregatePricingUnitShort(meta.pricing_unit)
    : item.product.unit || "Tonne";

  const baseRateInr =
    meta?.base_price_inr && meta.base_price_inr > 0
      ? meta.base_price_inr
      : Math.round(item.priceMinor / 100);

  const activePriceInr = selectedLoad ? selectedLoad.priceInr : baseRateInr;
  const activeUnitDisplay = selectedLoad ? selectedLoad.label : unitLabel;
  const moqQty = selectedLoad
    ? 1
    : Math.max(1, meta?.moq_value ?? item.minOrderQuantity ?? 1);

  const imageUrl = getProductImageUrl(
    item.product.images?.[0],
    item.product.id,
    FALLBACK_AGGREGATE_IMAGE
  );

  const sizeBadge = meta?.size_badge || item.product.name.match(/\b(40|20|12|10|6)\s*mm\b/i)?.[0] || "Aggregate";
  const qualityBadges =
    meta?.quality_badges && meta.quality_badges.length > 0
      ? meta.quality_badges
      : ["IS 383:2016"];

  const isVerifiedCrusher =
    item.sellerCompliance?.verifiedCrusherOrMdl ?? true;

  const transportLabel =
    meta?.transport_charge_mode === "extra_per_km" &&
    meta.transport_rate_per_km_inr > 0
      ? `+ ₹${meta.transport_rate_per_km_inr}/km Transport`
      : "Transport Included";

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const user = getStoredUser();
    if (!user) {
      onAddedToast?.("Please sign in to add aggregates to your cart.");
      setTimeout(() => navigate("/login"), 900);
      return;
    }

    setIsAdding(true);
    try {
      await marketplaceApi.addToCart(item.id, moqQty);
      await queryClient.invalidateQueries({ queryKey: queryKeys.cart.all });
      setJustAdded(true);
      onAddedToast?.(`Added ${item.product.name} to cart`);
      setTimeout(() => setJustAdded(false), 2000);
    } catch (err: any) {
      onAddedToast?.(err?.message || "Could not add item to cart");
    } finally {
      setIsAdding(false);
    }
  };

  const handleOrderNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsOrdering(true);
    const directItem = {
      id: `direct-${item.id}-${selectedLoad?.key ?? "unit"}`,
      storeProductId: item.id,
      productName: selectedLoad
        ? `${item.product.name} — ${selectedLoad.label}`
        : item.product.name,
      unit: selectedLoad ? "Load" : unitLabel,
      quantity: moqQty,
      priceMinor: Math.max(100, Math.round(activePriceInr * 100)),
      imageUrl,
      category: "Crushed Stone & Aggregates",
      storeId: item.store.id,
      storeName: item.store.name,
      ...(selectedLoad
        ? {
            variantId: selectedLoad.key,
            variantLabel: selectedLoad.label
          }
        : {})
    };
    setIsOrdering(false);
    navigate("/checkout", { state: { directItem } });
  };

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs transition hover:border-etukas-red/40 hover:shadow-md">
      <div>
        {/* Image + Size Badge + ETA */}
        <Link
          to={`/product/${encodeURIComponent(item.id)}`}
          className="relative block aspect-[16/10] w-full overflow-hidden bg-gray-100"
        >
          <img
            src={imageUrl}
            alt={item.product.name}
            className="h-full w-full object-cover transition duration-300 hover:scale-105"
            loading="lazy"
            onError={createSafeImageHandler(FALLBACK_AGGREGATE_IMAGE)}
          />
          <span className="absolute left-2.5 top-2.5 inline-flex items-center rounded-lg bg-etukas-red px-2.5 py-1 text-xs font-black tracking-wide text-white shadow-sm">
            {sizeBadge}
          </span>
          <span className="absolute bottom-2 right-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-gray-800 shadow-xs">
            <Clock size={10} className="text-etukas-red" />
            {item.deliveryEta || "Same Day"}
          </span>
        </Link>

        {/* Body */}
        <div className="p-3.5 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/product/${encodeURIComponent(item.id)}`}
              className="line-clamp-1 text-sm font-black text-gray-900 hover:text-etukas-red sm:text-base"
            >
              {item.product.name}
            </Link>
            {item.distanceKm != null && (
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                {item.distanceKm} km away
              </span>
            )}
          </div>

          {/* Quality Badges */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {qualityBadges.map((badge) => (
              <span
                key={badge}
                className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-bold text-gray-700"
              >
                {badge}
              </span>
            ))}
          </div>

          {/* Seller Info + Verified Crusher / MDL Tag */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
            <p className="flex min-w-0 items-center gap-1 text-xs font-semibold text-gray-600">
              <MapPin size={12} className="shrink-0 text-etukas-red" />
              <span className="truncate">
                {item.store.name} • {item.store.city}
              </span>
            </p>
            {isVerifiedCrusher && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                <ShieldCheck size={10} /> Verified Crusher / MDL
              </span>
            )}
          </div>

          {/* Flexible Pricing Box */}
          <div className="mt-3 flex items-baseline justify-between rounded-xl border border-gray-100 bg-gray-50/80 px-3 py-2">
            <div>
              <span className="text-lg font-black text-gray-900 sm:text-xl">
                ₹{activePriceInr.toLocaleString("en-IN")}
              </span>
              <span className="ml-1 text-xs font-bold text-gray-600">
                / {activeUnitDisplay}
              </span>
            </div>
            <span className="text-[11px] font-bold text-gray-500">
              MOQ: {moqQty} {selectedLoad ? "Load" : meta?.moq_unit || unitLabel}
            </span>
          </div>

          {/* Vehicle Load Options */}
          {enabledLoads.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
                Order by Vehicle Load
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {baseRateInr > 0 && meta?.pricing_unit !== "vehicle_load" && (
                  <button
                    type="button"
                    onClick={() => setSelectedLoadKey("unit")}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-[11px] font-bold transition",
                      selectedLoadKey === "unit"
                        ? "border-etukas-red bg-red-50 text-etukas-red"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    ₹{baseRateInr.toLocaleString("en-IN")}/{unitLabel}
                  </button>
                )}
                {enabledLoads.map((load) => (
                  <button
                    key={load.key}
                    type="button"
                    onClick={() => setSelectedLoadKey(load.key)}
                    className={cn(
                      "rounded-lg border px-2 py-1 text-[11px] font-bold transition",
                      selectedLoadKey === load.key
                        ? "border-etukas-red bg-red-50 text-etukas-red"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    {load.label} - ₹{load.priceInr.toLocaleString("en-IN")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Logistics Info */}
          <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-gray-500">
            <span className="inline-flex items-center gap-1">
              <Truck size={12} className="text-etukas-red" />
              {transportLabel}
            </span>
            <span>Radius: {item.deliveryRadiusKm ?? 30} km</span>
          </div>

          {/* Combo Cross-Sell */}
          {item.alsoSuppliesSand && (
            <Link
              to="/products/sand-aggregates"
              className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900 hover:bg-amber-100"
            >
              Also supplies M-Sand &amp; P-Sand →
            </Link>
          )}
        </div>
      </div>

      {/* CTAs */}
      <div className="grid grid-cols-2 gap-2 border-t border-gray-100 bg-gray-50/50 p-3">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isAdding || !item.stockQuantity}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-extrabold text-gray-800 transition hover:border-etukas-red/40 hover:text-etukas-red disabled:opacity-50"
        >
          {justAdded ? (
            <>
              <Check size={14} className="text-emerald-600" />
              <span>Added</span>
            </>
          ) : (
            <>
              <ShoppingCart size={14} />
              <span>{isAdding ? "Adding..." : "Add to Cart"}</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleOrderNow}
          disabled={isOrdering || !item.stockQuantity}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-etukas-red px-3 py-2 text-xs font-black text-white shadow-xs transition hover:bg-red-700 disabled:opacity-50"
        >
          <span>{isOrdering ? "Opening..." : "Order Now"}</span>
        </button>
      </div>
    </article>
  );
}
