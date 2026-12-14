import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Calculator,
  MapPin,
  Search,
  ShieldCheck,
  X
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { MarketplaceProductCard } from "../../../components/products/MarketplaceProductCard";
import { marketplaceApi } from "../../../services/api";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import {
  BRICKS_SUBCATEGORIES,
  getBricksSubCategoryInfo,
  type BricksSubCategory
} from "../../../types/bricks";
import { resolveBricksSubCategory } from "../bricksCheckoutHelper";
import { WallAreaCalculatorModal } from "../components/WallAreaCalculatorModal";
import { BricksPageBanners } from "../../banners";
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
  const cityParam = activeAddress?.city || activeAddress?.district;
  const trimmedSearch = searchQuery.trim() || undefined;

  const bricksQuery = useQuery({
    queryKey: [
      "bricks-marketplace-products",
      selectedSubCategory,
      trimmedSearch ?? "",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: "bricks-blocks",
          subCategory:
            selectedSubCategory === "all" ? undefined : selectedSubCategory,
          q: trimmedSearch,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const isUnfiltered = selectedSubCategory === "all" && !trimmedSearch;
  const allBricksQuery = useQuery({
    queryKey: [
      "bricks-marketplace-products",
      "all",
      "",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    enabled: !isUnfiltered && isCalcOpen,
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: "bricks-blocks",
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const items = bricksQuery.data?.data ?? [];
  const allBricksItems = isUnfiltered
    ? items
    : (allBricksQuery.data?.data ?? items);
  const appliedRadiusKm = bricksQuery.data?.meta?.appliedRadiusKm ?? null;
  const radiusExpanded = Boolean(bricksQuery.data?.meta?.radiusExpanded);
  const includesLongRangeManufacturers = Boolean(
    bricksQuery.data?.meta?.includesLongRangeManufacturers
  );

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

  return (
    <main className="min-h-screen bg-gray-50/60 pb-20 md:pb-12">
      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-4 pb-5 lg:px-6">
        <BricksPageBanners />
        {/* Verified Partner Listings & Location Radius Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-800">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            Verified Partner Listings
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
            <MapPin size={12} className="text-etukas-red" /> {deliveryLabel}
          </span>
        </div>

        {/* Wall Area Calculator Highlight Strip */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200/80 bg-gradient-to-r from-etukas-pink via-white to-slate-50 p-3.5 shadow-xs sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white shadow-xs">
              <Calculator size={18} />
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

        {/* Partner-Only Product Grid (Exact Home Page 2-col mobile -> 3-col tablet -> 4-col desktop cards) */}
        {bricksQuery.isLoading && items.length === 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-gray-100 bg-white p-3 shadow-sm"
              >
                <Skeleton className="aspect-square w-full rounded-lg" />
                <Skeleton className="mt-3 h-4 w-3/4" />
                <Skeleton className="mt-2 h-3 w-1/2" />
                <div className="mt-4 flex items-center justify-between">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-8 w-14 rounded-lg" />
                </div>
              </div>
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
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {items.map((item) => (
              <MarketplaceProductCard
                key={item.id}
                item={item}
                onSelect={(selected) => navigate(`/product/${selected.id}`)}
              />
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
          const liveMatch = allBricksItems.find(
            (i) => resolveBricksSubCategory(i) === subCategory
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
          navigate(`/product/${liveMatch.id}?qty=${pieces}`);
        }}
      />
    </main>
  );
}
