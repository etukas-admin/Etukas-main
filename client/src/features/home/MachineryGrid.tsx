import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Tractor } from "lucide-react";
import { ADDRESS_CHANGE_EVENT, DEFAULT_CONSTRUCTION_SITE, getSelectedAddress } from "../location/locationStore";
import { createSafeImageHandler, FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";

/**
 * Machinery / Vehicle Service categories on the homepage.
 * Tapping any machine card or View All navigates to the dedicated Products/Machinery view.
 */

export const MACHINERY_SERVICES = [
  {
    name: "JCB",
    slug: "jcb",
    image: "/images/machinery/jcb.webp?v=1",
    tagline: "Excavation & Loading",
  },
  {
    name: "Borewell",
    slug: "borewell",
    image: "/images/machinery/borewell.webp?v=1",
    tagline: "Drilling & Rig Works",
  },
  {
    name: "RMC",
    slug: "rmc",
    image: "/images/machinery/rmc.webp?v=1",
    tagline: "Ready-Mix Concrete",
  },
  {
    name: "Concrete Mixer",
    slug: "concrete-mixer",
    image: "/images/machinery/concrete-mixer.webp?v=1",
    tagline: "Batching & Site Mixing",
  },
  {
    name: "Blade Tractor",
    slug: "blade-tractor",
    image: "/images/machinery/blade-tractor.webp?v=1",
    tagline: "Grading & Land Leveling",
  },
  {
    name: "Road Roller",
    slug: "road-roller",
    image: "/images/machinery/road-roller.webp?v=1",
    tagline: "Road Work & Compaction",
  },
  {
    name: "Big Roller",
    slug: "big-roller",
    image: "/images/machinery/big-roller.webp?v=1",
    tagline: "Soil & Heavy Compaction",
  },
  {
    name: "Small Cranes",
    slug: "small-cranes",
    image: "/images/machinery/small-cranes.webp?v=1",
    tagline: "Hydra & Material Lifting",
  },
] as const;

export const MACHINERY_CATEGORY_SLUGS = new Set<string>([
  "machinery",
  "construction-machinery",
  ...MACHINERY_SERVICES.map((item) => item.slug)
]);

export function MachineryGrid() {
  const [userAddress, setUserAddress] = useState(() => getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);

  useEffect(() => {
    const onAddressChange = () => {
      setUserAddress(getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
    return () => window.removeEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
  }, []);

  return (
    <section className="mx-auto max-w-7xl px-3 py-3 sm:px-4 sm:py-5 lg:px-6">
      <div className="relative overflow-hidden rounded-2xl border border-slate-300/90 bg-gradient-to-br from-[#9EB2CC] via-[#B9C7DA] to-[#DFCEBA] p-3 shadow-sm sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#475569]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-[#F59E0B]/25 blur-3xl"
        />
        {/* Header bar */}
        <div className="relative flex items-center justify-between gap-2 px-1 py-1 sm:px-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/85 text-slate-800 shadow-xs ring-1 ring-slate-300/60 backdrop-blur-sm">
              <Tractor size={16} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-bold tracking-tight text-gray-900 sm:text-lg">
                  Machine Vehicles Service
                </h2>
                {userAddress.city && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-slate-900 ring-1 ring-slate-300/70 backdrop-blur-sm">
                    <MapPin size={10} className="text-etukas-red" /> near {userAddress.city}
                  </span>
                )}
              </div>
              <p className="line-clamp-1 text-[11px] text-slate-800/85 sm:text-xs">
                Hire heavy equipment &amp; construction vehicles for your site
              </p>
            </div>
          </div>
          <Link
            to="/products?category=machinery"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-etukas-red shadow-xs ring-1 ring-slate-200/80 transition hover:bg-white active:scale-95"
          >
            View All <ArrowRight size={13} />
          </Link>
        </div>

        {/* Scrollable grid strip on mobile, 4-column layout on medium+ screens */}
        <div className="relative flex gap-3 overflow-x-auto pb-2 pt-2 sm:gap-4 no-scrollbar md:grid md:grid-cols-4 md:overflow-visible">
          {MACHINERY_SERVICES.map((item) => (
            <Link
              key={item.slug}
              to={`/products?category=${item.slug}`}
              className="group flex min-w-[150px] max-w-[185px] flex-1 flex-col items-center justify-between rounded-2xl border border-white/90 bg-white/95 p-3 text-center shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-md active:scale-95 sm:min-w-0 sm:max-w-none sm:p-3.5"
            >
              {/* Image container: increased size, clean aspect ratio */}
              <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 transition-transform duration-200 group-hover:scale-105">
                <img
                  src={item.image}
                  alt={item.name}
                  className="h-full w-full object-contain drop-shadow-xs transition-transform duration-200 group-hover:scale-105"
                  loading="lazy"
                  onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
                />
              </div>

              {/* Title & Tagline */}
              <div className="mt-2 w-full">
                <span className="line-clamp-1 w-full text-xs font-extrabold text-gray-900 transition-colors group-hover:text-etukas-red sm:text-sm">
                  {item.name}
                </span>
                <span className="mt-0.5 block line-clamp-1 text-[10px] font-medium text-gray-500 sm:text-[11px]">
                  {item.tagline}
                </span>
              </div>

              {/* Increased size Book Service button in Etukas Red */}
              <span className="mt-2.5 inline-flex items-center justify-center rounded-full bg-etukas-red px-3 py-1 text-[10px] font-bold text-white shadow-xs transition-all duration-150 group-hover:brightness-110 sm:text-[11px]">
                Book Service
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
