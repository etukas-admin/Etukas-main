import { useState, useMemo, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  SlidersHorizontal,
  ChevronDown,
  Star,
  Heart,
  BadgeCheck,
  MapPin,
  Clock,
  Phone,
  CheckCircle2,
  X,
  Filter
} from "lucide-react";
import { marketplaceApi, type Technician, type TechnicianBookingInput } from "../../services/api";
import { getSelectedAddress, DEFAULT_CONSTRUCTION_SITE, ADDRESS_CHANGE_EVENT } from "../location/locationStore";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { createSafeImageHandler, FALLBACK_TECHNICIAN_IMAGE } from "../../utils/imageFallback";
import { queryKeys } from "../../lib/queryKeys";
import { TechniciansPageBanners } from "../banners";
import { formatDistanceLabel } from "../home/homeUtils";
import { TECHNICIAN_PROFESSIONS } from "../home/TechniciansGrid";
import {
  buildDynamicAvailabilityOptions,
  buildDynamicChargeOptions,
  buildDynamicDistanceOptions
} from "./technicianFilterUtils";

export function TechniciansPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filterBarRef = useRef<HTMLDivElement>(null);

  // Active customer location from locationStore with real-time updates
  const [userAddress, setUserAddress] = useState(() => getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);
  const userLat = userAddress.latitude ?? DEFAULT_CONSTRUCTION_SITE.latitude;
  const userLng = userAddress.longitude ?? DEFAULT_CONSTRUCTION_SITE.longitude;

  useEffect(() => {
    const onAddressChange = () => {
      setUserAddress(getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
    return () => window.removeEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
  }, []);

  // Filter states
  const initialCategory = searchParams.get("category") || "all";
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);
  const [selectedMaxDistance, setSelectedMaxDistance] = useState<number | "all">("all");
  const [selectedTimeFilter, setSelectedTimeFilter] = useState<string>("all");
  const [selectedChargeFilter, setSelectedChargeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"nearest" | "price_asc" | "price_desc" | "rating">("nearest");
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({});

  // Active dropdown popover state
  const [openDropdown, setOpenDropdown] = useState<"distance" | "time" | "charge" | null>(null);

  // Selected technician for booking modal
  const [selectedTechnician, setSelectedTechnician] = useState<Technician | null>(null);
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState<string | null>(null);
  const [bookedBooking, setBookedBooking] = useState<any | null>(null);

  // Sync category param with URL
  useEffect(() => {
    setSelectedCategory(searchParams.get("category") || "all");
  }, [searchParams]);

  // Close dropdown popover on outside click or Escape
  useEffect(() => {
    if (!openDropdown) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openDropdown]);

  const urlSearchQuery = searchParams.get("q")?.trim() || undefined;
  const queryParams = {
    category: selectedCategory === "all" ? undefined : selectedCategory,
    q: urlSearchQuery,
    lat: userLat,
    lng: userLng,
    sort: sortBy
  };

  // Query technicians with request cancellation
  const { data: technicians = [], isLoading } = useQuery({
    queryKey: queryKeys.technicians.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await marketplaceApi.getTechnicians(queryParams, { signal });
      return Array.isArray(res) ? res : [];
    },
    staleTime: 60 * 1000
  });

  // Dynamic filter options derived from live fetched technicians
  const distanceOptions = useMemo(() => buildDynamicDistanceOptions(technicians), [technicians]);
  const availabilityOptions = useMemo(
    () => buildDynamicAvailabilityOptions(technicians),
    [technicians]
  );
  const chargeOptions = useMemo(() => buildDynamicChargeOptions(technicians), [technicians]);

  // Support ?techId=... parameter to automatically open booking for selected technician
  useEffect(() => {
    const techId = searchParams.get("techId");
    if (techId && technicians.length > 0) {
      const found = technicians.find((t) => t.id === techId || t.partnerId === techId);
      if (found) {
        setSelectedTechnician(found);
      }
    }
  }, [searchParams, technicians]);

  // Calculate active secondary filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedMaxDistance !== "all") count++;
    if (selectedTimeFilter !== "all") count++;
    if (selectedChargeFilter !== "all") count++;
    if (sortBy !== "nearest") count++;
    return count;
  }, [selectedMaxDistance, selectedTimeFilter, selectedChargeFilter, sortBy]);

  // Filter and sort locally for instant responsive experience
  const filteredTechnicians = useMemo(() => {
    let list = [...technicians];

    // Distance filter
    if (selectedMaxDistance !== "all") {
      list = list.filter((t) => (t.distanceKm ?? 0) <= selectedMaxDistance);
    }

    // Time / Day filter
    if (selectedTimeFilter === "today") {
      list = list.filter((t) => t.isAvailableToday);
    } else if (selectedTimeFilter === "mon-sat") {
      list = list.filter((t) => t.availableDays.includes("Sat"));
    } else if (selectedTimeFilter === "all-days") {
      list = list.filter((t) => t.availableDays.length >= 7 || t.availableDays.includes("Sun"));
    }

    // Charge filter
    if (selectedChargeFilter === "under-350") {
      list = list.filter((t) => t.chargePerHour <= 350);
    } else if (selectedChargeFilter === "350-500") {
      list = list.filter((t) => t.chargePerHour >= 350 && t.chargePerHour <= 500);
    } else if (selectedChargeFilter === "above-500") {
      list = list.filter((t) => t.chargePerHour > 500);
    } else if (selectedChargeFilter === "daily-under-2000") {
      list = list.filter((t) => t.chargePerDay <= 2000);
    }

    const nearbyMatches = list.filter((t) => (t.distanceKm ?? Number.POSITIVE_INFINITY) <= (t.serviceRadiusKm ?? 25));
    if (nearbyMatches.length > 0) {
      list = nearbyMatches;
    }

    // Sorting: default is NEAREST FIRST ("First nearly registered technicians should be visible to customer, after distance technicians")
    if (sortBy === "nearest") {
      list.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    } else if (sortBy === "price_asc") {
      list.sort((a, b) => a.chargePerHour - b.chargePerHour);
    } else if (sortBy === "price_desc") {
      list.sort((a, b) => b.chargePerHour - a.chargePerHour);
    } else if (sortBy === "rating") {
      list.sort((a, b) => b.rating - a.rating);
    }

    return list;
  }, [technicians, selectedMaxDistance, selectedTimeFilter, selectedChargeFilter, sortBy]);

  const toggleWishlist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setWishlist((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const clearAllFilters = () => {
    setSelectedCategory("all");
    setSelectedMaxDistance("all");
    setSelectedTimeFilter("all");
    setSelectedChargeFilter("all");
    setSortBy("nearest");
    setSearchParams({});
    setOpenDropdown(null);
  };

  const selectCategoryChip = (slug: string) => {
    setSelectedCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === "all") {
      next.delete("category");
    } else {
      next.set("category", slug);
    }
    next.delete("techId");
    setSearchParams(next);
    setOpenDropdown(null);
  };

  // Booking Mutation
  const bookingMutation = useMutation({
    mutationFn: (values: TechnicianBookingInput) =>
      marketplaceApi.bookTechnician(values.technicianId, values),
    onSuccess: (data: any) => {
      setBookingSuccessMsg(data.message);
      setBookedBooking(data.booking);
    }
  });

  return (
    <div className="min-h-screen bg-[#f1f2f4] pb-16">
      {/* ── Main Content (Banners, Trade Strip, Dynamic Filters, 2-Column Grid) ── */}
      <main className="mx-auto max-w-7xl px-2.5 py-3 sm:px-4">
        <TechniciansPageBanners className="mb-3" />
        <div
          className="no-scrollbar mb-2.5 flex items-center gap-2 overflow-x-auto pb-1"
          aria-label="Filter technicians by trade"
        >
          <button
            type="button"
            onClick={() => selectCategoryChip("all")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              selectedCategory === "all"
                ? "bg-etukas-black text-white shadow-xs"
                : "bg-white text-gray-700 ring-1 ring-gray-200/80 hover:bg-gray-50"
            }`}
          >
            All Technicians
          </button>
          {TECHNICIAN_PROFESSIONS.map((pro) => {
            const isActive = selectedCategory === pro.slug;
            return (
              <button
                key={pro.slug}
                type="button"
                onClick={() => selectCategoryChip(pro.slug)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-etukas-red text-white shadow-xs"
                    : "bg-white text-gray-700 ring-1 ring-gray-200/80 hover:bg-gray-50"
                }`}
              >
                {pro.name}
              </button>
            );
          })}
        </div>

        {/* Dynamic Dropdown Filters Bar (outside overflow-x container so popovers never clip) */}
        <div ref={filterBarRef} className="relative mb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                aria-label="Toggle filters"
                onClick={() => {
                  if (openDropdown) setOpenDropdown(null);
                  else if (distanceOptions.length > 0) setOpenDropdown("distance");
                  else if (availabilityOptions.length > 0) setOpenDropdown("time");
                  else setOpenDropdown("charge");
                }}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  activeFilterCount > 0
                    ? "border-etukas-red bg-red-50 text-etukas-red"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                }`}
              >
                <SlidersHorizontal size={13} />
                {activeFilterCount > 0 && (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-etukas-red text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {(distanceOptions.length > 0 || selectedMaxDistance !== "all") && (
                <button
                  type="button"
                  onClick={() => setOpenDropdown(openDropdown === "distance" ? null : "distance")}
                  className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    selectedMaxDistance !== "all" || openDropdown === "distance"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <span>
                    {selectedMaxDistance === "all" ? "Distance" : `Within ${selectedMaxDistance} km`}
                  </span>
                  <ChevronDown
                    size={13}
                    className={openDropdown === "distance" ? "rotate-180 transition-transform" : "transition-transform"}
                  />
                </button>
              )}

              {(availabilityOptions.length > 0 || selectedTimeFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => setOpenDropdown(openDropdown === "time" ? null : "time")}
                  className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    selectedTimeFilter !== "all" || openDropdown === "time"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <span>
                    {selectedTimeFilter === "all"
                      ? "Time / Days"
                      : availabilityOptions.find((o) => o.value === selectedTimeFilter)?.label ||
                        selectedTimeFilter}
                  </span>
                  <ChevronDown
                    size={13}
                    className={openDropdown === "time" ? "rotate-180 transition-transform" : "transition-transform"}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "charge" ? null : "charge")}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  selectedChargeFilter !== "all" || sortBy !== "nearest" || openDropdown === "charge"
                    ? "border-etukas-red bg-red-50 text-etukas-red"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                }`}
              >
                <span>
                  {selectedChargeFilter !== "all"
                    ? chargeOptions.find((c) => c.value === selectedChargeFilter)?.label || "Rate"
                    : sortBy !== "nearest"
                      ? sortBy === "price_asc"
                        ? "Rate: Low to High"
                        : sortBy === "price_desc"
                          ? "Rate: High to Low"
                          : "Top Rated"
                      : "Rate & Sort"}
                </span>
                <ChevronDown
                  size={13}
                  className={openDropdown === "charge" ? "rotate-180 transition-transform" : "transition-transform"}
                />
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMaxDistance("all");
                    setSelectedTimeFilter("all");
                    setSelectedChargeFilter("all");
                    setSortBy("nearest");
                    setOpenDropdown(null);
                  }}
                  className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-gray-500 hover:text-etukas-red"
                >
                  Clear
                </button>
              )}
            </div>

            <span className="shrink-0 pb-1 text-[11px] font-medium text-gray-500 tabular-nums">
              {filteredTechnicians.length} {filteredTechnicians.length === 1 ? "expert" : "experts"}
            </span>
          </div>

          {/* Unclipped Dynamic Filter Popover */}
          {openDropdown === "distance" && (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-full max-w-[260px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setSelectedMaxDistance("all");
                  setOpenDropdown(null);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                  selectedMaxDistance === "all"
                    ? "bg-red-50 font-bold text-etukas-red"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span>All Distances ({technicians.length})</span>
                {selectedMaxDistance === "all" && <CheckCircle2 size={14} />}
              </button>
              {distanceOptions.map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => {
                    setSelectedMaxDistance(opt.value);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                    selectedMaxDistance === opt.value
                      ? "bg-red-50 font-bold text-etukas-red"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>
                    {opt.label}{" "}
                    <span className="text-[11px] text-gray-400">({opt.count})</span>
                  </span>
                  {selectedMaxDistance === opt.value && <CheckCircle2 size={14} />}
                </button>
              ))}
            </div>
          )}

          {openDropdown === "time" && (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-full max-w-[260px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setSelectedTimeFilter("all");
                  setOpenDropdown(null);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                  selectedTimeFilter === "all"
                    ? "bg-red-50 font-bold text-etukas-red"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span>Any Day / Time ({technicians.length})</span>
                {selectedTimeFilter === "all" && <CheckCircle2 size={14} />}
              </button>
              {availabilityOptions.map((opt) => (
                <button
                  type="button"
                  key={opt.value}
                  onClick={() => {
                    setSelectedTimeFilter(opt.value);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                    selectedTimeFilter === opt.value
                      ? "bg-red-50 font-bold text-etukas-red"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>
                    {opt.label}{" "}
                    <span className="text-[11px] text-gray-400">({opt.count})</span>
                  </span>
                  {selectedTimeFilter === opt.value && <CheckCircle2 size={14} />}
                </button>
              ))}
            </div>
          )}

          {openDropdown === "charge" && (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-full max-w-[280px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              {chargeOptions.length > 0 && (
                <>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Service Rate
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChargeFilter("all");
                      setOpenDropdown(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs ${
                      selectedChargeFilter === "all"
                        ? "bg-red-50 font-bold text-etukas-red"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <span>All Rates ({technicians.length})</span>
                    {selectedChargeFilter === "all" && <CheckCircle2 size={14} />}
                  </button>
                  {chargeOptions.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => {
                        setSelectedChargeFilter(opt.value);
                        setOpenDropdown(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs ${
                        selectedChargeFilter === opt.value
                          ? "bg-red-50 font-bold text-etukas-red"
                          : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <span>
                        {opt.label}{" "}
                        <span className="text-[11px] text-gray-400">({opt.count})</span>
                      </span>
                      {selectedChargeFilter === opt.value && <CheckCircle2 size={14} />}
                    </button>
                  ))}
                  <div className="my-1.5 border-t border-gray-100" />
                </>
              )}
              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Sort By
              </p>
              {[
                { value: "nearest" as const, label: "Nearest First" },
                { value: "price_asc" as const, label: "Rate: Low to High" },
                { value: "price_desc" as const, label: "Rate: High to Low" },
                { value: "rating" as const, label: "Highest Rated" }
              ].map((s) => (
                <button
                  type="button"
                  key={s.value}
                  onClick={() => {
                    setSortBy(s.value);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs ${
                    sortBy === s.value
                      ? "bg-red-50 font-bold text-etukas-red"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>{s.label}</span>
                  {sortBy === s.value && <CheckCircle2 size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>
        {isLoading ? (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="animate-pulse rounded-2xl bg-white p-2.5 shadow-sm">
                <div className="aspect-[3/4] w-full rounded-xl bg-gray-200" />
                <div className="mt-2.5 h-3 w-3/4 rounded bg-gray-200" />
                <div className="mt-1.5 h-3 w-1/2 rounded bg-gray-200" />
                <div className="mt-2 h-4 w-2/3 rounded bg-gray-200" />
              </div>
            ))}
          </div>
        ) : filteredTechnicians.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white p-8 text-center shadow-xs">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-etukas-red">
              <Filter size={28} />
            </div>
            <h3 className="mt-4 text-base font-bold text-gray-900">No technicians found</h3>
            <p className="mt-1 max-w-md text-xs text-gray-500">
              No service professionals match your current filters. Try expanding your distance range or clearing filters.
            </p>
            <Button variant="secondary" className="mt-4 text-xs" onClick={clearAllFilters}>
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {filteredTechnicians.map((tech) => {
              const isWishlisted = !!wishlist[tech.id];
              return (
                <div
                  key={tech.id}
                  onClick={() => setSelectedTechnician(tech)}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-100 bg-white p-2.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
                >
                  {/* Top Image Section (Aspect 3:4 or Square like Screenshot 1) */}
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-gradient-to-b from-gray-50 via-gray-100/60 to-gray-200/50 p-2">
                    {/* AD / VERIFIED Badge (Top-left) */}
                    <div className="absolute left-2 top-2 z-10">
                      {tech.isAd ? (
                        <span className="rounded-sm bg-black/60 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
                          AD
                        </span>
                      ) : (
                        <span className="rounded-sm bg-emerald-600/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-xs backdrop-blur-xs">
                          VERIFIED
                        </span>
                      )}
                    </div>

                    {/* Wishlist Heart Button (Top-right) */}
                    <button
                      onClick={(e) => toggleWishlist(tech.id, e)}
                      className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-gray-500 shadow-sm backdrop-blur-xs transition hover:scale-110 active:scale-95"
                      aria-label="Wishlist"
                    >
                      <Heart
                        size={15}
                        className={isWishlisted ? "fill-red-500 text-red-500" : "text-gray-600"}
                      />
                    </button>

                    {/* Technician Avatar / Illustration */}
                    <div className="flex h-full w-full items-center justify-center">
                      <img
                        src={tech.avatar || FALLBACK_TECHNICIAN_IMAGE}
                        alt={tech.name}
                        className="h-full w-full object-contain drop-shadow-md transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                        onError={createSafeImageHandler(FALLBACK_TECHNICIAN_IMAGE)}
                      />
                    </div>

                    {/* Rating badge overlay at bottom-left of image (Matching Screenshot 1) */}
                    <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-md bg-white/95 px-1.5 py-0.5 shadow-xs backdrop-blur-xs">
                      <span className="text-[10px] font-extrabold text-gray-900">
                        {(tech.rating ?? 0).toFixed(1)}
                      </span>
                      <Star size={10} className="fill-emerald-600 text-emerald-600" />
                      <span className="text-[9px] text-gray-400">|</span>
                      <span className="text-[9px] font-medium text-gray-500">
                        {tech.reviewCount ?? 0}+
                      </span>
                    </div>
                  </div>

                  {/* Information Section Below Image */}
                  <div className="mt-2 flex flex-1 flex-col justify-between">
                    <div>
                      {/* Assured Badge + Technician Name */}
                      <div className="flex items-center gap-1 text-[11px] font-extrabold tracking-tight text-gray-900 sm:text-xs">
                        <BadgeCheck size={14} className="shrink-0 text-blue-600" />
                        <span className="line-clamp-1 uppercase font-black text-gray-950">
                          {tech.name}
                        </span>
                      </div>

                      {/* Skills / Categories */}
                      <p className="mt-0.5 line-clamp-1 text-[10px] font-medium text-gray-600 sm:text-[11px]">
                        {tech.categories.join(", ")}
                      </p>

                      {/* Distance pill (Highlighting nearest first) */}
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-gray-500">
                        <MapPin size={11} className="shrink-0 text-red-500" />
                        <span className="line-clamp-1 text-gray-700">
                          {formatDistanceLabel(tech.distanceKm, tech.city)}
                        </span>
                        <span className="text-[9px] text-gray-400">({tech.serviceRadiusKm}km coverage)</span>
                      </div>

                      {/* Available Timing */}
                      <div className="mt-0.5 flex items-center gap-1 text-[9px] font-medium text-emerald-700">
                        <Clock size={10} className="shrink-0 text-emerald-600" />
                        <span className="line-clamp-1">{tech.workingHours}</span>
                      </div>
                    </div>

                    {/* Price row (Matching Screenshot 1) */}
                    <div className="mt-2 border-t border-gray-100 pt-1.5">
                      <div className="flex items-baseline gap-1.5">
                        {tech.discountPercent && tech.discountPercent > 0 ? (
                          <span className="text-[11px] font-extrabold text-emerald-600">
                            ↓ {tech.discountPercent}%
                          </span>
                        ) : null}

                        {tech.originalPerHour ? (
                          <span className="text-[10px] text-gray-400 line-through">
                            ₹{tech.originalPerHour}
                          </span>
                        ) : null}

                        <span className="tabular-nums text-xs font-extrabold text-gray-900 sm:text-sm">
                          ₹{tech.chargePerHour}
                          <span className="text-[10px] font-normal text-gray-500"> / hr</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-gray-500">
                        <span className="tabular-nums">Day rate: ₹{tech.chargePerDay}</span>
                      </div>

                      {/* Highlight Badge Tag at bottom (e.g. Top Discount of the Sale) */}
                      {tech.badge && (
                        <div className="mt-1.5">
                          <span className="inline-block rounded-sm bg-purple-50 px-1.5 py-0.5 text-[9px] font-bold text-purple-700">
                            {tech.badge}
                          </span>
                        </div>
                      )}

                      {/* Select / Book Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTechnician(tech);
                        }}
                        className="mt-2 w-full rounded-lg bg-etukas-red py-1.5 text-center text-[10px] font-bold text-white shadow-xs transition hover:brightness-110 active:scale-95 sm:text-xs"
                      >
                        Book Service
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ── Booking & Details Modal ── */}
      {selectedTechnician && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs animate-fadeIn">
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-5 shadow-2xl">
            {/* Close Button */}
            <button
              onClick={() => {
                setSelectedTechnician(null);
                setBookingSuccessMsg(null);
                setBookedBooking(null);
              }}
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
            >
              <X size={18} />
            </button>

            {bookingSuccessMsg ? (
              <div className="py-8 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 size={36} />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-gray-900">Service Request Booked!</h3>
                <p className="mt-2 text-sm text-gray-600">{bookingSuccessMsg}</p>

                {(bookedBooking?.serviceRequestId || bookedBooking?.bookingId) && (
                  <div className="mx-auto mt-4 max-w-xs rounded-xl border border-orange-200 bg-orange-50/90 p-3 text-center shadow-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-orange-700">
                      Service Request ID
                    </p>
                    <p className="mt-1 font-mono text-xl font-black tracking-wider text-orange-950">
                      {bookedBooking.serviceRequestId || bookedBooking.bookingId}
                    </p>
                    <p className="mt-1 text-[11px] text-orange-800">
                      Save this ID to track your service appointment status.
                    </p>
                  </div>
                )}

                <p className="mt-3 text-xs text-gray-500">
                  Technician <strong>{selectedTechnician.name}</strong> has received your contact details and will call you shortly.
                </p>

                <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
                  <Link
                    to="/account?tab=services"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-4 py-2.5 text-xs font-bold text-orange-700 hover:bg-orange-100 transition"
                  >
                    View in My Bookings
                  </Link>
                  <Button
                    className="flex-1 bg-etukas-red text-white hover:brightness-110"
                    onClick={() => {
                      setSelectedTechnician(null);
                      setBookingSuccessMsg(null);
                      setBookedBooking(null);
                    }}
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                {/* Technician Profile Header */}
                <div className="flex gap-4 border-b border-gray-100 pb-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-orange-50 to-red-50 p-1 border border-gray-100">
                    <img
                      src={selectedTechnician.avatar || "/images/technicians/plumber.webp"}
                      alt={selectedTechnician.name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-extrabold text-gray-900">
                        {selectedTechnician.name}
                      </h3>
                      <BadgeCheck size={16} className="text-blue-600" />
                    </div>
                    <p className="text-xs font-semibold text-etukas-red">
                      {selectedTechnician.businessName}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {selectedTechnician.categories.join(" • ")}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-xs">
                      <span className="flex items-center gap-0.5 font-bold text-gray-900">
                        <Star size={12} className="fill-amber-400 text-amber-400" />
                        {selectedTechnician.rating} ({selectedTechnician.reviewCount} jobs)
                      </span>
                      <span className="text-gray-300">•</span>
                      <span className="font-semibold text-emerald-700">
                        {selectedTechnician.experienceYears}+ years exp
                      </span>
                    </div>
                  </div>
                </div>

                {/* Key Details Grid */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <p className="text-gray-400 font-medium">Service Charge</p>
                    <p className="mt-0.5 font-bold text-gray-900">
                      ₹{selectedTechnician.chargePerHour} / hr
                    </p>
                    <p className="text-[10px] text-gray-500">Full day: ₹{selectedTechnician.chargePerDay}</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <p className="text-gray-400 font-medium">Distance & Coverage</p>
                    <p className="mt-0.5 font-bold text-gray-900">
                      {selectedTechnician.distanceKm !== undefined
                        ? `${selectedTechnician.distanceKm} km away`
                        : selectedTechnician.city}
                    </p>
                    <p className="text-[10px] text-gray-500">Up to {selectedTechnician.serviceRadiusKm} km range</p>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-2.5 col-span-2">
                    <p className="text-gray-400 font-medium">Available Working Hours</p>
                    <p className="mt-0.5 font-bold text-gray-900 flex items-center gap-1.5">
                      <Clock size={13} className="text-emerald-600" />
                      {selectedTechnician.workingHours} ({selectedTechnician.availableDays.join(", ")})
                    </p>
                  </div>
                </div>

                {/* Bio */}
                {selectedTechnician.bio && (
                  <div className="mt-3 rounded-xl bg-blue-50/60 p-2.5 text-xs text-gray-700">
                    <p className="font-semibold text-blue-900">About Service:</p>
                    <p className="mt-0.5 text-gray-600">{selectedTechnician.bio}</p>
                  </div>
                )}

                {/* Direct Call Button */}
                <div className="mt-3 flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                  <div>
                    <p className="text-xs font-semibold text-gray-900">Direct Contact Available</p>
                    <p className="text-[11px] text-gray-500">Call partner directly for emergency inquiry</p>
                  </div>
                  <a
                    href={`tel:${selectedTechnician.mobile}`}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95"
                  >
                    <Phone size={14} /> Call Now
                  </a>
                </div>

                {/* Quick Booking Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);
                    bookingMutation.mutate({
                      technicianId: selectedTechnician.id,
                      customerName: String(formData.get("customerName") || ""),
                      customerPhone: String(formData.get("customerPhone") || ""),
                      serviceCategory: String(formData.get("serviceCategory") || selectedTechnician.categories[0]),
                      bookingDate: String(formData.get("bookingDate") || ""),
                      timeSlot: String(formData.get("timeSlot") || "Morning (9 AM - 12 PM)"),
                      bookingType: formData.get("bookingType") === "DAILY" ? "DAILY" : "HOURLY",
                      estimatedHours: Number(formData.get("estimatedHours")) || 2,
                      address: String(formData.get("address") || userAddress.line1 || userAddress.city),
                      notes: String(formData.get("notes") || "")
                    });
                  }}
                  className="mt-4 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Book Service Appointment
                  </h4>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Your Name *
                      <Input
                        name="customerName"
                        required
                        defaultValue={userAddress.recipient || ""}
                        placeholder="e.g. Nagaraju"
                        className="mt-1 text-xs"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-gray-700">
                      Phone Number *
                      <Input
                        name="customerPhone"
                        type="tel"
                        required
                        placeholder="9876543210"
                        className="mt-1 text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Service Category *
                      <select
                        name="serviceCategory"
                        className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-xs outline-none focus:border-etukas-red"
                      >
                        {selectedTechnician.categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-gray-700">
                      Preferred Date *
                      <Input
                        name="bookingDate"
                        type="date"
                        required
                        defaultValue={new Date().toISOString().split("T")[0]}
                        className="mt-1 text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Preferred Time Slot *
                      <select
                        name="timeSlot"
                        className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-xs outline-none focus:border-etukas-red"
                      >
                        <option value="Morning (8:30 AM - 12:00 PM)">Morning (8:30 AM - 12:00 PM)</option>
                        <option value="Afternoon (12:00 PM - 4:00 PM)">Afternoon (12:00 PM - 4:00 PM)</option>
                        <option value="Evening (4:00 PM - 7:30 PM)">Evening (4:00 PM - 7:30 PM)</option>
                        <option value="Urgent (Within 1 Hour)">⚡ Urgent (Within 1 Hour)</option>
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-gray-700">
                      Booking Type
                      <select
                        name="bookingType"
                        className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-xs outline-none focus:border-etukas-red"
                      >
                        <option value="HOURLY">Hourly (₹{selectedTechnician.chargePerHour}/hr)</option>
                        <option value="DAILY">Full Day (₹{selectedTechnician.chargePerDay}/day)</option>
                      </select>
                    </label>
                  </div>

                  <label className="block text-xs font-semibold text-gray-700">
                    Service Address / Site Location *
                    <Input
                      name="address"
                      required
                      defaultValue={`${userAddress.line1 || ""}, ${userAddress.city || ""}`}
                      placeholder="Shop/House no, Street, Landmark"
                      className="mt-1 text-xs"
                    />
                  </label>

                  {bookingMutation.error && (
                    <p className="rounded-lg bg-red-50 p-2 text-xs text-red-600">
                      {bookingMutation.error.message}
                    </p>
                  )}

                  <div className="mt-4 flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setSelectedTechnician(null)}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={bookingMutation.isPending}
                      className="flex-1 bg-etukas-red text-white hover:brightness-110 text-xs font-bold"
                    >
                      {bookingMutation.isPending ? "Submitting..." : `Confirm Booking`}
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

