import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Crosshair, MapPin, Mountain, ShieldCheck, Truck } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { marketplaceApi } from "../../../services/api";
import {
  getStateSandPolicy,
  SAND_CATEGORIES,
  SAND_CATEGORY_SLUG,
  type SandMetadata
} from "../../../types/sand";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import { detectCurrentGpsLocation } from "../../location/gpsLocation";
import { cn } from "../../../lib/utils";
import { SandProductCard } from "../components/SandProductCard";
import { SandEmptyState } from "../components/SandEmptyState";
import { RiverSandBookingSection } from "../components/RiverSandBookingSection";
import { SandPageBanners } from "../../banners";

type SandHubTab = "m-sand" | "river-sand";

type SandFilterChipId =
  | "all"
  | "m_sand_concrete"
  | "p_sand_plastering"
  | "robosand"
  | "tractor_3_5t"
  | "tipper_10t"
  | "lorry_18t";

const FILTER_CHIPS: ReadonlyArray<{ id: SandFilterChipId; label: string }> = [
  { id: "all", label: "All" },
  { id: "m_sand_concrete", label: "Concrete (M-Sand)" },
  { id: "p_sand_plastering", label: "Plastering (P-Sand)" },
  { id: "robosand", label: "Robosand" },
  { id: "tractor_3_5t", label: "Tractor (3-4T)" },
  { id: "tipper_10t", label: "Tipper (10T)" },
  { id: "lorry_18t", label: "Lorry (18-20T)" }
];

