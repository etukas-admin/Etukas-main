import { useMemo, useState } from "react";
import { Check, MapPin, ShieldCheck, ShoppingCart } from "lucide-react";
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

const SHORT_LOAD_TAG: Record<AggregateVehicleLoadKey, string> = {
  tractor_3_5t: "3.5T",
  tipper_10t: "10T",
  lorry_18t: "18T",
  lorry_20t: "20T"
};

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
      pillLabel: SHORT_LOAD_TAG[load.key],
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

  const sizeBadge =
    meta?.size_badge ||
    item.product.name.match(/\b(40|20|12|10|6)\s*mm\b/i)?.[0] ||
    "Stone";

  const primaryQuality = meta?.quality_badges?.[0] || "IS 383:2016";
  const isVerifiedCrusher = Boolean(item.sellerCompliance?.verifiedCrusherOrMdl);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const user = getStoredUser();
    if (!user) {
      onAddedToast?.("Please sign in to add stone to your cart.");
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
    navigate("/checkout", { state: { directItem } });
  };

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md">
      <div>
        {/* Photo + Bricks/Cement-style Bottom Seller Overlay */}
        <Link
          to={`/product/${encodeURIComponent(item.id)}`}
          className="relative block aspect-[4/3] w-full overflow-hidden bg-gray-50"
        >
          <img
            src={imageUrl}
            alt={item.product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={createSafeImageHandler(FALLBACK_AGGREGATE_IMAGE)}
          />
          <span className="absolute left-2 top-2 rounded-md bg-etukas-red px-2 py-0.5 text-[11px] font-black text-white shadow-sm">
            {sizeBadge}
          </span>
          <span className="absolute right-2 top-2 rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold text-gray-800 shadow-sm">
            {item.deliveryEta || "Same Day"}
          </span>

          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-2 text-white">
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="flex min-w-0 items-center gap-1 font-semibold">
                <MapPin size={10} className="shrink-0 text-red-400" />
                <span className="truncate">{item.store.name}</span>
              </span>
              <span className="shrink-0 font-bold text-gray-100">
                {item.distanceKm != null ? `${item.distanceKm} km` : item.store.city}
              </span>
            </div>
          </div>
        </Link>

        {/* Body */}
        <div className="p-2.5 sm:p-3.5">
          <div className="flex flex-wrap items-center gap-1">
            {isVerifiedCrusher ? (
              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 sm:text-[10px]">
                <ShieldCheck size={10} /> Verified Crusher / MDL
              </span>
            ) : (
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-bold text-gray-700 sm:text-[10px]">
                {primaryQuality}
              </span>
            )}
            {item.alsoSuppliesSand && (
              <Link
                to="/products/sand-aggregates"
                className="rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800 hover:bg-amber-100 sm:text-[10px]"
              >
                + M-Sand
              </Link>
            )}
          </div>

          <Link
            to={`/product/${encodeURIComponent(item.id)}`}
            className="mt-1.5 block line-clamp-2 text-xs font-extrabold leading-snug text-gray-900 group-hover:text-etukas-red sm:text-sm"
          >
            {item.product.name}
          </Link>

          {/* Price */}
          <div className="mt-2 flex flex-wrap items-baseline gap-1">
            <span className="text-base font-black text-gray-900 sm:text-lg">
              ₹{activePriceInr.toLocaleString("en-IN")}
            </span>
            <span className="text-[10px] font-bold text-gray-500 sm:text-xs">
              / {activeUnitDisplay}
            </span>
          </div>

          {/* 1-Row Quick Vehicle Load Tap Pills */}
          {enabledLoads.length > 0 && (
            <div className="no-scrollbar mt-2 flex items-center gap-1 overflow-x-auto pb-0.5">
              {baseRateInr > 0 && meta?.pricing_unit !== "vehicle_load" && (
                <button
                  type="button"
                  onClick={() => setSelectedLoadKey("unit")}
                  className={cn(
                    "shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold transition",
                    selectedLoadKey === "unit"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-600"
                  )}
                >
                  {unitLabel.split(" ")[0]}
                </button>
              )}
              {enabledLoads.map((load) => (
                <button
                  key={load.key}
                  type="button"
                  onClick={() => setSelectedLoadKey(load.key)}
                  className={cn(
                    "shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold transition",
                    selectedLoadKey === load.key
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-600"
                  )}
                >
                  {load.pillLabel}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer CTAs */}
      <div className="flex items-center gap-1.5 border-t border-gray-100 bg-gray-50/50 p-2 sm:p-2.5">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isAdding || !item.stockQuantity}
          aria-label="Add to cart"
          title="Add to cart"
          className="inline-flex h-8 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 transition hover:border-etukas-red/40 hover:text-etukas-red disabled:opacity-50 sm:h-9 sm:w-10"
        >
          {justAdded ? (
            <Check size={14} className="text-emerald-600" />
          ) : (
            <ShoppingCart size={14} />
          )}
        </button>
        <button
          type="button"
          onClick={handleOrderNow}
          disabled={!item.stockQuantity}
          className="inline-flex h-8 flex-1 items-center justify-center rounded-lg bg-etukas-red px-2.5 text-[11px] font-black text-white shadow-2xs transition hover:bg-red-700 disabled:opacity-50 sm:h-9 sm:text-xs"
        >
          Order Now
        </button>
      </div>
    </article>
  );
}
