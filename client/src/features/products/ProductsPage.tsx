import { useEffect, useState } from "react";
import { ArrowRight, Heart, MapPin, SlidersHorizontal, Sparkles, Star, Truck } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { useProducts } from "../../hooks/useMarketplace";
import { formatMoney } from "../../lib/utils";
import { getProductImageUrl, marketplaceApi, type ProductListParams } from "../../services/api";
import { useWishlist } from "../account";
import { ADDRESS_CHANGE_EVENT, getDeliveryLabel, getSelectedAddress } from "../location/locationStore";
import { LocationRefreshingOverlay } from "../location/LocationRefreshingOverlay";
import { TMT_MASTER_BRANDS } from "../../types/tmt";
import { BRICKS_SUBCATEGORIES } from "../../types/bricks";
import { CEMENT_MASTER_BRANDS, findMasterCementBrandBySlug } from "../../types/cement";
import { AD_BANNER_PAGE_KEYS, type AdBannerPageKey } from "@etukas/shared";
import {
  CategoryPageBanners,
  CementArticlesPageBanners,
  ElectricalsPageBanners,
  MachineryPageBanners,
  PaintsPageBanners,
  PlumbingPageBanners
} from "../banners";
import { MACHINERY_CATEGORY_SLUGS, MACHINERY_SERVICES } from "../home/MachineryGrid";
import { formatDistanceLabel } from "../home/homeUtils";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";

const cementBrands = [
  {
    name: "Ramco",
    colors: "from-[#ffeb69] via-[#f7b234] to-[#e45426]",
    imageUrl: "https://d91ztqmtx7u1k.cloudfront.net/ClientContent/Images/ExtraLarge/ramco-super-grade-ppc-fly-ash-cement20240102112321.png"
  },
  { name: "Ultratech", colors: "from-[#ffe06a] via-[#f4bd27] to-[#a4831a]" },
  { name: "Deccan", colors: "from-[#f9fafb] via-[#e5e7eb] to-[#cfd5dc]" },
  { name: "KCP", colors: "from-[#fff06b] via-[#f7c737] to-[#ffffff]" },
  { name: "Nagarjuna", colors: "from-[#f9fafb] via-[#e5e7eb] to-[#c8d1dc]" },
  { name: "Sagar", colors: "from-[#f5f5f4] via-[#d6d3d1] to-[#a8a29e]" },
  { name: "Parasakti", colors: "from-[#f8e45c] via-[#e9bf23] to-[#d59b10]" },
  { name: "Penna", colors: "from-[#f8e55b] via-[#2563eb] to-[#1d4ed8]" },
  { name: "Raasi Gold", colors: "from-[#fbd34d] via-[#f59e0b] to-[#ef7d22]" },
  { name: "MAHA", colors: "from-[#fde047] via-[#facc15] to-[#eab308]" },
  { name: "Bharathi", colors: "from-[#f4f4f5] via-[#e4e4e7] to-[#a1a1aa]" },
  { name: "Birla Gold", colors: "from-[#ffe45c] via-[#f5b52b] to-[#d97706]" },
  { name: "Priya", colors: "from-[#f6d15d] via-[#e2a923] to-[#b7791f]" },
  { name: "Dalmia", colors: "from-[#f8d23c] via-[#1559b7] to-[#0f3e84]" },
  { name: "JSW Cement", colors: "from-[#f472b6] via-[#e11d48] to-[#be123c]" }
] as const;

