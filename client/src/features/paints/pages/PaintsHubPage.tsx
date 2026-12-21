import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  Droplets,
  MapPin,
  Paintbrush,
  Search,
  ShieldCheck,
  Sparkles,
  Store
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import {
  PAINT_FINISH_TYPES,
  PAINT_SUBCATEGORY_META,
  PAINT_TIERS,
  WATERPROOFING_PROBLEMS,
  type PaintMode
} from "@etukas/shared";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../lib/queryKeys";
import { marketplaceApi } from "../../../services/api";
import {
  createSafeImageHandler,
  FALLBACK_PRODUCT_IMAGE
} from "../../../utils/imageFallback";
import { PaintsPageBanners } from "../../banners";
import { ADDRESS_CHANGE_EVENT, getDeliveryLabel, getSelectedAddress } from "../../location/locationStore";
import { PaintersListModal } from "../components/PaintersListModal";
import { NearbyProsStrip } from "../../technicians/components/NearbyProsStrip";

type SortOption = "recommended" | "nearest" | "price_asc" | "unit_price_asc";

export function PaintsHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get("mode");
  const [mode, setMode] = useState<PaintMode>(
    initialMode === "prep_waterproofing" ? "prep_waterproofing" : "finishes"
  );
  const [subCategory, setSubCategory] = useState<string>(searchParams.get("sub") || "all");
  const [tier, setTier] = useState<string>("all");
  const [finishType, setFinishType] = useState<string>("all");
  const [waterproofingProblem, setWaterproofingProblem] = useState<string>("all");
  const [brand, setBrand] = useState<string>("all");
  const [tintingOnly, setTintingOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("recommended");
  const [isListModalOpen, setIsListModalOpen] = useState(false);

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

  const modeSubCategories = PAINT_SUBCATEGORY_META.filter((s) => s.mode === mode);

  const switchMode = (nextMode: PaintMode) => {
    setMode(nextMode);
    setSubCategory("all");
    setTier("all");
    setFinishType("all");
    setWaterproofingProblem("all");
    setBrand("all");
    const next = new URLSearchParams(searchParams);
    next.set("mode", nextMode);
    next.delete("sub");
    setSearchParams(next, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;
  const catalogQuery = useQuery({
    queryKey: queryKeys.paints.catalog({
      mode,
      subCategory,
      brand,
      tier,
      finishType,
      waterproofingProblem,
      tintingOnly,
      q: searchQuery.trim(),
      city: cityParam ?? "",
      lat: activeAddress?.latitude ?? null,
      lng: activeAddress?.longitude ?? null,
      sort: sortBy
    }),
    queryFn: ({ signal }) =>
      marketplaceApi.paintCatalog(
        {
          mode,
          subCategory: subCategory !== "all" ? subCategory : undefined,
          brand: brand !== "all" ? brand : undefined,
          tier: mode === "finishes" && tier !== "all" ? tier : undefined,
          finishType: mode === "finishes" && finishType !== "all" ? finishType : undefined,
          waterproofingProblem:
            mode === "prep_waterproofing" && waterproofingProblem !== "all"
              ? waterproofingProblem
              : undefined,
          tintingOnly: mode === "finishes" && tintingOnly ? true : undefined,
          q: searchQuery.trim() || undefined,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          sort: sortBy
        },
        { signal }
      )
  });

  const items = (catalogQuery.data?.items ?? []).filter(
    (fam) => fam.hasLocalOffer && Boolean(fam.bestOffer)
  );
  const brands = catalogQuery.data?.brands ?? [];
  const hasActiveFilters =
    subCategory !== "all" ||
    brand !== "all" ||
    tier !== "all" ||
    finishType !== "all" ||
    waterproofingProblem !== "all" ||
    tintingOnly ||
    searchQuery.trim().length > 0;

  const clearFilters = () => {
    setSubCategory("all");
    setBrand("all");
    setTier("all");
    setFinishType("all");
    setWaterproofingProblem("all");
    setTintingOnly(false);
    setSearchQuery("");
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      <PaintsPageBanners className="mb-5" />

      {/* Header + Painter's List CTA */}
      <div className="mb-5 flex flex-col justify-between gap-4 rounded-2xl border border-purple-200/70 bg-gradient-to-r from-purple-50/80 via-white to-etukas-pink/50 p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-etukas-red px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
              <ShieldCheck size={12} /> Factory-Sealed Authentic Packs
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-gray-700">
              <MapPin size={11} className="text-etukas-red" /> {deliveryLabel}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-black text-etukas-black sm:text-3xl">
            Paints, Putty & Waterproofing
          </h1>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            Compare live bucket &amp; ₹/L rates from verified paint dealers near you.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsListModalOpen(true)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-etukas-black px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-gray-800 sm:text-sm"
        >
          <ClipboardList size={16} className="text-purple-300" />
          Upload Painter's List
        </button>
      </div>

      {/* Dual-Mode Switcher */}
      <div className="mb-4 grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => switchMode("finishes")}
          className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
            mode === "finishes"
              ? "border-etukas-red bg-red-50/70 shadow-sm ring-1 ring-etukas-red/30"
              : "border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              mode === "finishes" ? "bg-etukas-red text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            <Paintbrush size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-gray-900 sm:text-sm">
              Wall Colors & Finishes
            </p>
            <p className="hidden truncate text-[11px] text-gray-600 sm:block">
              Interior, Exterior, Wood & Metal Enamels
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => switchMode("prep_waterproofing")}
          className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3.5 text-left transition sm:p-4 ${
            mode === "prep_waterproofing"
              ? "border-etukas-red bg-red-50/70 shadow-sm ring-1 ring-etukas-red/30"
              : "border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
              mode === "prep_waterproofing" ? "bg-etukas-red text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            <Droplets size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-black text-gray-900 sm:text-sm">
              Putty & Waterproofing
            </p>
            <p className="hidden truncate text-[11px] text-gray-600 sm:block">
              Wall Putty, Primers, Dr. Fixit & Tools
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
          All {mode === "finishes" ? "Finishes" : "Prep & Waterproofing"}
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

      {/* Search & Mode-Specific Filters */}
      <div className="mb-5 space-y-3 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                mode === "finishes"
                  ? "Search Royale Shyne, Tractor, Birla Opus Calista, JSW Halo..."
                  : "Search Birla White 40kg, Dr. Fixit Roofseal, Damp Proof..."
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
            <option value="unit_price_asc">Lowest ₹/L or ₹/kg</option>
            <option value="price_asc">Lowest Pack Price</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "finishes" ? (
            <>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value)}
                className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-700 capitalize"
              >
                <option value="all">Tier: Any</option>
                {PAINT_TIERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={finishType}
                onChange={(e) => setFinishType(e.target.value)}
                className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-700"
              >
                <option value="all">Finish: Any</option>
                {PAINT_FINISH_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-900">
                <input
                  type="checkbox"
                  checked={tintingOnly}
                  onChange={(e) => setTintingOnly(e.target.checked)}
                />
                Tinting Machine Dealers Only
              </label>
            </>
          ) : (
            <>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                Solve Problem:
              </span>
              <button
                type="button"
                onClick={() => setWaterproofingProblem("all")}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  waterproofingProblem === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                All
              </button>
              {WATERPROOFING_PROBLEMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setWaterproofingProblem(p.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    waterproofingProblem === p.id
                      ? "bg-blue-700 text-white"
                      : "bg-blue-50 text-blue-800 hover:bg-blue-100"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Product Family Grid */}
      {catalogQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center sm:p-12">
          <p className="text-sm font-extrabold text-gray-900">
            {hasActiveFilters
              ? "No matching paint products from nearby dealers"
              : "No nearby paint dealers have listed products for your location yet"}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-gray-500">
            {hasActiveFilters
              ? "Try clearing your filters or searching for a different product or brand."
              : "We only show real partner-listed paint products and live dealer rates near your site. Try updating your location or upload your painter's list to get quotes."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold text-gray-800 hover:bg-gray-50"
              >
                Clear Filters
              </button>
            )}
            <Link
              to="/location"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-etukas-red/30 bg-etukas-pink/50 px-4 py-2 text-xs font-bold text-etukas-red hover:bg-etukas-pink"
            >
              <MapPin size={13} /> Change Location
            </Link>
            <button
              type="button"
              onClick={() => setIsListModalOpen(true)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-etukas-black px-4 py-2 text-xs font-extrabold text-white hover:bg-gray-800"
            >
              <ClipboardList size={13} /> Upload Painter's List
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((fam) => (
            <Link
              key={fam.id}
              to={`/products/paints/${encodeURIComponent(fam.slug)}`}
              className="group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-xs transition hover:border-etukas-red/40 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-etukas-pink px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-etukas-red">
                      {fam.brandName}
                    </span>
                    <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      {fam.tier}
                    </span>
                    {fam.shadePricingMode === "one_price" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-black text-purple-900">
                        <Sparkles size={10} /> Any Color, One Price
                      </span>
                    )}
                  </div>
                  {fam.maxDiscountPct > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums">
                      Up to {fam.maxDiscountPct}% OFF
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-start gap-3">
                  {fam.imageUrl ? (
                    <img
                      src={fam.imageUrl}
                      alt={fam.name}
                      onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                      className="h-14 w-14 shrink-0 rounded-xl border border-gray-100 bg-gray-50 object-contain p-1"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-extrabold text-gray-900 group-hover:text-etukas-red">
                      {fam.name}
                    </h2>
                    {fam.bestOffer?.storeName && (
                      <p className="mt-0.5 truncate text-[11px] font-medium text-gray-500">
                        {fam.bestOffer.storeName}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold text-gray-600">
                  <span className="rounded-md bg-gray-100 px-2 py-0.5 capitalize">
                    {fam.finishType.replace(/_/g, " ")}
                  </span>
                  {fam.warrantyYears ? (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-emerald-800">
                      {fam.warrantyYears} Yr Warranty
                    </span>
                  ) : null}
                  {fam.coverageSqftPerUnit ? (
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-800 tabular-nums">
                      ~{fam.coverageSqftPerUnit} sq.ft/{fam.packUnit}
                    </span>
                  ) : null}
                  {fam.isSealedFactoryPack && (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                      Sealed Pack
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between border-t border-gray-100 pt-3">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Partner Price
                  </span>
                  <div className="flex items-baseline gap-2">
                    <strong className="text-lg font-black tabular-nums text-gray-900">
                      ₹{Math.round(fam.startingEffectivePrice).toLocaleString("en-IN")}
                    </strong>
                    {fam.startingPricePerUnit != null && (fam.packUnit === "L" || fam.packUnit === "kg") && (
                      <span className="text-[11px] font-bold tabular-nums text-emerald-700">
                        (₹{fam.startingPricePerUnit}/{fam.packUnit})
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right text-[11px]">
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <Store size={12} /> {fam.localSellersCount} Dealer
                    {fam.localSellersCount === 1 ? "" : "s"}
                  </span>
                  {fam.bestOffer?.distanceKm != null && (
                    <span className="block text-[10px] text-gray-500">
                      {fam.bestOffer.distanceKm} km away
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <NearbyProsStrip tradeSlug="painter" className="mt-8" />
      <PaintersListModal isOpen={isListModalOpen} onClose={() => setIsListModalOpen(false)} />
    </main>
  );
}