export function SandHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab: SandHubTab =
    searchParams.get("tab") === "river-sand" ? "river-sand" : "m-sand";

  const [activeTab, setActiveTab] = useState<SandHubTab>(initialTab);
  const [selectedChip, setSelectedChip] = useState<SandFilterChipId>("all");
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const statePolicy = useMemo(
    () =>
      getStateSandPolicy({
        state: activeAddress?.state,
        postalCode: activeAddress?.postalCode,
        city: activeAddress?.city,
        district: activeAddress?.district
      }),
    [activeAddress]
  );

  const handleDetectGps = async () => {
    setIsDetectingGps(true);
    try {
      const result = await detectCurrentGpsLocation();
      if (result.ok) {
        setActiveAddress(result.address);
        setDeliveryLabel(getDeliveryLabel());
        const resolved = getStateSandPolicy({
          state: result.address.state,
          postalCode: result.address.postalCode,
          city: result.address.city,
          district: result.address.district
        });
        showToast(
          `Location updated: ${result.address.city}, ${resolved.stateName} (${resolved.riverTabBadge})`
        );
      } else {
        showToast("Unable to access GPS. Please select your location manually.");
      }
    } finally {
      setIsDetectingGps(false);
    }
  };

  useEffect(() => {
    const paramTab = searchParams.get("tab") === "river-sand" ? "river-sand" : "m-sand";
    if (paramTab !== activeTab) {
      setActiveTab(paramTab);
    }
  }, [searchParams, activeTab]);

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

  const switchTab = (nextTab: SandHubTab) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === "river-sand") {
      nextParams.set("tab", "river-sand");
    } else {
      nextParams.delete("tab");
    }
    setSearchParams(nextParams, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;
  const isCategoryChip =
    selectedChip === "m_sand_concrete" ||
    selectedChip === "p_sand_plastering" ||
    selectedChip === "robosand";
  const isVehicleChip =
    selectedChip === "tractor_3_5t" ||
    selectedChip === "tipper_10t" ||
    selectedChip === "lorry_18t";

  const mSandQuery = useQuery({
    queryKey: [
      "sand-m-products",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: SAND_CATEGORY_SLUG,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const riverPartnersQuery = useQuery({
    queryKey: [
      "river-sand-partners",
      statePolicy.stateCode,
      activeAddress?.district ?? activeAddress?.city ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    queryFn: ({ signal }) =>
      marketplaceApi.riverSandPartners(
        {
          state: statePolicy.stateCode,
          district: activeAddress?.district || activeAddress?.city,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude
        },
        { signal }
      )
  });

  const allMSandItems = mSandQuery.data?.data ?? [];

  const filteredMSandItems = useMemo(() => {
    if (selectedChip === "all") return allMSandItems;
    return allMSandItems.filter((item) => {
      const meta = (item.product.sandMetadata ??
        item.product.tmtMetadata) as SandMetadata | undefined;
      if (isCategoryChip) {
        if (meta?.sand_category) return meta.sand_category === selectedChip;
        const text = `${item.product.name} ${item.product.description}`.toLowerCase();
        if (selectedChip === "m_sand_concrete") return text.includes("m-sand") || text.includes("concrete");
        if (selectedChip === "p_sand_plastering") return text.includes("p-sand") || text.includes("plaster");
        if (selectedChip === "robosand") return text.includes("robo");
        return false;
      }
      if (isVehicleChip) {
        const pricing = meta?.vehicle_load_pricing ?? {};
        if (selectedChip === "lorry_18t") {
          return Boolean(
            (pricing.lorry_18t?.enabled && pricing.lorry_18t.price_inr > 0) ||
              (pricing.lorry_20t?.enabled && pricing.lorry_20t.price_inr > 0)
          );
        }
        return Boolean(
          pricing[selectedChip]?.enabled && pricing[selectedChip]!.price_inr > 0
        );
      }
      return true;
    });
  }, [allMSandItems, isCategoryChip, isVehicleChip, selectedChip]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  return (
    <main className="mx-auto max-w-7xl px-3 py-5 sm:px-4 lg:px-6 lg:py-7">
      <SandPageBanners className="mb-4" />
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900/95 px-4 py-2 text-xs font-bold text-white shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* Header + Active Delivery Location */}
      <header className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-etukas-red">
                <Mountain size={12} /> {statePolicy.stateName} Sand Hub
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                <ShieldCheck size={11} /> {statePolicy.complianceBadge}
              </span>
            </div>
            <h1 className="mt-1.5 text-xl font-black tracking-tight text-gray-900 sm:text-2xl">
              Sand &amp; Aggregates
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-gray-600 sm:text-sm">
              <MapPin size={14} className="shrink-0 text-etukas-red" />
              <span>
                Delivering to:{" "}
                <strong className="font-extrabold text-gray-900">
                  {deliveryLabel}
                </strong>
                <span className="text-gray-500">
                  {" "}
                  ({activeAddress?.district ? `${activeAddress.district}, ` : ""}
                  {statePolicy.stateName})
                </span>
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDetectGps}
              disabled={isDetectingGps}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60"
            >
              <Crosshair size={14} className={isDetectingGps ? "animate-spin" : ""} />
              <span>{isDetectingGps ? "Detecting..." : "Detect State (GPS)"}</span>
            </button>
            <Link
              to="/location"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-extrabold text-gray-800 transition hover:border-etukas-red/40 hover:text-etukas-red"
            >
              <MapPin size={14} className="text-etukas-red" />
              <span>Change Location</span>
            </Link>
          </div>
        </div>

        {/* 2-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Sand & Aggregates Models"
          className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-gray-100 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "m-sand"}
            onClick={() => switchTab("m-sand")}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl px-3 py-2.5 text-center transition sm:flex-row sm:gap-2",
              activeTab === "m-sand"
                ? "bg-white text-etukas-red shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            )}
          >
            <span className="text-xs font-black sm:text-sm">
              M-Sand &amp; P-Sand
            </span>
            <span
              className={cn(
                "mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold sm:mt-0",
                activeTab === "m-sand"
                  ? "bg-red-50 text-etukas-red"
                  : "bg-gray-200/80 text-gray-600"
              )}
            >
              Direct Buy
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "river-sand"}
            onClick={() => switchTab("river-sand")}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl px-3 py-2.5 text-center transition sm:flex-row sm:gap-2",
              activeTab === "river-sand"
                ? "bg-white text-etukas-red shadow-xs"
                : "text-gray-600 hover:text-gray-900"
            )}
          >
            <span className="text-xs font-black sm:text-sm">
              {statePolicy.riverTabTitle}
            </span>
            <span
              className={cn(
                "mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold sm:mt-0",
                activeTab === "river-sand"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-gray-200/80 text-gray-600"
              )}
            >
              {statePolicy.riverTabBadge}
            </span>
          </button>
        </div>
      </header>

      {/* Tab 1: M-Sand & P-Sand (Direct Buy) */}
      {activeTab === "m-sand" ? (
        <section className="mt-5 space-y-4">
          {/* State M-Sand Policy Highlight */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-950">
            <span className="font-bold">
              {statePolicy.stateName} Policy: <strong>{statePolicy.mSandHighlightBadge}</strong>
            </span>
            <span className="text-[11px] text-amber-800">
              100% Legal Commercial E-Commerce Across All 28 States &amp; UTs
            </span>
          </div>

          {/* Horizontal Filter Chips */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {FILTER_CHIPS.map((chip) => {
              const active = selectedChip === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSelectedChip(chip.id)}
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

          {mSandQuery.isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-80 w-full rounded-2xl" />
              ))}
            </div>
          ) : filteredMSandItems.length === 0 ? (
            <div className="space-y-4">
              {allMSandItems.length > 0 && selectedChip !== "all" ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-xs">
                  <p className="text-sm font-extrabold text-gray-900">
                    No {FILTER_CHIPS.find((c) => c.id === selectedChip)?.label} listings match this filter nearby.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedChip("all")}
                    className="mt-3 rounded-xl bg-etukas-red px-4 py-2 text-xs font-black text-white hover:bg-red-700"
                  >
                    Show All {allMSandItems.length} M-Sand / P-Sand Listings
                  </button>
                </div>
              ) : (
                <SandEmptyState
                  sandTab="m_sand"
                  activeAddress={activeAddress}
                  locationLabel={deliveryLabel}
                  statePolicy={statePolicy}
                />
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
                <span>
                  Showing{" "}
                  <strong className="font-black text-gray-900">
                    {filteredMSandItems.length}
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
                {filteredMSandItems.map((item) => (
                  <SandProductCard
                    key={item.id}
                    item={item}
                    onAddedToast={showToast}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Switch CTA to River Sand */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-emerald-700">
                  {statePolicy.complianceBadge}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-gray-900">
                  Looking for River Sand in {statePolicy.stateName}? {statePolicy.complianceBannerTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchTab("river-sand")}
                className="shrink-0 rounded-xl border border-etukas-red px-4 py-2 text-xs font-black text-etukas-red transition hover:bg-etukas-red hover:text-white"
              >
                Open {statePolicy.riverTabTitle} →
              </button>
            </div>
          </div>

          {/* Standard IS 383 quick reference */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {SAND_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setSelectedChip(
                    cat.id === "crusher_dust" ? "all" : (cat.id as SandFilterChipId)
                  )
                }
                className="rounded-xl border border-gray-200 bg-white p-3 text-left transition hover:border-etukas-red/40"
              >
                <span className="inline-block rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-extrabold text-gray-600">
                  {cat.isCode}
                </span>
                <p className="mt-1 text-xs font-black text-gray-900">{cat.label}</p>
                <p className="mt-0.5 line-clamp-2 text-[10px] text-gray-500">
                  {cat.description}
                </p>
              </button>
            ))}
          </div>
        </section>
      ) : (
        /* Tab 2: State-Specific River Sand Model */
        <section className="mt-5">
          <RiverSandBookingSection
            activeAddress={activeAddress}
            locationLabel={deliveryLabel}
            statePolicy={statePolicy}
            partners={riverPartnersQuery.data ?? []}
            isLoadingPartners={riverPartnersQuery.isLoading}
          />
        </section>
      )}
    </main>
  );
}
