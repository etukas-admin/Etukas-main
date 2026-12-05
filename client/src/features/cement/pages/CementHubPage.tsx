import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Truck,
  X
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import {
  CEMENT_STAGE_FILTERS,
  type CementBrandCatalogItem,
  type CementBrandTier,
  type CementStageFilter
} from "../../../types/cement";
import { useCementBrands } from "../useCementCatalog";
import { CementBrandVisual } from "../components/CementBrandVisual";
import { CementBagCalculatorDrawer } from "../components/CementBagCalculatorDrawer";
import { cn } from "../../../lib/utils";

const TIER_FILTERS: ReadonlyArray<{ label: string; value: CementBrandTier | "all" }> = [
  { label: "All Brands", value: "all" },
  { label: "Tier-1 National & Premium", value: "tier1" },
  { label: "TS & AP Regional Brands", value: "regional" }
];

function CementBrandCard({ brand }: { brand: CementBrandCatalogItem }) {
  const orderHref = `/products/cement/${encodeURIComponent(brand.slug)}`;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-md">
      <Link to={orderHref} className="block">
        <CementBrandVisual brand={brand} mode="card" />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="min-w-0">
            <Link to={orderHref}>
              <h3 className="truncate text-base font-black text-etukas-black transition-colors group-hover:text-etukas-red">
                {brand.name}
              </h3>
            </Link>
            <p className="truncate text-[11px] font-medium text-gray-500">
              {brand.manufacturer}
            </p>
          </div>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gray-600">
            {brand.tagline}
          </p>

          {/* Trust Pills: Fresh Stock (< 30 Days) + MOQ */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {brand.is_fresh_stock ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 size={10} /> Fresh Stock (&lt; 30 Days)
              </span>
            ) : (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Batch: {brand.batch_date}
              </span>
            )}
            <span className="rounded-md bg-etukas-pink px-2 py-0.5 text-[10px] font-extrabold text-etukas-red ring-1 ring-etukas-red/20">
              MOQ: {brand.moq_bags} Bags
            </span>
          </div>

          {/* Starting Bag Price + Per MT Equivalent */}
          <div className="mt-4 flex items-end justify-between rounded-xl border border-gray-100 bg-gray-50/90 px-3.5 py-2.5">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                50 kg Bag (incl. GST)
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="text-xl font-black tabular-nums text-etukas-black">
                  From ₹{brand.starting_price_per_bag_inr.toLocaleString("en-IN")}
                </span>
                <span className="text-xs font-bold text-gray-500">/ bag</span>
              </div>
              <span className="block text-[11px] font-bold text-gray-500 tabular-nums">
                ₹{brand.starting_price_per_ton_inr.toLocaleString("en-IN")} / MT (20 bags)
              </span>
            </div>

            <div className="text-right">
              {brand.has_live_seller_listing && brand.store_product_id ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  Verified Seller
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  Indicative Rate
                </span>
              )}
              <p className="mt-1 flex items-center justify-end gap-1 text-[10px] font-semibold text-gray-500">
                <Truck size={10} className="text-etukas-red" />
                <span className="max-w-[105px] truncate">
                  {brand.distance_km != null
                    ? `${brand.distance_km} km • ${brand.delivery_eta || "Same day"}`
                    : brand.origin_region.split(",")[0]}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <Link
            to={orderHref}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-red-700 active:scale-[0.99] sm:text-sm"
          >
            <span>Select Grades &amp; Order</span>
            <ArrowRight size={15} />
          </Link>
          {brand.has_live_seller_listing && brand.store_name ? (
            <p className="mt-1.5 flex items-center justify-center gap-1 text-[10px] font-semibold text-gray-500">
              <CheckCircle2 size={11} className="text-emerald-600" />
              <span>Seller: {brand.store_name}</span>
            </p>
          ) : (
            <p className="mt-1.5 text-center text-[10px] font-medium text-amber-700">
              Reference estimate • Check live local sellers
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

export function CementHubPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);

  const initialStage = (searchParams.get("stage") as CementStageFilter | null) ?? "all";
  const [selectedStage, setSelectedStage] = useState<CementStageFilter>(
    initialStage === "rcc" ||
      initialStage === "brickwork" ||
      initialStage === "waterproof"
      ? initialStage
      : "all"
  );
  const [selectedTier, setSelectedTier] = useState<CementBrandTier | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCalcOpen, setIsCalcOpen] = useState(false);

  useEffect(() => {
    const paramStage = (searchParams.get("stage") as CementStageFilter | null) ?? "all";
    const normalized: CementStageFilter =
      paramStage === "rcc" ||
      paramStage === "brickwork" ||
      paramStage === "waterproof"
        ? paramStage
        : "all";
    if (normalized !== selectedStage) {
      setSelectedStage(normalized);
    }
  }, [searchParams, selectedStage]);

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

  const locationCity = activeAddress?.city || activeAddress?.district || "Hyderabad";

  const { brands, isLoading } = useCementBrands({
    tier: selectedTier,
    stage: selectedStage,
    q: searchQuery,
    city: activeAddress?.city || activeAddress?.district,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  const { brands: allBrands } = useCementBrands({
    tier: "all",
    stage: "all",
    city: activeAddress?.city || activeAddress?.district,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  const handleStageChange = (stage: CementStageFilter) => {
    setSelectedStage(stage);
    const next = new URLSearchParams(searchParams);
    if (stage === "all") {
      next.delete("stage");
    } else {
      next.set("stage", stage);
    }
    setSearchParams(next, { replace: true });
  };

  const tier1Brands = useMemo(
    () => brands.filter((b) => b.tier === "tier1"),
    [brands]
  );
  const regionalBrands = useMemo(
    () => brands.filter((b) => b.tier === "regional"),
    [brands]
  );

  return (
    <main className="min-h-screen bg-gray-50/60 pb-20 md:pb-12">
      {/* Crimson Hero Banner */}
      <section className="bg-gradient-to-r from-[#9e141a] via-[#C52228] to-[#dc3545] text-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:py-7 lg:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-xs">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
                  Fresh Batch &lt; 30 Days
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-bold text-red-50">
                  <MapPin size={10} /> {deliveryLabel}
                </span>
              </div>

              <h1 className="mt-2 text-xl font-black tracking-tight sm:text-3xl">
                TOP CEMENT BRANDS — Live 50 kg Bag &amp; Bulk MT Rates
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-red-50/95 sm:text-sm">
                Compare OPC 53 (RCC Slabs), PPC (Brickwork &amp; Plastering), and PSC/Weather-Shield cement across Tier-1 &amp; Telangana/AP Regional plants serving{" "}
                <strong>{locationCity}</strong>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsCalcOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-etukas-red shadow-md transition hover:bg-red-50 active:scale-[0.98]"
              >
                <Calculator size={15} />
                <span>Cement Bag Calculator</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 lg:px-6">
        {/* Bag Calculator Callout Banner */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200/80 bg-gradient-to-r from-etukas-pink via-white to-slate-50 p-3.5 shadow-xs sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white shadow-xs">
              <Sparkles size={18} />
            </div>
            <div>
              <p className="text-xs font-extrabold text-etukas-black sm:text-sm">
                How many 50 kg cement bags do you need for your slab or wall?
              </p>
              <p className="text-[11px] text-gray-600 sm:text-xs">
                Calculate bags for <strong>RCC Concrete (M20/M25)</strong>, <strong>Brickwork</strong>, or <strong>Wall Plastering</strong> and auto-apply to your order.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCalcOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-etukas-black px-3.5 py-2 text-xs font-bold text-white transition hover:bg-gray-800"
          >
            <Calculator size={14} />
            <span>Open Bag Calculator</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* Shop by Construction Stage Quick Pills + Tier Toggle + Search */}
        <div className="space-y-3 rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-xs sm:p-4">
          <div>
            <span className="mb-2 block text-[11px] font-extrabold uppercase tracking-wider text-gray-400">
              Shop by Construction Stage
            </span>
            <div
              role="group"
              aria-label="Shop by construction stage"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              {CEMENT_STAGE_FILTERS.map((stage) => {
                const active = selectedStage === stage.value;
                return (
                  <button
                    key={stage.value}
                    type="button"
                    onClick={() => handleStageChange(stage.value)}
                    className={cn(
                      "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition-all",
                      active
                        ? "border-etukas-red bg-etukas-red text-white shadow-xs"
                        : "border-gray-200 bg-gray-50 text-gray-700 hover:border-etukas-red/50 hover:text-etukas-red"
                    )}
                  >
                    {stage.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-gray-100 pt-3 md:flex-row md:items-center md:justify-between">
            <div
              role="group"
              aria-label="Brand tier filter"
              className="inline-flex w-full overflow-x-auto rounded-xl bg-gray-100 p-1 md:w-auto"
            >
              {TIER_FILTERS.map((tier) => {
                const active = selectedTier === tier.value;
                return (
                  <button
                    key={tier.value}
                    type="button"
                    onClick={() => setSelectedTier(tier.value)}
                    className={cn(
                      "flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-extrabold transition-all md:flex-none",
                      active
                        ? "bg-white text-etukas-red shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    {tier.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search UltraTech, Bharathi, Maha, NCL..."
                className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 text-xs font-semibold text-etukas-black outline-none transition focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear cement search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Results Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <p>
            Showing <strong className="text-etukas-black">{brands.length}</strong> cement brands
            {selectedTier === "all"
              ? ` (${tier1Brands.length} Tier-1 National • ${regionalBrands.length} TS & AP Regional)`
              : ""}
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck size={13} /> BIS IS 269 / IS 1489 / IS 455 • 50 kg Standard Bags (20 Bags = 1 MT)
          </span>
        </div>

        {/* Brand Grids */}
        {isLoading && brands.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-80 rounded-2xl" />
            ))}
          </div>
        ) : brands.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <p className="text-sm font-extrabold text-etukas-black">
              No cement brands match your current filters
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Reset filters to explore all 14 Tier-1 &amp; TS/AP Regional cement brands.
            </p>
            <button
              type="button"
              onClick={() => {
                handleStageChange("all");
                setSelectedTier("all");
                setSearchQuery("");
              }}
              className="mt-4 rounded-xl bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {tier1Brands.length > 0 ? (
              <section aria-labelledby="tier1-cement-heading" className="space-y-3">
                <div className="flex items-end justify-between border-b border-gray-200 pb-2">
                  <div>
                    <h2
                      id="tier1-cement-heading"
                      className="text-lg font-black text-etukas-black sm:text-xl"
                    >
                      Tier-1 National &amp; Premium Brands
                    </h2>
                    <p className="text-xs text-gray-500">
                      UltraTech, Bharathi, Ramco, ACC, Ambuja &amp; Dalmia — trusted for high-rise RCC &amp; water-shield slabs
                    </p>
                  </div>
                  <span className="text-xs font-bold text-gray-500">
                    {tier1Brands.length} brands
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tier1Brands.map((brand) => (
                    <CementBrandCard key={brand.slug} brand={brand} />
                  ))}
                </div>
              </section>
            ) : null}

            {regionalBrands.length > 0 ? (
              <section aria-labelledby="regional-cement-heading" className="space-y-3">
                <div className="flex items-end justify-between border-b border-gray-200 pb-2">
                  <div>
                    <h2
                      id="regional-cement-heading"
                      className="text-lg font-black text-etukas-black sm:text-xl"
                    >
                      Popular Regional &amp; Value Brands (TS &amp; AP)
                    </h2>
                    <p className="text-xs text-gray-500">
                      Maha, Nagarjuna (NCL), Priya, Penna, Zuari, KCP, Coromandel King &amp; Sagar — direct local plant pricing
                    </p>
                  </div>
                  <span className="text-xs font-bold text-gray-500">
                    {regionalBrands.length} brands
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {regionalBrands.map((brand) => (
                    <CementBrandCard key={brand.slug} brand={brand} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>

      <CementBagCalculatorDrawer
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
        brands={allBrands}
        onApply={({ bags, recommendedGrade, brandSlug }) => {
          const targetSlug = brandSlug || brands[0]?.slug || allBrands[0]?.slug;
          if (!targetSlug) return;
          navigate(
            `/products/cement/${encodeURIComponent(
              targetSlug
            )}?calcBags=${bags}&calcGrade=${encodeURIComponent(recommendedGrade)}`
          );
        }}
      />
    </main>
  );
}
