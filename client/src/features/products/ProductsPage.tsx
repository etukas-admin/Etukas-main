import { useEffect, useState } from "react";
import { ArrowRight, Heart, MapPin, SlidersHorizontal, Sparkles, Truck } from "lucide-react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { useProducts } from "../../hooks/useMarketplace";
import { formatMoney } from "../../lib/utils";
import { getProductImageUrl } from "../../services/api";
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
  PaintsPageBanners,
  PlumbingPageBanners
} from "../banners";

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
export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const category = searchParams.get("category");
  const brand = searchParams.get("brand");
  const storeId = searchParams.get("storeId");
  const storeNameParam = searchParams.get("storeName");
  const q = searchParams.get("q");
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { isWishlisted, toggle: toggleWishlist } = useWishlist();
  const products = useProducts({
    category: category ?? undefined,
    brand: brand ?? undefined,
    storeId: storeId ?? undefined,
    q: q ?? undefined,
    city: activeAddress?.city || activeAddress?.district,
    pageSize: 24,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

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
      {category === "paints" ? (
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

      <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-extrabold">
            {storeId
              ? `${products.data?.[0]?.store.name || storeNameParam || "Partner Store"} Offers`
              : category
              ? `${category.replace(/-/g, " ")} products`
              : "Products"}
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {storeId
              ? `Showing promoted store catalog delivering to ${activeAddress.city || "your location"}.`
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
      {products.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => <Skeleton key={index} className="h-72" />)}
        </div>
      ) : products.data?.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {products.data.map((item) => {
            const wishlisted = isWishlisted(item.id);
            return (
              <article key={item.id} className="relative rounded-md border border-gray-100 flex flex-col justify-between hover:shadow-md transition-shadow group">
                <button
                  type="button"
                  onClick={() => toggleWishlist(item)}
                  aria-label={wishlisted ? `Remove ${item.product.name} from wishlist` : `Save ${item.product.name} to wishlist`}
                  className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-gray-600 shadow-sm transition hover:scale-105 hover:text-etukas-red"
                >
                  <Heart size={16} className={wishlisted ? "fill-etukas-red text-etukas-red" : ""} />
                </button>
                <Link to={`/product/${item.id}`} className="block">
                  <img
                    className="h-40 w-full rounded-t-md object-cover"
                    src={getProductImageUrl(item.product.images[0], item.product.id)}
                    alt={item.product.images[0]?.altText || item.product.name}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=700&q=80";
                    }}
                  />
                </Link>
                <div className="p-4">
                  <Link to={`/product/${item.id}`} className="font-bold text-gray-900 group-hover:text-etukas-red block">
                    {item.product.name}
                  </Link>
                  <p className="mt-1 text-sm text-gray-500">{item.store.name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                    {item.distanceKm != null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
                        <MapPin size={10} /> {item.distanceKm} km away
                      </span>
                    )}
                    <span className="rounded-full bg-orange-50 px-2 py-0.5 font-semibold text-orange-800">
                      Delivers up to {item.deliveryRadiusKm ?? item.store.serviceRadiusKm ?? 25} km
                    </span>
                  </div>
                  {item.product.description && item.product.description !== item.product.name && (
                    <p className="mt-1 text-xs text-gray-500 line-clamp-2 leading-relaxed">{item.product.description}</p>
                  )}
                  <p className="mt-2 text-sm text-gray-600">Minimum Order: {item.minOrderQuantity} {item.product.unit} • Stock: {item.stockQuantity}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <strong>{formatMoney(item.priceMinor)}</strong>
                    <Link
                      to={`/product/${item.id}`}
                      className="inline-flex items-center justify-center rounded-md bg-etukas-red px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-red-700"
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
