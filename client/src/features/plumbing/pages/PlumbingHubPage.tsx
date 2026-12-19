import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bath,
  ClipboardList,
  MapPin,
  Search,
  ShieldCheck,
  Store,
  Wrench
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  PLUMBING_FINISHES,
  PLUMBING_MOUNT_TYPES,
  PLUMBING_SUBCATEGORY_META,
  PLUMBING_SYSTEM_TYPES,
  PLUMBING_TRAP_TYPES,
  type PlumbingMode
} from "@etukas/shared";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../lib/queryKeys";
import { marketplaceApi } from "../../../services/api";
import { ADDRESS_CHANGE_EVENT, getDeliveryLabel, getSelectedAddress } from "../../location/locationStore";
import { PlumbersSlipModal } from "../components/PlumbersSlipModal";
import { NearbyProsStrip } from "../../technicians/components/NearbyProsStrip";

type SortOption = "recommended" | "nearest" | "price_asc" | "price_desc";

export function PlumbingHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get("mode");
  const [mode, setMode] = useState<PlumbingMode>(
    initialMode === "bathware" ? "bathware" : "rough_in"
  );
  const [subCategory, setSubCategory] = useState<string>(searchParams.get("sub") || "all");
  const [systemType, setSystemType] = useState<string>(searchParams.get("system") || "all");
  const [brand, setBrand] = useState<string>(searchParams.get("brand") || "all");
  const [trapType, setTrapType] = useState<string>("all");
  const [mountType, setMountType] = useState<string>("all");
  const [finish, setFinish] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("recommended");
  const [isSlipModalOpen, setIsSlipModalOpen] = useState(false);

  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);

  useEffect(() => {
    const sync = () => {
      setActiveAddress(getSelectedAddress());
      setDeliveryLabel(getDeliveryLabel());
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ADDRESS_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const modeSubCategories = PLUMBING_SUBCATEGORY_META.filter((s) => s.mode === mode);

  const switchMode = (nextMode: PlumbingMode) => {
    setMode(nextMode);
    setSubCategory("all");
    setSystemType("all");
    setBrand("all");
    setTrapType("all");
    setMountType("all");
    setFinish("all");
    const next = new URLSearchParams(searchParams);
    next.set("mode", nextMode);
    next.delete("sub");
    setSearchParams(next, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;
  const catalogQuery = useQuery({
    queryKey: queryKeys.plumbing.catalog({
      mode,
      subCategory,
      brand,
      systemType,
      trapType,
      mountType,
      finish,
      q: searchQuery.trim(),
      city: cityParam ?? "",
      lat: activeAddress?.latitude ?? null,
      lng: activeAddress?.longitude ?? null,
      sort: sortBy
    }),
    queryFn: ({ signal }) =>
      marketplaceApi.plumbingCatalog(
        {
          mode,
          subCategory: subCategory !== "all" ? subCategory : undefined,
          brand: brand !== "all" ? brand : undefined,
          systemType: mode === "rough_in" && systemType !== "all" ? systemType : undefined,
          trapType: mode === "bathware" && trapType !== "all" ? trapType : undefined,
          mountType: mode === "bathware" && mountType !== "all" ? mountType : undefined,
          finish: mode === "bathware" && finish !== "all" ? finish : undefined,
          q: searchQuery.trim() || undefined,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          sort: sortBy
        },
        { signal }
      )
  });

  const items = catalogQuery.data?.items ?? [];
  const brands = catalogQuery.data?.brands ?? [];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      {/* Header + Location Strip */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-etukas-red/20 bg-gradient-to-r from-etukas-pink/80 via-white to-slate-50 p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-etukas-red px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
              <ShieldCheck size={12} /> Verified Plumbing Hub
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-gray-700">
              <MapPin size={11} className="text-etukas-red" /> {deliveryLabel}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-black text-etukas-black sm:text-3xl">
            Plumbing, Pipes & Bathware
          </h1>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            Compare live % off MRP from local dealers across Sudhakar, Ashirvad, Astral, Sintex, Jaquar, Parryware & Kohler.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsSlipModalOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-etukas-black px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-gray-800 sm:text-sm"
        >
          <ClipboardList size={16} className="text-etukas-red" />
          Upload Plumber's Slip
        </button>
      </div>

      {/* Dual-Mode Switcher (Rough-In vs Bathware) */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => switchMode("rough_in")}
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
            mode === "rough_in"
              ? "border-etukas-red bg-red-50/70 shadow-sm ring-1 ring-etukas-red/30"
              : "border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              mode === "rough_in" ? "bg-etukas-red text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            <Wrench size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-gray-900 sm:text-sm">
              Rough-In & Pipes
            </p>
            <p className="hidden truncate text-[11px] text-gray-600 sm:block">
              CPVC, uPVC, SWR, Fittings, Tanks & Pumps
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchMode("bathware")}
          className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
            mode === "bathware"
              ? "border-etukas-red bg-red-50/70 shadow-sm ring-1 ring-etukas-red/30"
              : "border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              mode === "bathware" ? "bg-etukas-red text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            <Bath size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-gray-900 sm:text-sm">
              Bathware & Kitchen
            </p>
            <p className="hidden truncate text-[11px] text-gray-600 sm:block">
              WCs, Basins, CP Taps, Diverters & Sinks
            </p>
          </div>
        </button>
      </div>

      {/* Sub-category Pills */}
      <div className="no-scrollbar mb-4 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubCategory("all")}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            subCategory === "all"
              ? "bg-etukas-black text-white"
              : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          All {mode === "rough_in" ? "Rough-In" : "Bathware"}
        </button>
        {modeSubCategories.map((sub) => (
          <button
            key={sub.id}
            type="button"
            onClick={() => setSubCategory(sub.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              subCategory === sub.id
                ? "bg-etukas-red text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {sub.shortLabel}
          </button>
        ))}
      </div>

      {/* Search, System/Spec Facets & Sort */}
      <div className="mb-5 space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                mode === "rough_in"
                  ? "Search Sudhakar CPVC, Ashirvad, Sintex 1000L, SDR 11..."
                  : "Search Jaquar diverter, Parryware WC, Nirali sink..."
              }
              className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-xs font-medium outline-none focus:border-etukas-red sm:text-sm"
            />
          </div>

          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700"
          >
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700"
          >
            <option value="recommended">Recommended</option>
            <option value="nearest">Nearest Dealer</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        {/* Mode-specific secondary spec filters */}
        <div className="flex flex-wrap items-center gap-2">
          {mode === "rough_in" ? (
            <>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                System:
              </span>
              {["all", ...PLUMBING_SYSTEM_TYPES.filter((s) => s !== "NA")].map((sys) => (
                <button
                  key={sys}
                  type="button"
                  onClick={() => setSystemType(sys)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    systemType === sys
                      ? "bg-slate-900 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {sys === "all" ? "All Systems" : sys}
                </button>
              ))}
            </>
          ) : (
            <>
              <select
                value={trapType}
                onChange={(e) => setTrapType(e.target.value)}
                className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-700"
              >
                <option value="all">Trap: Any</option>
                {PLUMBING_TRAP_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={mountType}
                onChange={(e) => setMountType(e.target.value)}
                className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-700"
              >
                <option value="all">Mount: Any</option>
                {PLUMBING_MOUNT_TYPES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
                className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-700"
              >
                <option value="all">Finish: Any</option>
                {PLUMBING_FINISHES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {catalogQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-12 text-center">
          <p className="text-sm font-bold text-gray-900">No plumbing families match these filters.</p>
          <p className="mt-1 text-xs text-gray-500">
            Try switching mode, clearing filters, or upload your plumber's slip for instant dealer quotes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((fam) => (
            <Link
              key={fam.id}
              to={`/products/plumbing/${encodeURIComponent(fam.slug)}`}
              className="group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-xs transition hover:border-etukas-red/40 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-etukas-pink px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-etukas-red">
                      {fam.brandName}
                    </span>
                    {fam.systemType !== "NA" && (
                      <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-bold text-white">
                        {fam.systemType}
                      </span>
                    )}
                    {fam.standardCode && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {fam.standardCode}
                      </span>
                    )}
                  </div>
                  {fam.maxDiscountPct > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums">
                      Up to {fam.maxDiscountPct}% OFF
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-base font-extrabold text-gray-900 group-hover:text-etukas-red">
                  {fam.name}
                </h2>
                {fam.collectionSeries && (
                  <p className="mt-0.5 text-xs text-gray-500">{fam.collectionSeries}</p>
                )}

                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold text-gray-600">
                  <span className="rounded-md bg-gray-100 px-2 py-0.5">
                    {fam.skuCount} sizes / variants
                  </span>
                  {fam.specsJson?.trap_type && (
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
                      {fam.specsJson.trap_type}
                    </span>
                  )}
                  {fam.specsJson?.mount_type && (
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700">
                      {fam.specsJson.mount_type}
                    </span>
                  )}
                  {fam.specsJson?.finish && (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800">
                      {fam.specsJson.finish}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between border-t border-gray-100 pt-3">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {fam.hasLocalOffer ? "Starting Local Price" : "Starting MRP"}
                  </span>
                  <div className="flex items-baseline gap-2">
                    <strong className="text-lg font-black tabular-nums text-gray-900">
                      ₹{Math.round(fam.startingEffectivePrice).toLocaleString("en-IN")}
                    </strong>
                    {fam.hasLocalOffer && fam.minMrp > fam.startingEffectivePrice && (
                      <span className="text-xs tabular-nums text-gray-400 line-through">
                        ₹{Math.round(fam.minMrp).toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right text-[11px]">
                  {fam.hasLocalOffer ? (
                    <>
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <Store size={12} /> {fam.localSellersCount} Dealer
                        {fam.localSellersCount === 1 ? "" : "s"}
                      </span>
                      {fam.bestOffer?.distanceKm != null && (
                        <span className="block text-[10px] text-gray-500">
                          {fam.bestOffer.distanceKm} km away
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                      View Sizes & MRP
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <NearbyProsStrip tradeSlug="plumber" className="mt-8" />
      <PlumbersSlipModal isOpen={isSlipModalOpen} onClose={() => setIsSlipModalOpen(false)} />
    </main>
  );
}