function CementBag({ name, colors, imageUrl }: { name: string; colors: string; imageUrl?: string }) {
  if (imageUrl) {
    return (
      <div className="mx-auto flex h-16 w-16 items-center justify-center">
        <img src={imageUrl} alt={`${name} cement bag`} className="h-16 w-16 object-contain" />
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-16 w-12 items-center justify-center rounded-sm bg-gray-100 shadow-sm">
      <div className={`relative h-14 w-10 rounded-[3px] bg-gradient-to-br ${colors} shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]`}>
        <div className="absolute inset-x-1 top-1 h-1 rounded-full bg-white/55" />
        <div className="absolute inset-x-1 bottom-1 h-1 rounded-full bg-black/10" />
        <div className="absolute left-1/2 top-1/2 w-8 -translate-x-1/2 -translate-y-1/2 rounded bg-white/75 px-0.5 py-1 text-center text-[7px] font-black leading-none text-etukas-black shadow-sm">
          {name.split(" ")[0]}
        </div>
      </div>
    </div>
  );
}

function CementBrandGrid() {
  return (
    <section className="mx-auto max-w-md bg-white px-3 pb-8 md:max-w-3xl">
      <div className="mb-3 border-b-2 border-gray-200 pb-2">
        <span className="inline-block border-b-2 border-etukas-red pr-10 text-base font-extrabold text-[#ff623d]">(! One bag =50kgs )</span>
      </div>
      <div className="grid grid-cols-3 md:grid-cols-5">
        {cementBrands.map((brand) => {
          const slugCandidate = `${brand.name.toLowerCase().replace(/\s+/g, "-")}-cement`;
          const matched =
            findMasterCementBrandBySlug(brand.name.toLowerCase().replace(/\s+/g, "-")) ??
            findMasterCementBrandBySlug(slugCandidate) ??
            CEMENT_MASTER_BRANDS.find((b) =>
              b.name.toLowerCase().includes(brand.name.toLowerCase())
            );
          const targetHref = matched
            ? `/products/cement/${encodeURIComponent(matched.slug)}`
            : `/products/cement`;
          return (
            <Link
              key={brand.name}
              to={targetHref}
              className="flex min-h-28 flex-col items-center justify-end border-b-2 border-gray-200 px-1 pb-2 text-center hover:bg-etukas-pink"
            >
              <CementBag name={brand.name} colors={brand.colors} imageUrl={"imageUrl" in brand ? brand.imageUrl : undefined} />
              <span className="mt-1 min-h-9 text-[15px] font-extrabold leading-tight text-black">{brand.name}</span>
            </Link>
          );
        })}
      </div>
      <div className="mt-4 flex justify-center">
        <Link
          to="/products/cement"
          className="inline-flex items-center gap-1.5 rounded-xl bg-etukas-red px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-red-700"
        >
          <span>Open Full Cement Ordering Hub &amp; Bag Calculator</span>
          <ArrowRight size={14} />
        </Link>
      </div>
    </section>
  );
}

function TmtSteelSpotlightBanner() {
  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-red-200 bg-gradient-to-r from-[#9e141a] via-[#C52228] to-[#1e293b] p-4 text-white shadow-sm sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
            <Sparkles size={11} /> Dedicated TMT Steel Ordering Hub
          </span>
          <h2 className="mt-1.5 text-lg font-black sm:text-xl">
            Order Multi-Size TMT Steel Bars (6mm – 32mm) by Brand
          </h2>
          <p className="mt-0.5 text-xs text-red-50/90">
            Compare live yard rates across Tata Tiscon, JSW, Jindal, SAIL, Vizag, Radha &amp; Telangana/AP mills with vehicle fit &amp; house steel estimator.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            to="/categories/tmt-steel"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-black text-etukas-red shadow hover:bg-red-50"
          >
            <span>Open TMT Brands Hub</span>
            <ArrowRight size={14} />
          </Link>
          <Link
            to="/guides/tmt-bars"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            Buyer Guide
          </Link>
        </div>
      </div>

      <div className="no-scrollbar mt-3.5 flex gap-2 overflow-x-auto pb-0.5">
        {TMT_MASTER_BRANDS.slice(0, 10).map((b) => (
          <Link
            key={b.slug}
            to={`/categories/tmt-steel/${encodeURIComponent(b.slug)}`}
            className="shrink-0 rounded-xl border border-white/20 bg-black/25 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white hover:text-etukas-red"
          >
            {b.name} • ₹{b.base_rate_per_ton_inr.toLocaleString("en-IN")}/T
          </Link>
        ))}
      </div>
    </section>
  );
}

function BricksSpotlightBanner() {
  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-red-200 bg-gradient-to-r from-[#9e141a] via-[#C52228] to-[#7c2d12] p-4 text-white shadow-sm sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
            <Sparkles size={11} /> Dedicated Bricks &amp; Blocks Ordering Hub
          </span>
          <h2 className="mt-1.5 text-lg font-black sm:text-xl">
            Order Clay, Fly Ash, AAC, Cement &amp; Concrete Blocks with Wall Calculator
          </h2>
          <p className="mt-0.5 text-xs text-red-50/90">
            Browse verified partner kilns and manufacturers with dynamic radius coverage, vehicle-fit &amp; mortar add-ons.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            to="/products/bricks-blocks"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-black text-etukas-red shadow hover:bg-red-50"
          >
            <span>Open Bricks &amp; Blocks Hub</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      <div className="no-scrollbar mt-3.5 flex gap-2 overflow-x-auto pb-0.5">
        {BRICKS_SUBCATEGORIES.map((sub) => (
          <Link
            key={sub.slug}
            to={`/products/bricks-blocks?type=${encodeURIComponent(sub.slug)}`}
            className="shrink-0 rounded-xl border border-white/20 bg-black/25 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white hover:text-etukas-red"
          >
            {sub.shortName} • {sub.isCode}
          </Link>
        ))}
      </div>
    </section>
  );
}
const SORT_OPTIONS: Array<{ value: NonNullable<ProductListParams["sort"]>; label: string }> = [
  { value: "recommended", label: "Recommended" },
  { value: "price_asc", label: "Lowest Price" },
  { value: "nearest", label: "Nearest" },
  { value: "top_rated", label: "Top Rated" },
  { value: "newest", label: "Newest" }
];

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("category");
  const brand = searchParams.get("brand");
  const storeId = searchParams.get("storeId");
  const storeNameParam = searchParams.get("storeName");
  const q = searchParams.get("q");
  const rawSort = searchParams.get("sort");
  const activeSort: NonNullable<ProductListParams["sort"]> =
    rawSort === "price_asc" || rawSort === "price_desc" || rawSort === "nearest" || rawSort === "top_rated" || rawSort === "newest" || rawSort === "recommended"
      ? rawSort
      : "recommended";
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { isWishlisted, toggle: toggleWishlist } = useWishlist();
  const isMachineryView = Boolean(category && MACHINERY_CATEGORY_SLUGS.has(category));
  const apiCategory = category === "machinery" ? "construction-machinery" : category ?? undefined;
  const matchedMachinery = category
    ? MACHINERY_SERVICES.find((item) => item.slug === category)
    : undefined;
  const products = useProducts({
    category: apiCategory,
    brand: brand ?? undefined,
    storeId: storeId ?? undefined,
    q: q ?? undefined,
    city: activeAddress?.city || activeAddress?.district,
    pageSize: 24,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude,
    sort: activeSort
  });

  const handleSortChange = (nextSort: NonNullable<ProductListParams["sort"]>) => {
    const next = new URLSearchParams(searchParams);
    if (nextSort === "recommended") {
      next.delete("sort");
    } else {
      next.set("sort", nextSort);
    }
    setSearchParams(next, { replace: true });
  };

  const trackProductClick = (
    storeProductId: string,
    storeIdValue: string,
    position: number,
    isPromoted?: boolean,
    campaignId?: string | null
  ) => {
    void marketplaceApi.logRankingEvents([
      {
        eventType: "CLICK",
        surface: q ? "search" : "products",
        storeProductId,
        storeId: storeIdValue,
        campaignId: campaignId ?? null,
        categorySlug: apiCategory ?? null,
        position,
        isPromoted: Boolean(isPromoted)
      }
    ]);
  };

  useEffect(() => {
    const handleAddressChange = () => {
      setActiveAddress(getSelectedAddress());
      setIsRefreshing(true);
      setTimeout(() => setIsRefreshing(false), 1000);
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, handleAddressChange);
    return () => window.removeEventListener(ADDRESS_CHANGE_EVENT, handleAddressChange);
  }, []);

  const scopeLabel =
    activeAddress.pricingScope === "district"
      ? `${activeAddress.district || "District"} Wholesale Pricing`
      : `Sellers Delivering to ${activeAddress.city || "Your Location"}`;

  if (category === "sand-aggregates" && !q && !storeId) {
    return <Navigate to="/products/sand-aggregates" replace />;
  }
  if (category === "stones-aggregates" && !q && !storeId) {
    return <Navigate to="/products/stones-aggregates" replace />;
  }
  if (category === "tiles-flooring" && !q && !storeId) {
    return <Navigate to="/products/tiles-flooring" replace />;
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
      {isMachineryView ? (
        <MachineryPageBanners className="mb-5" />
      ) : category === "paints" ? (
        <PaintsPageBanners className="mb-6" />
      ) : category === "plumbing" ? (
        <PlumbingPageBanners className="mb-6" />
      ) : category === "electrical-materials" ? (
        <ElectricalsPageBanners className="mb-6" />
      ) : category === "cement-poles" ? (
        <CementArticlesPageBanners className="mb-6" />
      ) : category && (AD_BANNER_PAGE_KEYS as readonly string[]).includes(category) ? (
        <CategoryPageBanners pageKey={category as AdBannerPageKey} className="mb-6" />
      ) : null}
      {category === "cement" ? <CementBrandGrid /> : null}
      {category === "steel-iron-bars" ? <TmtSteelSpotlightBanner /> : null}
      {category === "bricks-blocks" ? <BricksSpotlightBanner /> : null}

      {/* Location Refresh Banner */}
      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center rounded-2xl bg-gradient-to-r from-etukas-pink/80 via-white to-etukas-pink/40 border border-etukas-red/20 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-etukas-red text-white shadow-sm">
            <Truck size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-etukas-red">
                Nearby Prices Active
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-gray-700 border border-gray-200">
                {scopeLabel}
              </span>
            </div>
            <p className="text-xs font-bold text-gray-900 mt-0.5">
              Delivering to: <span className="text-etukas-black font-extrabold">{activeAddress.line1 || activeAddress.city}</span>
              {activeAddress.district && activeAddress.district !== activeAddress.city && (
                <span className="text-gray-500 font-medium"> ({activeAddress.district} Dist.)</span>
              )}
            </p>
          </div>
        </div>

        <Link
          to="/location"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-etukas-red px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 transition shadow self-start sm:self-auto shrink-0"
        >
          <MapPin size={14} />
          <span>Change Location</span>
        </Link>
      </div>

      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-gray-900 sm:text-2xl">
            {storeId
              ? `${products.data?.[0]?.store.name || storeNameParam || "Partner Store"} Offers`
              : matchedMachinery
              ? `${matchedMachinery.name} Services`
              : isMachineryView
              ? "Machine Vehicles & Equipment"
              : category
              ? `${category.replace(/-/g, " ")} products`
              : "Products"}
          </h1>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            {storeId
              ? `Showing promoted store catalog delivering to ${activeAddress.city || "your location"}.`
              : isMachineryView
              ? `Verified heavy equipment & vehicle operators serving ${activeAddress.city || "your location"}.`
              : `Live prices from verified stores delivering to ${activeAddress.city || "your location"}.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {storeId ? (
            <Link
              to="/products"
              className="inline-flex h-10 items-center rounded-md border border-etukas-red/30 bg-red-50 px-3.5 text-xs font-bold text-etukas-red hover:bg-red-100"
            >
              View All Stores
            </Link>
          ) : null}
          <Button variant="secondary"><SlidersHorizontal size={18} /> Filters</Button>
        </div>
      </div>

      {/* Ranking Sort Pills */}
      <div className="no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto pb-1">
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-gray-500">
          Sort:
        </span>
        {SORT_OPTIONS.map((opt) => {
          const isActive = activeSort === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleSortChange(opt.value)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                isActive
                  ? "bg-etukas-black text-white shadow-xs"
                  : "border border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {isMachineryView ? (
        <div className="no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto pb-1">
          <Link
            to="/products?category=machinery"
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              category === "machinery" || category === "construction-machinery"
                ? "bg-etukas-black text-white shadow-xs"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            All Machinery
          </Link>
          {MACHINERY_SERVICES.map((item) => {
            const isActive = category === item.slug;
            return (
              <Link
                key={item.slug}
                to={`/products?category=${item.slug}`}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-etukas-red text-white shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>
      ) : null}
      {products.isLoading ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-64 sm:h-72" />)}
        </div>
      ) : products.data?.length ? (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          {products.data.map((item, idx) => {
            const wishlisted = isWishlisted(item.id);
            const isPromoted = Boolean(item.ranking?.isPromoted);
            const ratingAvg = item.ranking?.verifiedRating ?? 0;
            const reviewCount = item.ranking?.reviewsCount ?? 0;
            const landedMinor = item.ranking?.estimatedLandedPriceMinor;
            const campaignId = item.ranking?.campaignId;
            return (
              <article
                key={item.id}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-white shadow-xs transition-shadow hover:shadow-md ${
                  isPromoted ? "border-amber-200 ring-1 ring-amber-100" : "border-gray-100"
                }`}
              >
                {isPromoted && (
                  <span className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-amber-100/95 px-2 py-0.5 text-[10px] font-bold text-amber-900 shadow-xs">
                    <Sparkles size={10} /> {item.ranking?.promotionBadge || "Featured"}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggleWishlist(item)}
                  aria-label={wishlisted ? `Remove ${item.product.name} from wishlist` : `Save ${item.product.name} to wishlist`}
                  className="absolute right-2 top-2 z-10 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-white/95 text-gray-600 shadow-sm transition hover:scale-105 hover:text-etukas-red"
                >
                  <Heart size={15} className={wishlisted ? "fill-etukas-red text-etukas-red" : ""} />
                </button>
                <Link
                  to={`/product/${item.id}`}
                  onClick={() => trackProductClick(item.id, item.store.id, idx + 1, isPromoted, campaignId)}
                  className="block"
                >
                  <img
                    className="aspect-[4/3] w-full bg-gray-50 object-cover"
                    src={getProductImageUrl(item.product.images[0], item.product.id, FALLBACK_PRODUCT_IMAGE)}
                    alt={item.product.images[0]?.altText || item.product.name}
                    onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                  />
                </Link>
                <div className="p-2.5 sm:p-4">
                  <Link
                    to={`/product/${item.id}`}
                    onClick={() => trackProductClick(item.id, item.store.id, idx + 1, isPromoted, campaignId)}
                    className="block line-clamp-2 text-xs font-bold text-gray-900 group-hover:text-etukas-red sm:text-sm"
                  >
                    {item.product.name}
                  </Link>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <p className="truncate text-[11px] text-gray-500 sm:text-xs">{item.store.name}</p>
                    {reviewCount > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-amber-700">
                        <Star size={10} className="fill-amber-400 text-amber-400" />
                        {ratingAvg.toFixed(1)} ({reviewCount})
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] sm:text-[11px]">
                    {item.distanceKm != null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                        <MapPin size={10} /> {formatDistanceLabel(item.distanceKm, item.deliveryEta)}
                      </span>
                    )}
                    <span className="rounded-full bg-orange-50 px-2 py-0.5 font-semibold text-orange-800">
                      Up to {item.deliveryRadiusKm ?? item.store.serviceRadiusKm ?? 25} km
                    </span>
                  </div>
                  {item.product.description && item.product.description !== item.product.name && (
                    <p className="mt-1 hidden sm:line-clamp-2 text-xs text-gray-500 leading-relaxed">{item.product.description}</p>
                  )}
                  <p className="mt-1.5 text-[11px] text-gray-600 sm:text-xs">
                    Min: {item.minOrderQuantity} {item.product.unit} • Stock: {item.stockQuantity}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div>
                      <strong className="tabular-nums text-sm sm:text-base">{formatMoney(item.priceMinor)}</strong>
                      {landedMinor != null && landedMinor > item.priceMinor && (
                        <span className="block text-[10px] text-gray-500">
                          Est. {formatMoney(landedMinor)} w/ delivery
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/product/${item.id}`}
                      onClick={() => trackProductClick(item.id, item.store.id, idx + 1, isPromoted, campaignId)}
                      className="inline-flex items-center justify-center rounded-md bg-etukas-red px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-red-700 sm:px-3.5 sm:py-1.5 sm:text-xs"
                    >
                      View
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-200 bg-gray-50/70 p-8 text-center">
          <p className="text-base font-bold text-gray-900">
            No sellers currently deliver{category ? ` ${category.replace(/-/g, " ")}` : " products"} to {activeAddress.city || "your selected location"}.
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Products are displayed based on each partner&apos;s configured delivery radius from their store.
          </p>
          <Link
            to="/location"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
          >
            <MapPin size={14} /> Change Delivery Location
          </Link>
        </div>
      )}

      {/* 1-sec Material Icons Refresh Transition */}
      <LocationRefreshingOverlay
        isOpen={isRefreshing}
        locationName={activeAddress.city || "Your Location"}
        scopeText={scopeLabel}
        durationMs={1000}
        onFinish={() => setIsRefreshing(false)}
      />
    </main>
  );
}
