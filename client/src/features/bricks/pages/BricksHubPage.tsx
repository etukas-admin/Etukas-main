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
  BRICKS_MASTER_CATALOG,
  BRICKS_SUBCATEGORIES,
  type BricksCatalogItem,
  type BricksSubCategory
} from "../../../types/bricks";
import { useBricksCatalog } from "../useBricksCatalog";
import { BricksVisualBadge } from "../components/BricksVisualBadge";
import { WallAreaCalculatorModal } from "../components/WallAreaCalculatorModal";
import { cn } from "../../../lib/utils";

type SubCategoryTab = BricksSubCategory | "all";

function BrickCatalogCard({ item }: { item: BricksCatalogItem }) {
  const orderHref = `/products/bricks-blocks/${encodeURIComponent(
    item.category_slug
  )}/${encodeURIComponent(item.slug)}`;
  const isAac = item.sub_category === "aac-blocks";

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-md">
      <Link to={orderHref} className="block">
        <BricksVisualBadge item={item} mode="card" />
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link to={orderHref}>
                <h3 className="line-clamp-2 text-base font-black text-etukas-black transition-colors group-hover:text-etukas-red">
                  {item.name}
                </h3>
              </Link>
              <p className="mt-0.5 truncate text-[11px] font-semibold text-gray-500">
                {item.telugu_subtitle}
              </p>
            </div>
          </div>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gray-600">
            {item.tagline}
          </p>

          {/* Spec Pills: Compressive Strength + MOQ */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-extrabold text-gray-700">
              {item.compressive_strength_mpa}
            </span>
            <span className="rounded-md bg-etukas-pink px-2 py-0.5 text-[10px] font-extrabold text-etukas-red ring-1 ring-etukas-red/20">
              {item.moq_label}
            </span>
            {item.unloading.mode === "included" ? (
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                Unloading Incl.
              </span>
            ) : null}
          </div>

          {/* Starting Price Box */}
          <div className="mt-4 flex items-end justify-between rounded-xl border border-gray-100 bg-gray-50/90 px-3.5 py-2.5">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                {isAac ? "Starting Factory Rate" : "Starting Kiln / Yard Rate"}
              </span>
              {isAac ? (
                <div className="mt-0.5 space-y-0.5">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black tabular-nums text-etukas-black">
                      ₹{item.starting_price_per_cbm_inr.toLocaleString("en-IN")}
                    </span>
                    <span className="text-xs font-bold text-gray-500">/ CBM</span>
                  </div>
                  <div className="text-[11px] font-bold text-gray-600 tabular-nums">
                    From ₹{item.starting_price_per_piece_inr.toLocaleString("en-IN")} / piece
                  </div>
                </div>
              ) : (
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-xl font-black tabular-nums text-etukas-black">
                    ₹{item.starting_price_per_piece_inr.toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs font-bold text-gray-500">/ piece</span>
                </div>
              )}
            </div>

            <div className="text-right">
              {item.has_live_seller_listing && item.store_product_id ? (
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
                <span className="truncate max-w-[110px]">
                  {item.distance_km != null
                    ? `${item.distance_km} km • ${item.delivery_eta || "Same day"}`
                    : item.origin_region.split(",")[0]}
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
            <span>Select Sizes &amp; Order</span>
            <ArrowRight size={15} />
          </Link>
          {item.has_live_seller_listing && item.store_name ? (
            <p className="mt-1.5 flex items-center justify-center gap-1 text-[10px] font-semibold text-gray-500">
              <CheckCircle2 size={11} className="text-emerald-600" />
              <span>Seller: {item.store_name}</span>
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

export function BricksHubPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);

  const initialTab = (searchParams.get("type") as SubCategoryTab | null) ?? "all";
  const [selectedSubCategory, setSelectedSubCategory] = useState<SubCategoryTab>(
    initialTab === "red-clay-bricks" ||
      initialTab === "fly-ash-bricks" ||
      initialTab === "aac-blocks" ||
      initialTab === "concrete-blocks"
      ? initialTab
      : "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isCalcOpen, setIsCalcOpen] = useState(false);

  useEffect(() => {
    const paramType = (searchParams.get("type") as SubCategoryTab | null) ?? "all";
    const normalized: SubCategoryTab =
      paramType === "red-clay-bricks" ||
      paramType === "fly-ash-bricks" ||
      paramType === "aac-blocks" ||
      paramType === "concrete-blocks"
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

  const locationCity = activeAddress?.city || activeAddress?.district || "Hyderabad";

  const { items, isLoading } = useBricksCatalog({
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
                  Live Kiln &amp; Factory Rates
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-bold text-red-50">
                  <MapPin size={10} /> {deliveryLabel}
                </span>
              </div>

              <h1 className="mt-2 text-xl font-black tracking-tight sm:text-3xl">
                BRICKS &amp; BLOCKS — Telangana &amp; AP Kiln &amp; Plant Rates
              </h1>
              <p className="mt-1 max-w-2xl text-xs text-red-50/95 sm:text-sm">
                Order Karimnagar, Krishna Belt &amp; Kadiyam Red Clay Bricks, Hydraulic Fly Ash Bricks, AAC Blocks (Birla, UltraTech, NCL), and Concrete Blocks serving{" "}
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
                Enter <strong>Wall Length × Height (ft)</strong>, deduct doors/windows, and auto-apply exact quantity (+5% wastage buffer).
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

        {/* 4 Core Sub-Category Tabs + Search */}
        <div className="space-y-3 rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-xs sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Bricks and Blocks sub-categories"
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
                All Categories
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
                    <span className="block text-xs font-extrabold whitespace-nowrap">
                      {sub.shortName}
                    </span>
                    <span
                      className={cn(
                        "block text-[10px] font-semibold whitespace-nowrap",
                        active ? "text-red-100" : "text-gray-500"
                      )}
                    >
                      {sub.teluguTitle} • {sub.isCode}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-72 shrink-0">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Karimnagar, Birla, Fly Ash..."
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

        {/* Results Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <p>
            Showing <strong className="text-etukas-black">{items.length}</strong>{" "}
            verified masonry options
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck size={13} /> IS 1077 / IS 12894 / IS 2185 Certified • Direct Kiln &amp; Plant Dispatch
          </span>
        </div>

        {/* Catalog Grid (Grouped by 4 Sub-Categories when "All", or flat when filtered) */}
        {isLoading && items.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-80 rounded-2xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <p className="text-sm font-extrabold text-etukas-black">
              No bricks or blocks match your current filter
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Reset filters to browse all Red Clay, Fly Ash, AAC Blocks, and Concrete Blocks.
            </p>
            <button
              type="button"
              onClick={() => {
                handleTabChange("all");
                setSearchQuery("");
              }}
              className="mt-4 rounded-xl bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {groupedSections.map(({ sub, items: sectionItems }) => (
              <section key={sub.slug} aria-labelledby={`section-${sub.slug}`} className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-gray-200 pb-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id={`section-${sub.slug}`}
                        className="text-lg font-black text-etukas-black sm:text-xl"
                      >
                        {sub.name}
                      </h2>
                      <span className="rounded-full bg-etukas-pink px-2.5 py-0.5 text-[11px] font-extrabold text-etukas-red">
                        {sub.teluguTitle}
                      </span>
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-bold text-gray-700">
                        {sub.isCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">{sub.description}</p>
                  </div>
                  <span className="text-xs font-bold text-gray-500">
                    {sectionItems.length} {sectionItems.length === 1 ? "option" : "options"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sectionItems.map((item) => (
                    <BrickCatalogCard key={`${item.category_slug}-${item.slug}`} item={item} />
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
            (i) =>
              i.sub_category === subCategory &&
              i.has_live_seller_listing &&
              Boolean(i.store_product_id)
          );
          const target =
            liveMatch ??
            allCatalogItems.find((i) => i.sub_category === subCategory) ??
            BRICKS_MASTER_CATALOG.find((i) => i.sub_category === subCategory) ??
            allCatalogItems[0] ??
            BRICKS_MASTER_CATALOG[0];
          if (!target) return;
          navigate(
            `/products/bricks-blocks/${encodeURIComponent(
              target.category_slug
            )}/${encodeURIComponent(
              target.slug
            )}?calcQty=${pieces}&calcVariant=${encodeURIComponent(variantLabel)}`
          );
        }}
      />
    </main>
  );
}
