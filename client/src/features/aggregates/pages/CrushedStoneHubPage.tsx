import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Calculator,
  MapPin,
  Search,
  ShieldCheck,
  Truck,
  X
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { marketplaceApi } from "../../../services/api";
import {
  AGGREGATES_CATEGORY_SLUG,
  AGGREGATE_BUYER_SIZE_TABS,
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
import { AggregateLoadHelperModal } from "../components/AggregateLoadHelperModal";
import { StoneAggregatesPageBanners } from "../../banners";

const VALID_SIZE_CHIPS = new Set<string>(
  AGGREGATE_BUYER_SIZE_TABS.map((c) => c.id)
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
  const [searchQuery, setSearchQuery] = useState("");
  const [isHelperOpen, setIsHelperOpen] = useState(false);
  const [helperNotice, setHelperNotice] = useState<string | null>(null);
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
    setHelperNotice(null);
    const next = new URLSearchParams(searchParams);
    if (chipId === "all") {
      next.delete("size");
    } else {
      next.set("size", chipId);
    }
    setSearchParams(next, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;
  const trimmedSearch = searchQuery.trim().toLowerCase();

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
      const text = `${item.product.name} ${item.product.description} ${item.store.name} ${item.store.city}`;
      if (!matchesAggregateSizeChip(meta, text, selectedSize)) {
        return false;
      }
      if (!matchesAggregateVehicleChip(meta, selectedVehicle)) {
        return false;
      }
      if (trimmedSearch && !text.toLowerCase().includes(trimmedSearch)) {
        return false;
      }
      return true;
    });
  }, [allItems, selectedSize, selectedVehicle, trimmedSearch]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  return (
    <main className="min-h-screen bg-gray-50/60 pb-20 md:pb-12">
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900/95 px-4 py-2 text-xs font-bold text-white shadow-lg">
          {toastMessage}
        </div>
      )}

      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-4 pb-5 lg:px-6">
        <StoneAggregatesPageBanners />
        {/* Verified Location Strip (Bricks/Cement style) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Crushed Stone &amp; Aggregates
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
              <MapPin size={12} className="text-etukas-red" /> {deliveryLabel}
            </span>
          </div>
          <Link
            to="/location"
            className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-white px-3 py-1 text-[11px] font-extrabold text-gray-800 hover:border-etukas-red hover:text-etukas-red"
          >
            Change Location
          </Link>
        </div>

        {/* Simple Load Helper Strip (Bricks Wall Calculator style) */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200/80 bg-gradient-to-r from-etukas-pink via-white to-slate-50 p-3.5 shadow-xs sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white shadow-xs">
              <Calculator size={18} />
            </div>
            <div>
              <p className="text-xs font-extrabold text-etukas-black sm:text-sm">
                Not sure which stone size or truck you need?
              </p>
              <p className="text-[11px] text-gray-600 sm:text-xs">
                Pick your work (<strong>Roof Slab, Foundation, Flooring</strong>) to see the right stone &amp; truck size.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsHelperOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-etukas-black px-3.5 py-2 text-xs font-bold text-white transition hover:bg-gray-800"
          >
            <Calculator size={14} />
            <span>Check Load Needed</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* Bricks-Style 2-Line Size Tabs + Search + Truck Filter */}
        <div className="space-y-3 rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-xs sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Crushed Stone Sizes"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              {AGGREGATE_BUYER_SIZE_TABS.map((tab) => {
                const active = selectedSize === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectSize(tab.id)}
                    className={cn(
                      "shrink-0 rounded-xl px-3.5 py-2 text-left transition",
                      active
                        ? "bg-etukas-red text-white shadow-xs"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    )}
                  >
                    <span className="block whitespace-nowrap text-xs font-extrabold">
                      {tab.title}
                    </span>
                    <span
                      className={cn(
                        "block whitespace-nowrap text-[10px] font-semibold",
                        active ? "text-red-100" : "text-gray-500"
                      )}
                    >
                      {tab.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full shrink-0 lg:w-64">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 20mm, kankara, crusher..."
                className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 text-xs font-semibold text-etukas-black outline-none transition focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              ) : null}
            </div>
          </div>

          {/* Truck Size Chips */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-gray-100 pt-2.5">
            <span className="shrink-0 text-[11px] font-bold text-gray-500">
              Truck:
            </span>
            {AGGREGATE_BUYER_VEHICLE_CHIPS.map((chip) => {
              const active = selectedVehicle === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedVehicle(chip.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold transition",
                    active
                      ? "border-etukas-black bg-etukas-black text-white"
                      : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300"
                  )}
                >
                  <Truck size={11} />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {helperNotice && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
            <span className="font-bold">{helperNotice}</span>
            <button
              type="button"
              onClick={() => setHelperNotice(null)}
              className="text-xs font-extrabold text-emerald-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Results Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <p>
            Showing <strong className="text-etukas-black">{filteredItems.length}</strong>{" "}
            {filteredItems.length === 1 ? "crusher listing" : "crusher listings"} near{" "}
            <strong className="text-etukas-black">{activeAddress.city || "you"}</strong>
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck size={13} /> Direct Crusher &amp; Yard Dispatch
          </span>
        </div>

        {/* 2-Col Mobile -> 3-Col Tablet -> 4-Col Desktop Product Grid */}
        {aggregatesQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-gray-100 bg-white p-3 shadow-sm"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-lg" />
                <Skeleton className="mt-3 h-4 w-3/4" />
                <Skeleton className="mt-2 h-3 w-1/2" />
                <div className="mt-4 flex items-center justify-between">
                  <Skeleton className="h-6 w-16" />
                  <Skeleton className="h-8 w-16 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          allItems.length > 0 &&
          (selectedSize !== "all" || selectedVehicle !== "all" || trimmedSearch) ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
              <p className="text-sm font-extrabold text-gray-900">
                No stone listings match this filter nearby.
              </p>
              <button
                type="button"
                onClick={() => {
                  handleSelectSize("all");
                  setSelectedVehicle("all");
                  setSearchQuery("");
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
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {filteredItems.map((item) => (
              <AggregateProductCard
                key={item.id}
                item={item}
                onAddedToast={showToast}
              />
            ))}
          </div>
        )}
      </div>

      <AggregateLoadHelperModal
        isOpen={isHelperOpen}
        onClose={() => setIsHelperOpen(false)}
        onApply={({ sizeChip, vehicleChip }) => {
          handleSelectSize(sizeChip);
          setSelectedVehicle(vehicleChip);
          setHelperNotice(
            `Showing matching crushers for your selection (${sizeChip.toUpperCase()}).`
          );
        }}
      />
    </main>
  );
}
