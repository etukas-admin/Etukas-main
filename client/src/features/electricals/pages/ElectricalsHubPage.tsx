import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Cable,
  ClipboardList,
  Lightbulb,
  MapPin,
  Search,
  ShieldCheck,
  Store
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ELECTRICAL_SUBCATEGORY_META,
  type ElectricalMode
} from "@etukas/shared";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../lib/queryKeys";
import { marketplaceApi } from "../../../services/api";
import { ElectricalsPageBanners } from "../../banners";
import { ADDRESS_CHANGE_EVENT, getDeliveryLabel, getSelectedAddress } from "../../location/locationStore";
import { ElectriciansSlipModal } from "../components/ElectriciansSlipModal";
import { NearbyProsStrip } from "../../technicians/components/NearbyProsStrip";

type SortOption = "recommended" | "nearest" | "price_asc" | "price_desc";

export function ElectricalsHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get("mode");
  const [mode, setMode] = useState<ElectricalMode>(
    initialMode === "finishing" ? "finishing" : "rough_in"
  );
  const [subCategory, setSubCategory] = useState<string>(searchParams.get("sub") || "all");
  const [grade, setGrade] = useState<string>("all");
  const [brand, setBrand] = useState<string>("all");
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

  const modeSubCategories = ELECTRICAL_SUBCATEGORY_META.filter((s) => s.mode === mode);

  const switchMode = (nextMode: ElectricalMode) => {
    setMode(nextMode);
    setSubCategory("all");
    setGrade("all");
    setBrand("all");
    const next = new URLSearchParams(searchParams);
    next.set("mode", nextMode);
    next.delete("sub");
    setSearchParams(next, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;
  const catalogQuery = useQuery({
    queryKey: queryKeys.electricals.catalog({
      mode,
      subCategory,
      brand,
      grade,
      q: searchQuery.trim(),
      city: cityParam ?? "",
      lat: activeAddress?.latitude ?? null,
      lng: activeAddress?.longitude ?? null,
      sort: sortBy
    }),
    queryFn: ({ signal }) =>
      marketplaceApi.electricalCatalog(
        {
          mode,
          subCategory: subCategory !== "all" ? subCategory : undefined,
          brand: brand !== "all" ? brand : undefined,
          grade: grade !== "all" ? grade : undefined,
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
  const grades = catalogQuery.data?.grades ?? [];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      <ElectricalsPageBanners className="mb-5" />

      {/* Header + Electrician's Slip CTA */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-white to-etukas-pink/50 p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-etukas-red px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
              <ShieldCheck size={12} /> ISI / BIS Certified Hub
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-gray-700">
              <MapPin size={11} className="text-etukas-red" /> {deliveryLabel}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-black text-etukas-black sm:text-3xl">
            Electricals, Wires & Lighting
          </h1>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            Compare live % off MRP from local dealers across Polycab, Havells, Sudhakar, Goldmedal, Anchor, Legrand, Philips & Atomberg.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsSlipModalOpen(true)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-etukas-black px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-gray-800 sm:text-sm"
        >
          <ClipboardList size={16} className="text-amber-400" />
          Upload Electrician's Slip
        </button>
      </div>

      {/* Dual-Mode Switcher (Rough-In vs Finishing) */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => switchMode("rough_in")}
          className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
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
            <Cable size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-gray-900 sm:text-sm">
              Rough-In & Wiring
            </p>
            <p className="hidden truncate text-[11px] text-gray-600 sm:block">
              Conduits, GI Boxes, Wires, MCB / DB / RCCB
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchMode("finishing")}
          className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
            mode === "finishing"
              ? "border-etukas-red bg-red-50/70 shadow-sm ring-1 ring-etukas-red/30"
              : "border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              mode === "finishing" ? "bg-etukas-red text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            <Lightbulb size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-gray-900 sm:text-sm">
              Switches, Lights & Fans
            </p>
            <p className="hidden truncate text-[11px] text-gray-600 sm:block">
              Modular Plates, LED Panels, BLDC Fans & Earthing
            </p>
          </div>
        </button>
      </div>

      {/* Sub-category Pills */}
      <div className="no-scrollbar mb-4 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubCategory("all")}
          className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            subCategory === "all"
              ? "bg-etukas-black text-white"
              : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          All {mode === "rough_in" ? "Rough-In" : "Finishing"}
        </button>
        {modeSubCategories.map((sub) => (
          <button
            key={sub.id}
            type="button"
            onClick={() => setSubCategory(sub.id)}
            className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              subCategory === sub.id
                ? "bg-etukas-red text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {sub.shortLabel}
          </button>
        ))}
      </div>

      {/* Search, Brand, Grade/Series & Sort */}
      <div className="mb-5 space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                mode === "rough_in"
                  ? "Search Polycab 1.5 sqmm, Sudhakar HMS, RCCB 30mA..."
                  : "Search Goldmedal Curve, Roma Classic, Atomberg BLDC..."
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

        {grades.length > 0 && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Grade / Series:
            </span>
            <button
              type="button"
              onClick={() => setGrade("all")}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                grade === "all" ? "bg-slate-900 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              All
            </button>
            {grades.slice(0, 12).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGrade(g)}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  grade === g ? "bg-slate-900 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        )}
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
          <p className="text-sm font-bold text-gray-900">No electrical families match these filters.</p>
          <p className="mt-1 text-xs text-gray-500">
            Try switching mode, clearing filters, or upload your electrician's slip for instant dealer quotes.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((fam) => {
            const colors = fam.specsJson?.color_variants ?? [];
            const ccts = fam.specsJson?.cct_options ?? [];
            return (
              <Link
                key={fam.id}
                to={`/products/electrical-materials/${encodeURIComponent(fam.slug)}`}
                className="group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-xs transition hover:border-etukas-red/40 hover:shadow-md"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-etukas-pink px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-etukas-red">
                        {fam.brandName}
                      </span>
                      <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-bold text-white">
                        {fam.insulationOrGrade}
                      </span>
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
                  {fam.seriesName && (
                    <p className="mt-0.5 text-xs text-gray-500">Series: {fam.seriesName}</p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold text-gray-600">
                    <span className="rounded-md bg-gray-100 px-2 py-0.5">
                      {fam.skuCount} variants
                    </span>
                    {fam.specsJson?.bee_stars && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800">
                        {fam.specsJson.bee_stars}-Star BEE
                      </span>
                    )}
                    {fam.specsJson?.ip_rating && (
                      <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-700">
                        {fam.specsJson.ip_rating}
                      </span>
                    )}
                    {colors.length > 0 && (
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-700">
                        {colors.length} colors
                      </span>
                    )}
                    {ccts.length > 0 && (
                      <span className="rounded-md bg-orange-50 px-2 py-0.5 text-orange-800">
                        3000K / 4000K / 6500K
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
                        View Specs & MRP
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <NearbyProsStrip tradeSlug="electrician" className="mt-8" />
      <ElectriciansSlipModal isOpen={isSlipModalOpen} onClose={() => setIsSlipModalOpen(false)} />
    </main>
  );
}
