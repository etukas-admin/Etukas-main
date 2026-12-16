import { useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, Search, ShieldCheck, Truck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { useProducts, usePublicBanners } from "../../hooks/useMarketplace";
import { FlashDealsCarousel } from "./FlashDealsCarousel";
import { BuildingSuppliesGrid } from "./BuildingSuppliesGrid";
import { TechniciansGrid } from "./TechniciansGrid";
import { MachineryGrid } from "./MachineryGrid";
import { SpotlightPromotionsSection } from "./SpotlightPromotionsSection";
import { getProductImageUrl } from "../../services/api";
import { HomePageBanners, useHomePageBanners } from "../banners";
import { ADDRESS_CHANGE_EVENT, getSelectedAddress } from "../location/locationStore";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";

const DESKTOP_MARKETPLACE_LINKS = [
  { label: "All Building Supplies", to: "/products" },
  { label: "Bricks & Blocks", to: "/products/bricks-blocks" },
  { label: "Cement", to: "/products/cement" },
  { label: "TMT Steel", to: "/categories/tmt-steel" },
  { label: "Sand & Aggregates", to: "/products/sand-aggregates" },
  { label: "Technicians & Workers", to: "/technicians" },
  { label: "Machine & Vehicle Rentals", to: "/products?category=machinery" }
] as const;

const HOME_TRUST_PILLARS = [
  {
    icon: BadgeCheck,
    title: "Direct Yard & Bulk Pricing",
    description: "Compare live local dealer quotes and save on bulk project orders."
  },
  {
    icon: ShieldCheck,
    title: "Verified Dealers & Technicians",
    description: "Every partner store and site expert is checked before going live."
  },
  {
    icon: Truck,
    title: "Radius-Matched Site Delivery",
    description: "Real delivery ETA and live tracking tailored to your site location."
  }
] as const;

export function HomePage() {
  const navigate = useNavigate();
  const [activePromo, setActivePromo] = useState(0);
  const [heroSearch, setHeroSearch] = useState("");
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const locationCity = activeAddress?.city || activeAddress?.district || "your area";
  const products = useProducts({
    pageSize: 50,
    city: activeAddress?.city || activeAddress?.district,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  useEffect(() => {
    const handleAddressChange = () => setActiveAddress(getSelectedAddress());
    window.addEventListener(ADDRESS_CHANGE_EVENT, handleAddressChange);
    return () => window.removeEventListener(ADDRESS_CHANGE_EVENT, handleAddressChange);
  }, []);
  const banners = usePublicBanners();
  const { sectionOne: sectionOneAds } = useHomePageBanners();
  const promoSlides = banners.data ?? [];
  const hasLivePromoBanners = promoSlides.length > 0;
  const slideCount = promoSlides.length;
  const activeIndex = slideCount > 0 ? activePromo % slideCount : 0;
  const currentPromo = slideCount > 0 ? promoSlides[activeIndex] : null;
  const currentLink = currentPromo?.linkUrl;
  const promoLink =
    currentLink?.startsWith("/") && !currentLink.startsWith("//") ? currentLink : "/products";

  useEffect(() => {
    if (sectionOneAds.length > 0 || slideCount <= 1) {
      return;
    }
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActivePromo((current) => (current + 1) % slideCount);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [sectionOneAds.length, slideCount]);

  return (
    <main>
      {banners.isError ? <p className="sr-only" role="status">Homepage promotions could not be refreshed.</p> : null}

      {sectionOneAds.length > 0 ? (
        <HomePageBanners
          section={1}
          wrapperClassName="mx-auto max-w-7xl px-3 pt-3 pb-2 sm:px-4 md:hidden"
          wrapperAriaLabel="Home top promotional banners"
          className="w-full"
        />
      ) : hasLivePromoBanners && currentPromo ? (
        <section className="mx-auto max-w-7xl space-y-3 px-4 py-3 md:hidden">
          <div className="relative isolate flex h-36 overflow-hidden rounded-xl bg-gradient-to-r from-[#a90018] via-[#d51d32] to-[#f27a36] p-4 text-white shadow-sm">
            <div className="relative z-10 flex w-[62%] flex-col justify-center">
              <span className="text-[9px] font-bold tracking-[0.16em] text-white/80">
                {currentPromo.eyebrow}
              </span>
              <h1 className="mt-1 whitespace-pre-line text-xl font-extrabold leading-tight">
                {currentPromo.title}
              </h1>
              <p className="mt-1 text-[10px] leading-snug text-white/90">
                {currentPromo.description}
              </p>
              <Link
                to={promoLink}
                className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1 text-[10px] font-bold text-etukas-red"
              >
                Explore products <ArrowRight size={12} />
              </Link>
            </div>
            <img
              src={
                currentPromo.mobileImageUrl ||
                currentPromo.imageUrl ||
                getProductImageUrl(
                  products.data?.[activeIndex % (products.data.length || 1)]?.product.images[0],
                  products.data?.[activeIndex % (products.data.length || 1)]?.product.id,
                  FALLBACK_PRODUCT_IMAGE
                )
              }
              alt={currentPromo.title}
              className="absolute inset-y-0 right-0 -z-0 h-full w-[48%] object-cover opacity-55 [mask-image:linear-gradient(to_right,transparent,black_45%)]"
              onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
            />
            {promoSlides.length > 1 ? (
              <div className="absolute bottom-2 right-3 z-10 flex gap-1.5" aria-label="Choose promotion">
                {promoSlides.map((slide, index) => (
                  <button
                    key={slide.id ?? slide.eyebrow + index}
                    type="button"
                    aria-label={`Show promotion ${index + 1}`}
                    aria-current={activeIndex === index}
                    onClick={() => setActivePromo(index)}
                    className={`h-1.5 rounded-full transition-all ${
                      activeIndex === index ? "w-5 bg-white" : "w-1.5 bg-white/60"
                    }`}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="hidden bg-etukas-black px-4 py-2 text-xs font-semibold text-white md:block">
        <div className="mx-auto flex max-w-7xl items-center gap-3 overflow-hidden">
          <span className="h-2 w-2 rounded-full bg-etukas-red" />
          Verified sellers, live yard stock checks, COD-ready checkout, and radius-based delivery discovery for {locationCity}
        </div>
      </section>

      {sectionOneAds.length > 0 || hasLivePromoBanners ? (
        <section className="mx-auto hidden max-w-7xl gap-6 px-4 py-6 md:grid lg:grid-cols-[220px_1fr] lg:items-start lg:px-6">
          <aside className="hidden rounded-md border border-gray-100 p-3 lg:block">
            <h2 className="px-2 text-sm font-bold">Marketplace</h2>
            {DESKTOP_MARKETPLACE_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="mt-1 block rounded-md px-2 py-2 text-sm text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
              >
                {item.label}
              </Link>
            ))}
          </aside>

          {sectionOneAds.length > 0 ? (
            <HomePageBanners section={1} className="w-full max-w-4xl" />
          ) : currentPromo ? (
            <div className="overflow-hidden rounded-md bg-etukas-red text-white">
              <div className="grid min-h-[300px] gap-6 p-6 md:grid-cols-[1fr_0.9fr] md:p-10">
                <div className="flex flex-col justify-center">
                  <p className="text-xs font-bold uppercase tracking-normal">
                    {currentPromo.eyebrow}
                  </p>
                  <h1 className="mt-3 max-w-xl whitespace-pre-line text-4xl font-extrabold leading-tight md:text-6xl">
                    {currentPromo.title}
                  </h1>
                  <p className="mt-4 max-w-lg text-base text-red-50 md:text-lg">
                    {currentPromo.description}
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = heroSearch.trim();
                      navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
                    }}
                    className="mt-6 flex max-w-xl flex-col gap-2 rounded-md bg-white p-2 sm:flex-row"
                  >
                    <label className="relative flex-1">
                      <span className="sr-only">Search marketplace</span>
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                      <input
                        type="search"
                        value={heroSearch}
                        onChange={(e) => setHeroSearch(e.target.value)}
                        className="h-11 w-full rounded-md border-0 pl-10 pr-3 text-sm text-etukas-black outline-none"
                        placeholder="Search cement, bricks, tiles..."
                      />
                    </label>
                    <Button type="submit" className="min-w-28">Search</Button>
                  </form>
                </div>
                <div className="relative min-h-52 overflow-hidden rounded-md">
                  <img
                    className="h-full w-full object-cover"
                    src={
                      currentPromo.imageUrl ||
                      getProductImageUrl(
                        products.data?.[0]?.product.images[0],
                        products.data?.[0]?.product.id,
                        FALLBACK_PRODUCT_IMAGE
                      )
                    }
                    alt={currentPromo.title}
                    onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                  />
                </div>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 1. Horizontal Side-Scroll Product Grid (Carousel) */}
      <FlashDealsCarousel
        products={products.data}
        isLoading={products.isLoading}
        locationCity={locationCity}
        onProductSelect={(product) => navigate(`/product/${product.id}`)}
      />

      {/* 2. Technicians & Professionals Grid (Flipkart-style) */}
      <TechniciansGrid />

      {/* Machine Vehicles Service Grid */}
      <MachineryGrid />

      {/* IN THE SPOTLIGHT — Radius-filtered Partner Store Offers */}
      <SpotlightPromotionsSection
        city={activeAddress?.city || activeAddress?.district}
        latitude={activeAddress?.latitude}
        longitude={activeAddress?.longitude}
      />

      {/* Featured Brands sponsored banner (hidden completely when Section 2 has no live banners or images fail) */}
      <HomePageBanners
        section={2}
        className="w-full max-w-4xl"
        wrapperClassName="mx-auto max-w-7xl px-4 py-4 lg:px-6"
        wrapperAriaLabelledBy="featured-brands-heading"
        wrapperHeader={
          <h2 id="featured-brands-heading" className="mb-3 text-[15px] font-bold tracking-tight text-gray-900 sm:text-lg">
            Featured Brands
          </h2>
        }
      />

      {/* 3. Vertical Blocks Grid (Multi-Column Grid) */}
      <BuildingSuppliesGrid
        products={products.data}
        isLoading={products.isLoading}
        locationCity={locationCity}
        onProductSelect={(product) => navigate(`/product/${product.id}`)}
      />

      <HomePageBanners
        section={3}
        className="w-full max-w-4xl"
        wrapperClassName="mx-auto max-w-7xl px-4 py-4 lg:px-6"
        wrapperAriaLabel="Mid-page spotlight banners"
      />

      <section className="border-y border-gray-100 bg-gray-50 px-3 py-8 sm:px-4 lg:px-6">
        <div className="mx-auto grid max-w-7xl gap-3 sm:gap-4 md:grid-cols-3">
          {HOME_TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="flex items-start gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-2xs"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-etukas-red">
                  <Icon size={18} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">{pillar.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-gray-600">
                    {pillar.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
