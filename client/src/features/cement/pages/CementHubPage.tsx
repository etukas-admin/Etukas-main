import { useEffect, useMemo, useState } from "react";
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
import { marketplaceApi, type StoreProduct } from "../../../services/api";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import {
  CEMENT_STAGE_FILTERS,
  findMasterCementBrandBySlug,
  type CementBrandCatalogItem,
  type CementBrandTier,
  type CementMetadata,
  type CementStageFilter
} from "../../../types/cement";
import { CementBagCalculatorDrawer } from "../components/CementBagCalculatorDrawer";
import { CementPageBanners } from "../../banners";
import { cn } from "../../../lib/utils";

const TIER_FILTERS: ReadonlyArray<{ label: string; value: CementBrandTier | "all" }> = [
  { label: "All Brands", value: "all" },
  { label: "Tier-1 National & Premium", value: "tier1" },
  { label: "TS & AP Regional Brands", value: "regional" }
];

function resolveCementMeta(item: StoreProduct): CementMetadata | null {
  const direct = item.product.cementMetadata;
  if (direct && direct.brand_slug) return direct;
  const raw = item.product.tmtMetadata as
    | (CementMetadata & { _kind?: string })
    | undefined;
  if (raw && (raw._kind === "cement" || raw.brand_slug)) return raw;
  return null;
}

function resolveCementTier(item: StoreProduct, meta: CementMetadata | null): CementBrandTier {
  if (meta?.tier) return meta.tier;
  if (meta?.brand_slug) {
    const preset = findMasterCementBrandBySlug(meta.brand_slug);
    if (preset) return preset.tier;
  }
  const lower = `${item.product.name} ${item.product.brand || ""}`.toLowerCase();
  if (
    lower.includes("ultratech") ||
    lower.includes("bharathi") ||
    lower.includes("ramco") ||
    lower.includes("acc") ||
    lower.includes("ambuja") ||
    lower.includes("dalmia")
  ) {
    return "tier1";
  }
  return "regional";
}

