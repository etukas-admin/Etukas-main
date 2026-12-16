import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Star, BadgeCheck, ShieldCheck, Wrench } from "lucide-react";
import { getSelectedAddress, DEFAULT_CONSTRUCTION_SITE, ADDRESS_CHANGE_EVENT } from "../location/locationStore";
import { createSafeImageHandler, FALLBACK_TECHNICIAN_IMAGE } from "../../utils/imageFallback";
import { useTechnicians } from "../../hooks/useTechnicians";
import { Skeleton } from "../../components/ui/Skeleton";
import { formatDistanceLabel } from "./homeUtils";

/**
 * Professional / technician categories and live nearest verified technician cards
 * with clean filtering, accurate distance display, and direct booking deep-links.
 */

const professionals = [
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
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const userLat = userAddress.latitude ?? DEFAULT_CONSTRUCTION_SITE.latitude;
  const userLng = userAddress.longitude ?? DEFAULT_CONSTRUCTION_SITE.longitude;

  useEffect(() => {
    const onAddressChange = () => {
      setUserAddress(getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
    return () => window.removeEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
  }, []);

  const { data: nearbyTechnicians = [], isLoading } = useTechnicians({
    lat: userLat,
    lng: userLng,
    category: selectedCategory === "all" ? undefined : selectedCategory,
    sort: "nearest"
  });

  const activePro = professionals.find((p) => p.slug === selectedCategory);
  const viewAllLabel =
    selectedCategory !== "all"
      ? activePro?.slug === "others"
        ? "View All Experts"
        : `View All ${activePro?.name}s`
      : "View All";

  return (
    <section className="mx-auto max-w-7xl px-3 py-3 sm:px-4 sm:py-5 lg:px-6">
      <div className="relative overflow-hidden rounded-2xl border border-rose-200/70 bg-gradient-to-br from-[#FFE1E1] via-[#FFD8CC] to-[#FFF1DB] p-3 shadow-sm sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-[#FF8A80]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-[#FDBA74]/30 blur-3xl"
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
              <p className="line-clamp-1 text-[11px] text-rose-950/70 sm:text-xs">
                Tap a trade to filter verified local experts sorted by distance
              </p>
            </div>
          </div>
          <Link
            to={selectedCategory !== "all" ? `/technicians?category=${selectedCategory}` : "/technicians"}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-etukas-red shadow-xs ring-1 ring-rose-200/70 transition hover:bg-white active:scale-95"
          >
            {viewAllLabel} <ArrowRight size={13} />
          </Link>
        </div>

        {/* Scrollable category filter grid strip */}
        <div className="no-scrollbar relative mt-2 flex gap-2 overflow-x-auto pb-1.5 pt-1 sm:gap-2.5 md:grid md:grid-cols-4 lg:grid-cols-8 md:overflow-visible">
          {professionals.map((pro) => {
            const isSelected = selectedCategory === pro.slug;
            return (
              <button
                type="button"
                key={pro.slug}
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(isSelected ? "all" : pro.slug)}
                className={`group relative flex w-[108px] min-w-[104px] shrink-0 flex-col items-center justify-between rounded-2xl bg-white p-2.5 text-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 sm:w-auto sm:min-w-0 sm:p-3 ${
                  isSelected
                    ? "ring-2 ring-etukas-red shadow-md"
                    : "border border-white/80"
                }`}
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
                  <span
                    className={`line-clamp-1 block w-full text-[11px] font-bold transition-colors sm:text-xs ${
                      isSelected ? "text-etukas-red" : "text-gray-900 group-hover:text-etukas-red"
                    }`}
                  >
                    {pro.name}
                  </span>
                  <span className="mt-0.5 line-clamp-1 block text-[10px] text-gray-500">
                    {pro.tagline}
                  </span>
                </div>

                <span
                  className={`mt-1.5 inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-all duration-150 ${
                    isSelected
                      ? "bg-etukas-red text-white shadow-xs"
                      : "bg-rose-50 text-etukas-red group-hover:bg-etukas-red group-hover:text-white"
                  }`}
                >
                  {isSelected ? "Selected ✓" : "Explore"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Live Nearest Technicians Service Cards Section */}
        <div className="relative mt-3 border-t border-rose-300/45 pt-3">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={15} className="shrink-0 text-emerald-700" />
              <h3 className="text-xs font-bold tracking-tight text-gray-900 sm:text-[13px]">
                {selectedCategory !== "all"
                  ? `Nearest Verified ${activePro?.slug === "others" ? "Experts" : `${activePro?.name}s`}`
                  : "Verified Experts Nearby"}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {selectedCategory !== "all" && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-etukas-red ring-1 ring-rose-200/70 transition hover:bg-white"
                >
                  Show All
                </button>
              )}
              <span className="text-[11px] font-medium text-rose-950/65">
                Sorted by distance
              </span>
            </div>
          </div>

          {isLoading ? (
            <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 sm:overflow-visible">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="min-w-[230px] rounded-xl border border-gray-100 bg-white p-3 shadow-xs sm:min-w-0"
                >
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2">
                    <Skeleton className="h-4 w-16" />
                    <Skeleton className="h-7 w-20 rounded-lg" />
                  </div>
                </div>
              ))}
            </div>
          ) : nearbyTechnicians.length === 0 ? (
            <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-dashed border-rose-200/80 bg-white/85 p-4 text-center backdrop-blur-sm sm:flex-row sm:text-left">
              <div>
                <p className="text-xs font-bold text-gray-800">
                  No verified{" "}
                  {selectedCategory !== "all"
                    ? `${activePro?.name.toLowerCase()}s`
                    : "technicians"}{" "}
                  found near {userAddress.city || "your selected location"}.
                </p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  Try another trade category or browse all available service experts.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {selectedCategory !== "all" && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Show all categories
                  </button>
                )}
                <Link
                  to="/technicians"
                  className="rounded-lg bg-etukas-red px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Browse all &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 sm:overflow-visible">
              {nearbyTechnicians.slice(0, 4).map((tech) => (
                <div
                  key={tech.id}
                  className="group flex min-w-[228px] max-w-[260px] flex-col justify-between rounded-xl border border-white/90 bg-white/95 p-2.5 shadow-xs transition hover:shadow-md sm:min-w-0 sm:max-w-none sm:p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-100 p-1">
                      <img
                        src={tech.avatar || FALLBACK_TECHNICIAN_IMAGE}
                        alt={tech.name}
                        className="h-full w-full object-contain"
                        onError={createSafeImageHandler(FALLBACK_TECHNICIAN_IMAGE)}
                      />
                      <span className="absolute bottom-0 right-0 rounded-xs bg-emerald-600 px-1 text-[8px] font-extrabold text-white">
                        LIVE
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <BadgeCheck size={13} className="shrink-0 text-blue-600" />
                        <h4 className="line-clamp-1 text-xs font-bold uppercase text-gray-900">
                          {tech.name}
                        </h4>
                      </div>
                      <p className="line-clamp-1 text-[11px] text-gray-600">
                        {tech.categories.join(", ")}
                      </p>

                      <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                        <MapPin size={11} className="shrink-0 text-etukas-red" />
                        <span>{formatDistanceLabel(tech.distanceKm, tech.city)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-gray-100 pt-2">
                    <div>
                      <span className="tabular-nums text-xs font-extrabold text-gray-900 sm:text-sm">
                        ₹{tech.chargePerHour}
                        <span className="text-[10px] font-normal text-gray-500"> / hr</span>
                      </span>
                      <div className="flex items-center gap-0.5 text-[10px] text-gray-500">
                        <Star size={10} className="fill-amber-400 text-amber-400" />
                        <span className="font-semibold text-gray-700">
                          {(tech.rating ?? 0).toFixed(1)}
                        </span>
                        <span>({tech.reviewCount ?? 0})</span>
                      </div>
                    </div>

                    <Link
                      to={`/technicians?category=${encodeURIComponent(selectedCategory !== "all" ? selectedCategory : tech.primaryCategory)}&techId=${encodeURIComponent(tech.id)}`}
                      className="inline-flex items-center justify-center rounded-lg bg-etukas-red px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition hover:bg-red-700 active:scale-95"
                    >
                      Book Service
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
