import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Wrench } from "lucide-react";
import { getSelectedAddress, DEFAULT_CONSTRUCTION_SITE, ADDRESS_CHANGE_EVENT } from "../location/locationStore";
import { createSafeImageHandler, FALLBACK_TECHNICIAN_IMAGE } from "../../utils/imageFallback";

/**
 * Professional / technician trade categories on the homepage.
 * Tapping any trade or View All navigates directly to the dedicated 2-column TechniciansPage.
 */

export const TECHNICIAN_PROFESSIONS = [
  {
    name: "Plumber",
    slug: "plumber",
    image: "/images/technicians/plumber.webp?v=2",
    tagline: "Pipes & Taps"
  },
  {
    name: "Painter",
    slug: "painter",
    image: "/images/technicians/painter.webp?v=2",
    tagline: "Home Painting"
  },
  {
    name: "Electrician",
    slug: "electrician",
    image: "/images/technicians/electrician.webp?v=2",
    tagline: "Wiring & Power"
  },
  {
    name: "Mason Worker",
    slug: "mason-worker",
    image: "/images/technicians/mason-worker.webp?v=3",
    tagline: "Civil & Bricks"
  },
  {
    name: "Welder",
    slug: "welder",
    image: "/images/technicians/welder.webp?v=2",
    tagline: "Grills & Gates"
  },
  {
    name: "Carpenter",
    slug: "carpenter",
    image: "/images/technicians/carpenter.webp?v=2",
    tagline: "Wood & Furniture"
  },
  {
    name: "Civil Engineer",
    slug: "civil-engineer",
    image: "/images/technicians/civil-engineer.webp?v=1",
    tagline: "Site Plans & Design"
  },
  {
    name: "Others",
    slug: "others",
    image: "/images/technicians/others.webp?v=5",
    tagline: "Site & Heavy Work"
  }
] as const;

export function TechniciansGrid() {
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
      <div className="relative overflow-hidden rounded-2xl border border-rose-300/80 bg-gradient-to-br from-[#F98B88] via-[#FBAA96] to-[#FDD3A4] p-3 shadow-sm sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#E11D48]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-[#F59E0B]/30 blur-3xl"
        />
        {/* Header bar */}
        <div className="relative flex items-center justify-between gap-2 px-1 py-1 sm:px-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/85 text-etukas-red shadow-xs ring-1 ring-rose-200/70 backdrop-blur-sm">
              <Wrench size={16} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-bold tracking-tight text-gray-900 sm:text-lg">
                  Technicians &amp; Professionals
                </h2>
                {userAddress.city && (
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-rose-950 ring-1 ring-rose-200/70 backdrop-blur-sm">
                    <MapPin size={10} className="text-etukas-red" /> near {userAddress.city}
                  </span>
                )}
              </div>
              <p className="line-clamp-1 text-[11px] text-rose-950/85 sm:text-xs">
                Hire verified local experts near you
              </p>
            </div>
          </div>
          <Link
            to="/technicians"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-etukas-red shadow-xs ring-1 ring-rose-200/70 transition hover:bg-white active:scale-95"
          >
            View All <ArrowRight size={13} />
          </Link>
        </div>

        {/* Scrollable trade category strip */}
        <div className="no-scrollbar relative mt-2 flex gap-2 overflow-x-auto pb-1.5 pt-1 sm:gap-2.5 md:grid md:grid-cols-4 lg:grid-cols-8 md:overflow-visible">
          {TECHNICIAN_PROFESSIONS.map((pro) => (
            <Link
              key={pro.slug}
              to={`/technicians?category=${pro.slug}`}
              className="group relative flex w-[112px] min-w-[108px] shrink-0 flex-col items-center justify-between rounded-2xl border border-white/85 bg-white p-2.5 text-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 sm:w-auto sm:min-w-0 sm:p-3"
            >
              <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-gray-50/70 p-1.5 transition-transform duration-200 group-hover:scale-105">
                <img
                  src={pro.image}
                  alt={pro.name}
                  className="h-full w-full object-contain drop-shadow-xs transition-transform duration-200 group-hover:scale-105"
                  loading="lazy"
                  onError={createSafeImageHandler(FALLBACK_TECHNICIAN_IMAGE)}
                />
              </div>

              <div className="mt-1.5 w-full">
                <span className="line-clamp-1 block w-full text-[11px] font-bold text-gray-900 transition-colors group-hover:text-etukas-red sm:text-xs">
                  {pro.name}
                </span>
                <span className="mt-0.5 line-clamp-1 block text-[10px] text-gray-500">
                  {pro.tagline}
                </span>
              </div>

              <span className="mt-1.5 inline-flex items-center justify-center rounded-full bg-etukas-red px-2.5 py-0.5 text-[10px] font-semibold text-white shadow-xs transition group-hover:bg-red-700">
                Book Service
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