function matchesCementStage(
  item: StoreProduct,
  meta: CementMetadata | null,
  stage: CementStageFilter
): boolean {
  if (stage === "all") return true;
  if (meta?.variants && meta.variants.length > 0) {
    return meta.variants.some(
      (v) => v.is_active !== false && Array.isArray(v.stage_tags) && v.stage_tags.includes(stage)
    );
  }
  const text = `${item.product.name} ${item.product.description}`.toLowerCase();
  if (stage === "rcc") {
    return (
      text.includes("opc") ||
      text.includes("53") ||
      text.includes("rcc") ||
      text.includes("slab") ||
      text.includes("column")
    );
  }
  if (stage === "brickwork") {
    return (
      text.includes("ppc") ||
      text.includes("brick") ||
      text.includes("plaster") ||
      text.includes("masonry")
    );
  }
  return (
    text.includes("psc") ||
    text.includes("water") ||
    text.includes("coastal") ||
    text.includes("shield") ||
    text.includes("weather") ||
    text.includes("premium")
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
  const [calcNotice, setCalcNotice] = useState<string | null>(null);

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

  const locationCity =
    activeAddress?.city || activeAddress?.district || "your site";
  const cityParam = activeAddress?.city || activeAddress?.district;
  const trimmedSearch = searchQuery.trim() || undefined;

  const cementQuery = useQuery({
    queryKey: [
      "cement-marketplace-products",
      trimmedSearch ?? "",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: "cement",
          q: trimmedSearch,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const allCementQuery = useQuery({
    queryKey: [
      "cement-marketplace-products",
      "",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    enabled: Boolean(trimmedSearch) && isCalcOpen,
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: "cement",
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const rawItems = cementQuery.data?.data ?? [];
  const allCementItems = trimmedSearch
    ? (allCementQuery.data?.data ?? rawItems)
    : rawItems;

  const filteredItems = useMemo(() => {
    return rawItems.filter((item) => {
      const meta = resolveCementMeta(item);
      if (selectedTier !== "all" && resolveCementTier(item, meta) !== selectedTier) {
        return false;
      }
      if (!matchesCementStage(item, meta, selectedStage)) {
        return false;
      }
      return true;
    });
  }, [rawItems, selectedTier, selectedStage]);

  const calculatorBrandOptions = useMemo<CementBrandCatalogItem[]>(() => {
    return allCementItems.map((item) => {
      const meta = resolveCementMeta(item);
      const bagInr = Math.round((item.priceMinor / 100) * 100) / 100;
      const slug = meta?.brand_slug || item.id;
      const name = meta?.brand_name || item.product.name;
      return {
        id: item.id,
        slug,
        name,
        tier: resolveCementTier(item, meta),
        manufacturer: item.store.name,
        origin_region: item.store.city,
        tagline: item.product.description || item.product.name,
        monogram: name.slice(0, 2).toUpperCase(),
        accent_from: "#C52228",
        accent_to: "#1e293b",
        bag_accent: "#facc15",
        badge_text: "Verified Partner Rate",
        available_grades: (meta?.variants ?? []).map((v) => v.grade),
        bis_codes: [],
        starting_price_per_bag_inr: bagInr,
        starting_price_per_ton_inr: bagInr * 20,
        moq_bags: item.minOrderQuantity || meta?.moq_bags || 1,
        is_fresh_stock: meta?.is_fresh_stock ?? true,
        freshness_days: 7,
        batch_date: meta?.batch_date || "",
        gst_percent: meta?.gst_percent ?? 28,
        unloading: meta?.unloading ?? {
          mode: "included",
          charge_per_bag_inr: 0,
          upper_floor_extra_per_bag_inr: 0
        },
        bulk_slabs: meta?.bulk_slabs ?? [],
        variants: meta?.variants ?? [],
        store_product_id: item.id,
        store_id: item.store.id,
        store_name: item.store.name,
        store_city: item.store.city,
        distance_km: item.distanceKm ?? null,
        has_live_seller_listing: true
      };
    });
  }, [allCementItems]);

  const handleStageChange = (stage: CementStageFilter) => {
    setSelectedStage(stage);
    setCalcNotice(null);
    const next = new URLSearchParams(searchParams);
    if (stage === "all") {
      next.delete("stage");
    } else {
      next.set("stage", stage);
    }
    setSearchParams(next, { replace: true });
  };

  return (
    <main className="min-h-screen bg-gray-50/60 pb-20 md:pb-12">
      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-4 pb-5 lg:px-6">
        <CementPageBanners />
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

        {/* Bag Calculator Callout Banner */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-red-200/80 bg-gradient-to-r from-etukas-pink via-white to-slate-50 p-3.5 shadow-xs sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white shadow-xs">
              <Calculator size={18} />
            </div>
            <div>
              <p className="text-xs font-extrabold text-etukas-black sm:text-sm">
                How many 50 kg cement bags do you need for your slab or wall?
              </p>
              <p className="text-[11px] text-gray-600 sm:text-xs">
                Calculate bags for <strong>RCC Concrete (M20/M25)</strong>, <strong>Brickwork</strong>, or <strong>Wall Plastering</strong> and apply to your order.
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
                placeholder="Search cement brand, grade, seller..."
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

        {/* Results & Radius Meta */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <p>
            Showing <strong className="text-etukas-black">{filteredItems.length}</strong>{" "}
            partner {filteredItems.length === 1 ? "listing" : "listings"} delivering to{" "}
            <strong className="text-etukas-black">{locationCity}</strong>
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck size={13} /> BIS IS 269 / IS 1489 / IS 455 • Live Seller Rates
          </span>
        </div>

        {/* Partner-Only Product Grid (2-col mobile -> 3-col tablet -> 4-col desktop, matching Home & Bricks pages) */}
        {cementQuery.isLoading && filteredItems.length === 0 ? (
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
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <p className="text-sm font-extrabold text-etukas-black">
              No partner cement listings available for {locationCity}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {selectedStage !== "all" || selectedTier !== "all" || searchQuery
                ? "Try resetting filters or changing your delivery location to see nearby verified cement depots."
                : "Products appear here automatically as soon as verified partners add cement listings delivering within your radius."}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {selectedStage !== "all" || selectedTier !== "all" || searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    handleStageChange("all");
                    setSelectedTier("all");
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
            {filteredItems.map((item) => (
              <MarketplaceProductCard
                key={item.id}
                item={item}
                onSelect={(selected) => navigate(`/product/${selected.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      <CementBagCalculatorDrawer
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
        brands={calculatorBrandOptions}
        onApply={({ bags, recommendedGrade, brandSlug }) => {
          const liveMatch =
            allCementItems.find((i) => {
              const meta = resolveCementMeta(i);
              return meta?.brand_slug === brandSlug || i.id === brandSlug;
            }) ?? allCementItems[0];

          if (!liveMatch) {
            setCalcNotice(
              `Cement Calculator estimate: ${bags.toLocaleString("en-IN")} bags (50 kg, ${recommendedGrade}). No verified partners are currently delivering cement to ${locationCity}.`
            );
            return;
          }

          navigate(
            `/product/${liveMatch.id}?qty=${bags}&grade=${encodeURIComponent(recommendedGrade)}`
          );
        }}
      />
    </main>
  );
}
