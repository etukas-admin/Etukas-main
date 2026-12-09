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
  BRICKS_SUBCATEGORIES,
  getBricksSubCategoryInfo,
  type BricksCatalogItem,
  type BricksSubCategory
} from "../../../types/bricks";
import { useBricksCatalog } from "../useBricksCatalog";
import { BricksVisualBadge } from "../components/BricksVisualBadge";
import { WallAreaCalculatorModal } from "../components/WallAreaCalculatorModal";
import { cn } from "../../../lib/utils";

type SubCategoryTab = BricksSubCategory | "all";

function isValidSubCategory(val: string | null): val is BricksSubCategory {
  return (
    val === "red-clay-bricks" ||
    val === "fly-ash-bricks" ||
    val === "aac-blocks" ||
    val === "cement-bricks" ||
    val === "concrete-blocks"
  );
}

function BrickCatalogCard({ item }: { item: BricksCatalogItem }) {
  const orderHref = `/products/bricks-blocks/${encodeURIComponent(
    item.category_slug
  )}/${encodeURIComponent(item.slug)}${
    item.store_product_id
      ? `?seller=${encodeURIComponent(item.store_product_id)}`
      : ""
  }`;
  const isAac = item.sub_category === "aac-blocks";
  const isBlock =
    item.sub_category === "aac-blocks" ||
    item.sub_category === "concrete-blocks";
  const subInfo = getBricksSubCategoryInfo(item.sub_category);
  const deliveryRatePerKm = item.delivery_charge_per_brick_per_km_inr ?? 0;
  const isLongRangeManufacturer = (item.delivery_radius_km ?? 0) >= 500;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-md">
      <Link to={orderHref} className="block">
        <BricksVisualBadge item={item} mode="card" />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-gray-700 sm:text-[10px]">
              {subInfo.shortName}
            </span>
            {item.distance_km != null ? (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 sm:text-[10px]">
                <MapPin size={9} /> {item.distance_km} km away
              </span>
            ) : null}
          </div>

          <Link to={orderHref} className="mt-1.5 block">
            <h3 className="line-clamp-2 text-sm font-black leading-snug text-etukas-black transition-colors group-hover:text-etukas-red sm:text-base">
              {item.name}
            </h3>
          </Link>

          <p className="mt-0.5 truncate text-[10px] font-semibold text-gray-500 sm:text-[11px]">
            {item.origin_region}
          </p>

          {/* Spec Pills: Compressive Strength, MOQ, Radius, Delivery Charge */}
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[9px] font-extrabold text-gray-700 sm:text-[10px]">
              {item.compressive_strength_mpa}
            </span>
            <span className="rounded-md bg-etukas-pink px-1.5 py-0.5 text-[9px] font-extrabold text-etukas-red ring-1 ring-etukas-red/20 sm:text-[10px]">
              {item.moq_label}
            </span>
            {isLongRangeManufacturer ? (
              <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[9px] font-extrabold text-indigo-700 sm:text-[10px]">
                {item.delivery_radius_km}+ km Supply
              </span>
            ) : item.delivery_radius_km ? (
              <span className="rounded-md bg-orange-50 px-1.5 py-0.5 text-[9px] font-bold text-orange-800 sm:text-[10px]">
                Up to {item.delivery_radius_km} km
              </span>
            ) : null}
            {deliveryRatePerKm > 0 ? (
              <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 sm:text-[10px]">
                Delivery: ₹{deliveryRatePerKm}/{isBlock ? "blk" : "pc"}/km
              </span>
            ) : null}
          </div>

          {/* Starting Price Box */}
          <div className="mt-3 flex items-end justify-between gap-2 rounded-xl border border-gray-100 bg-gray-50/90 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
            <div>
              <span className="block text-[9px] font-bold uppercase tracking-wider text-gray-500 sm:text-[10px]">
                {isAac ? "Factory Rate" : "Yard Rate"}
              </span>
              {isAac ? (
                <div className="mt-0.5">
                  <div className="flex items-baseline gap-1">
                    <span className="text-base font-black tabular-nums text-etukas-black sm:text-xl">
                      ₹{item.starting_price_per_cbm_inr.toLocaleString("en-IN")}
                    </span>
                    <span className="text-[10px] font-bold text-gray-500 sm:text-xs">
                      / CBM
                    </span>
                  </div>
                  <div className="text-[10px] font-bold text-gray-600 tabular-nums sm:text-[11px]">
                    ₹{item.starting_price_per_piece_inr.toLocaleString("en-IN")} / pc
                  </div>
                </div>
              ) : (
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-base font-black tabular-nums text-etukas-black sm:text-xl">
                    ₹{item.starting_price_per_piece_inr.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] font-bold text-gray-500 sm:text-xs">
                    / {isBlock ? "block" : "brick"}
                  </span>
                </div>
              )}
            </div>

            <div className="text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 sm:px-2 sm:text-[10px]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Verified
              </span>
              <p className="mt-1 hidden items-center justify-end gap-1 text-[10px] font-semibold text-gray-500 sm:flex">
                <Truck size={10} className="text-etukas-red" />
                <span className="max-w-[110px] truncate">
                  {item.delivery_eta || "Same day"}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3">
          <Link
            to={orderHref}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-etukas-red px-3 py-2 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-red-700 active:scale-[0.99] sm:px-4 sm:py-2.5 sm:text-sm"
          >
            <span>Select Sizes &amp; Order</span>
            <ArrowRight size={14} />
          </Link>
          {item.store_name ? (
            <p className="mt-1.5 flex items-center justify-center gap-1 truncate text-[10px] font-semibold text-gray-500">
              <CheckCircle2 size={10} className="shrink-0 text-emerald-600" />
              <span className="truncate">{item.store_name}</span>
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function BricksHubPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);

  const initialTab = searchParams.get("type");
  const [selectedSubCategory, setSelectedSubCategory] =
    useState<SubCategoryTab>(
      isValidSubCategory(initialTab) ? initialTab : "all"
    );
  const [searchQuery, setSearchQuery] = useState("");
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const [calcNotice, setCalcNotice] = useState<string | null>(null);

  useEffect(() => {
    const paramType = searchParams.get("type");
    const normalized: SubCategoryTab = isValidSubCategory(paramType)
      ? paramType
      : "all";
    if (normalized !== selectedSubCategory) {
      setSelectedSubCategory(normalized);
    }
  }, [searchParams, selectedSubCategory]);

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

  const locationCity =
    activeAddress?.city || activeAddress?.district || "your site";

  const {
    items,
    isLoading,
    appliedRadiusKm,
    radiusExpanded,
    includesLongRangeManufacturers
  } = useBricksCatalog({
    subCategory: selectedSubCategory,
    q: searchQuery,
    city: activeAddress?.city || activeAddress?.district,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  const { items: allCatalogItems } = useBricksCatalog({
    subCategory: "all",
    city: activeAddress?.city || activeAddress?.district,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  const handleTabChange = (tab: SubCategoryTab) => {
    setSelectedSubCategory(tab);
    setCalcNotice(null);
    const next = new URLSearchParams(searchParams);
    if (tab === "all") {
      next.delete("type");
    } else {
      next.set("type", tab);
    }
    setSearchParams(next, { replace: true });
  };

  const groupedSections = useMemo(() => {
    return BRICKS_SUBCATEGORIES.map((sub) => ({
      sub,
      items: items.filter((item) => item.sub_category === sub.slug)
    })).filter((g) => g.items.length > 0);
  }, [items]);

  return (
    <main className="min-h-screen bg-gray-50/60 pb-20 md:pb-12">
      {/* Compact Crimson Hero Banner */}
      <section className="bg-gradient-to-r from-[#9e141a] via-[#C52228] to-[#dc3545] text-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:py-7 lg:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white backdrop-blur-xs">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
                  Verified Partner Listings
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-bold text-red-50">
                  <MapPin size={10} /> {deliveryLabel}
                </span>
              </div>

              <h1 className="mt-2 text-xl font-black tracking-tight sm:text-3xl">
                BRICKS &amp; BLOCKS — Partner Kilns &amp; Manufacturers
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-red-50/95 sm:text-sm">
                Browse live partner listings across Clay Bricks, Fly Ash Bricks, AAC Blocks, Cement Bricks, and Concrete Blocks delivering to{" "}
                <strong>{locationCity}</strong>.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsCalcOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-etukas-red shadow-md transition hover:bg-red-50 active:scale-[0.98]"
              >
                <Calculator size={15} />
                <span>Wall Area Calculator</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 lg:px-6">
        {/* Wall Area Calculator Highlight Strip */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200/80 bg-gradient-to-r from-etukas-pink via-white to-slate-50 p-3.5 shadow-xs sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white shadow-xs">
              <Sparkles size={18} />
            </div>
            <div>
              <p className="text-xs font-extrabold text-etukas-black sm:text-sm">
                Unsure how many bricks or AAC blocks your wall needs?
              </p>
              <p className="text-[11px] text-gray-600 sm:text-xs">
                Enter <strong>Wall Length × Height (ft)</strong>, deduct doors/windows, and calculate exact quantity (+5% wastage buffer).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsCalcOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-etukas-black px-3.5 py-2 text-xs font-bold text-white transition hover:bg-gray-800"
          >
            <Calculator size={14} />
            <span>Open Wall Calculator</span>
            <ArrowRight size={13} />
          </button>
        </div>

        {/* All Bricks Categories Tabs + Search */}
        <div className="space-y-3 rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-xs sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Bricks and Blocks categories"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedSubCategory === "all"}
                onClick={() => handleTabChange("all")}
                className={cn(
                  "shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition",
                  selectedSubCategory === "all"
                    ? "bg-etukas-red text-white shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                )}
              >
                All Bricks Categories
              </button>
              {BRICKS_SUBCATEGORIES.map((sub) => {
                const active = selectedSubCategory === sub.slug;
                return (
                  <button
                    key={sub.slug}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleTabChange(sub.slug)}
                    className={cn(
                      "shrink-0 rounded-xl px-3.5 py-2 text-left transition",
                      active
                        ? "bg-etukas-red text-white shadow-xs"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    )}
                  >
                    <span className="block whitespace-nowrap text-xs font-extrabold">
                      {sub.shortName}
                    </span>
                    <span
                      className={cn(
                        "block whitespace-nowrap text-[10px] font-semibold",
                        active ? "text-red-100" : "text-gray-500"
                      )}
                    >
                      {sub.isCode}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full shrink-0 lg:w-72">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Clay, Fly Ash, AAC, area, seller..."
                className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 text-xs font-semibold text-etukas-black outline-none transition focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear bricks filter"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {calcNotice ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <span className="font-bold">{calcNotice}</span>
            <button
              type="button"
              onClick={() => setCalcNotice(null)}
              className="text-xs font-extrabold text-amber-800 hover:underline"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {/* Results & Dynamic Radius Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <div className="flex flex-wrap items-center gap-2">
            <p>
              Showing <strong className="text-etukas-black">{items.length}</strong>{" "}
              partner {items.length === 1 ? "listing" : "listings"}
            </p>
            {appliedRadiusKm != null && items.length > 0 ? (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold",
                  radiusExpanded
                    ? "bg-amber-100 text-amber-900"
                    : "bg-emerald-50 text-emerald-700"
                )}
              >
                {radiusExpanded
                  ? `Expanded to ${appliedRadiusKm} km radius`
                  : `Within ${appliedRadiusKm} km radius`}
              </span>
            ) : null}
            {includesLongRangeManufacturers && items.length > 0 ? (
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-extrabold text-indigo-700">
                Includes 500+ km manufacturers
              </span>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck size={13} /> Direct Kiln &amp; Factory Dispatch
          </span>
        </div>

        {/* Partner-Only Product Grid (2 columns on mobile, 3 on tablet, 4 on desktop) */}
        {isLoading && items.length === 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-72 rounded-2xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <p className="text-sm font-extrabold text-etukas-black">
              No partner bricks or blocks listings available for {locationCity}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {selectedSubCategory !== "all" || searchQuery
                ? "Try resetting filters or changing your delivery location to see nearby yards and 500+ km manufacturers."
                : "Products appear here automatically as soon as verified partners list Clay Bricks, Fly Ash Bricks, AAC Blocks, Cement Bricks, or Concrete Blocks."}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {selectedSubCategory !== "all" || searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    handleTabChange("all");
                    setSearchQuery("");
                  }}
                  className="rounded-xl bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Reset All Filters
                </button>
              ) : null}
              <Link
                to="/location"
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2 text-xs font-bold text-gray-800 hover:bg-gray-100"
              >
                <MapPin size={13} className="text-etukas-red" />
                Change Delivery Location
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedSections.map(({ sub, items: sectionItems }) => (
              <section
                key={sub.slug}
                aria-labelledby={`section-${sub.slug}`}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-gray-200 pb-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id={`section-${sub.slug}`}
                        className="text-lg font-black text-etukas-black sm:text-xl"
                      >
                        {sub.name}
                      </h2>
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-bold text-gray-700">
                        {sub.isCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">{sub.description}</p>
                  </div>
                  <span className="text-xs font-bold text-gray-500">
                    {sectionItems.length}{" "}
                    {sectionItems.length === 1 ? "listing" : "listings"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                  {sectionItems.map((item) => (
                    <BrickCatalogCard
                      key={item.store_product_id || `${item.category_slug}-${item.slug}`}
                      item={item}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <WallAreaCalculatorModal
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
        defaultSubCategory={
          selectedSubCategory === "all" ? "red-clay-bricks" : selectedSubCategory
        }
        allowSubCategorySwitch={true}
        onApply={({ subCategory, variantLabel, pieces }) => {
          const liveMatch = allCatalogItems.find(
            (i) => i.sub_category === subCategory && Boolean(i.store_product_id)
          );
          if (!liveMatch) {
            handleTabChange(subCategory);
            setCalcNotice(
              `Wall Calculator estimate: ${pieces.toLocaleString("en-IN")} ${
                subCategory === "aac-blocks" || subCategory === "concrete-blocks"
                  ? "blocks"
                  : "bricks"
              } (${variantLabel}). No verified partners have listed ${
                getBricksSubCategoryInfo(subCategory).shortName
              } in your delivery range yet.`
            );
            return;
          }
          navigate(
            `/products/bricks-blocks/${encodeURIComponent(
              liveMatch.category_slug
            )}/${encodeURIComponent(
              liveMatch.slug
            )}?seller=${encodeURIComponent(
              liveMatch.store_product_id || ""
            )}&calcQty=${pieces}&calcVariant=${encodeURIComponent(variantLabel)}`
          );
        }}
      />
    </main>
  );
}
