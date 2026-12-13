import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Truck } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { marketplaceApi } from "../../../services/api";
import {
  AGGREGATES_CATEGORY_SLUG,
  AGGREGATE_BUYER_SIZE_CHIPS,
  AGGREGATE_BUYER_VEHICLE_CHIPS,
  matchesAggregateSizeChip,
  matchesAggregateVehicleChip,
  type AggregateBuyerSizeChipId,
  type AggregateBuyerVehicleChipId,
  type AggregateMetadata
} from "../../../types/aggregates";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import { cn } from "../../../lib/utils";
import { AggregateProductCard } from "../components/AggregateProductCard";
import { AggregateEmptyState } from "../components/AggregateEmptyState";

const VALID_SIZE_CHIPS = new Set<string>(
  AGGREGATE_BUYER_SIZE_CHIPS.map((c) => c.id)
);

export function CrushedStoneHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSizeParam = searchParams.get("size") ?? "all";
  const [selectedSize, setSelectedSize] = useState<AggregateBuyerSizeChipId>(
    VALID_SIZE_CHIPS.has(initialSizeParam)
      ? (initialSizeParam as AggregateBuyerSizeChipId)
      : "all"
  );
  const [selectedVehicle, setSelectedVehicle] =
    useState<AggregateBuyerVehicleChipId>("all");
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const paramSize = searchParams.get("size") ?? "all";
    if (VALID_SIZE_CHIPS.has(paramSize) && paramSize !== selectedSize) {
      setSelectedSize(paramSize as AggregateBuyerSizeChipId);
    }
  }, [searchParams, selectedSize]);

  useEffect(() => {
    const syncLocation = () => {
      setActiveAddress(getSelectedAddress());
      setDeliveryLabel(getDeliveryLabel());
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, syncLocation);
    window.addEventListener("storage", syncLocation);
    return () => {
      window.removeEventListener(ADDRESS_CHANGE_EVENT, syncLocation);
      window.removeEventListener("storage", syncLocation);
    };
  }, []);

  const handleSelectSize = (chipId: AggregateBuyerSizeChipId) => {
    setSelectedSize(chipId);
    const next = new URLSearchParams(searchParams);
    if (chipId === "all") {
      next.delete("size");
    } else {
      next.set("size", chipId);
    }
    setSearchParams(next, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;

  const aggregatesQuery = useQuery({
    queryKey: [
      "aggregates-products",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: AGGREGATES_CATEGORY_SLUG,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const allItems = aggregatesQuery.data?.data ?? [];

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const meta = (item.product.aggregateMetadata ??
        (item.product.tmtMetadata as AggregateMetadata | undefined) ??
        null) as AggregateMetadata | null;
      const text = `${item.product.name} ${item.product.description}`;
      if (!matchesAggregateSizeChip(meta, text, selectedSize)) {
        return false;
      }
      if (!matchesAggregateVehicleChip(meta, selectedVehicle)) {
        return false;
      }
      return true;
    });
  }, [allItems, selectedSize, selectedVehicle]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  return (
    <main className="mx-auto max-w-7xl px-3 py-5 sm:px-4 lg:px-6 lg:py-7">
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900/95 px-4 py-2 text-xs font-bold text-white shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* Header + Active Delivery Location */}
      <header className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-black tracking-tight text-gray-900 sm:text-2xl">
              Crushed Stone &amp; Aggregates
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-600 sm:text-sm">
              <MapPin size={14} className="shrink-0 text-etukas-red" />
              <span>
                Delivering to:{" "}
                <strong className="font-extrabold text-gray-900">
                  {deliveryLabel}
                </strong>
              </span>
            </p>
          </div>

          <Link
            to="/location"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-extrabold text-gray-800 transition hover:border-etukas-red/40 hover:text-etukas-red sm:self-auto"
          >
            <MapPin size={14} className="text-etukas-red" />
            <span>Change Location</span>
          </Link>
        </div>

        {/* Size Filter Chips (Horizontal Scroll) */}
        <div className="mt-4 space-y-2.5">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {AGGREGATE_BUYER_SIZE_CHIPS.map((chip) => {
              const active = selectedSize === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleSelectSize(chip.id)}
                  className={cn(
                    "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition",
                    active
                      ? "border-etukas-red bg-etukas-red text-white shadow-xs"
                      : "border-gray-200 bg-white text-gray-700 hover:border-etukas-red/40 hover:text-etukas-red"
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Vehicle Load Filter Chips (Horizontal Scroll) */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            {AGGREGATE_BUYER_VEHICLE_CHIPS.map((chip) => {
              const active = selectedVehicle === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedVehicle(chip.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition",
                    active
                      ? "border-etukas-black bg-etukas-black text-white"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300"
                  )}
                >
                  <Truck size={12} />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Product Grid / States */}
      <section className="mt-5">
        {aggregatesQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Skeleton key={idx} className="h-80 w-full rounded-2xl" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          allItems.length > 0 && (selectedSize !== "all" || selectedVehicle !== "all") ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs">
              <p className="text-sm font-extrabold text-gray-900">
                No aggregate listings match these filters nearby.
              </p>
              <button
                type="button"
                onClick={() => {
                  handleSelectSize("all");
                  setSelectedVehicle("all");
                }}
                className="mt-3 rounded-xl bg-etukas-red px-4 py-2 text-xs font-black text-white hover:bg-red-700"
              >
                Show All {allItems.length} Listings
              </button>
            </div>
          ) : (
            <AggregateEmptyState
              activeAddress={activeAddress}
              locationLabel={deliveryLabel}
            />
          )
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
              <span>
                Showing{" "}
                <strong className="font-black text-gray-900">
                  {filteredItems.length}
                </strong>{" "}
                verified crusher / yard listings near{" "}
                <strong className="text-gray-900">
                  {activeAddress.city || "your location"}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <Truck size={13} /> Direct Crusher Dispatch
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => (
                <AggregateProductCard
                  key={item.id}
                  item={item}
                  onAddedToast={showToast}
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
