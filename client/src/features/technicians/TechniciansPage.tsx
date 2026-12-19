import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock,
  Filter,
  Heart,
  Lock,
  MapPin,
  Phone,
  SlidersHorizontal,
  Star,
  Users,
  X
} from "lucide-react";
import {
  computeTechnicianBookingEstimate,
  deriveTimeSlotsForWorkingHours,
  matchesTechnicianRateBracket,
  TECHNICIAN_PRICING_MODE_META,
  TECHNICIAN_TRADE_GROUPS,
  TECHNICIAN_TRADES,
  type TechnicianBookingInput,
  type TechnicianPricingMode,
  type TechnicianRateBracketValue
} from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { queryKeys } from "../../lib/queryKeys";
import { getStoredUser, marketplaceApi, type Technician } from "../../services/api";
import { createSafeImageHandler, FALLBACK_TECHNICIAN_IMAGE } from "../../utils/imageFallback";
import { TechniciansPageBanners } from "../banners";
import { formatDistanceLabel } from "../home/homeUtils";
import { ADDRESS_CHANGE_EVENT, DEFAULT_CONSTRUCTION_SITE, getSelectedAddress } from "../location/locationStore";
import { SiteJobQuoteModal } from "./components/SiteJobQuoteModal";
import { compressImageFileToDataUrl } from "./imageCompress";
import {
  buildDynamicAvailabilityOptions,
  buildDynamicChargeOptions,
  buildDynamicDistanceOptions
} from "./technicianFilterUtils";

const WISHLIST_STORAGE_KEY = "etukas_tech_wishlist";

function readWishlist(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function TechniciansPage() {
  const { category: routeCategory } = useParams<{ category?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const filterBarRef = useRef<HTMLDivElement>(null);
  const issuePhotoRef = useRef<HTMLInputElement>(null);
  const currentUser = getStoredUser();

  const [userAddress, setUserAddress] = useState(() => getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);
  const userLat = userAddress.latitude ?? undefined;
  const userLng = userAddress.longitude ?? undefined;

  useEffect(() => {
    const onAddressChange = () => {
      setUserAddress(getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE);
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
    return () => window.removeEventListener(ADDRESS_CHANGE_EVENT, onAddressChange);
  }, []);

  const resolvedCategory = routeCategory || searchParams.get("category") || "all";
  const [selectedCategory, setSelectedCategory] = useState<string>(resolvedCategory);
  const [selectedGroup, setSelectedGroup] = useState<"all" | "site_structure" | "mep_finishes">("all");
  const [selectedMaxDistance, setSelectedMaxDistance] = useState<number | "all">("all");
  const [selectedTimeFilter, setSelectedTimeFilter] = useState<string>("all");
  const [selectedChargeFilter, setSelectedChargeFilter] = useState<TechnicianRateBracketValue | "all">("all");
  const [sortBy, setSortBy] = useState<"recommended" | "nearest" | "price_asc" | "price_desc" | "rating">("recommended");
  const [wishlist, setWishlist] = useState<Record<string, boolean>>(readWishlist);
  const [openDropdown, setOpenDropdown] = useState<"distance" | "time" | "charge" | null>(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  // Selected technician booking modal state
  const [selectedTechnician, setSelectedTechnician] = useState<Technician | null>(null);
  const [bookingType, setBookingType] = useState<TechnicianPricingMode>("HOURLY");
  const [estimatedHours, setEstimatedHours] = useState<number>(2);
  const [issuePhotoUrl, setIssuePhotoUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState<string | null>(null);
  const [bookedBooking, setBookedBooking] = useState<any | null>(null);

  useEffect(() => {
    setSelectedCategory(routeCategory || searchParams.get("category") || "all");
  }, [routeCategory, searchParams]);

  useEffect(() => {
    if (selectedTechnician) {
      setBookingType(selectedTechnician.pricingMode || "HOURLY");
      setEstimatedHours(2);
      setIssuePhotoUrl(null);
      setPhotoError(null);
    }
  }, [selectedTechnician]);

  useEffect(() => {
    if (!openDropdown) return;
    const onDown = (event: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenDropdown(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [openDropdown]);

  const urlSearchQuery = searchParams.get("q")?.trim() || undefined;
  const queryParams = {
    category: selectedCategory === "all" ? undefined : selectedCategory,
    group: selectedGroup === "all" ? undefined : selectedGroup,
    q: urlSearchQuery,
    lat: userLat,
    lng: userLng,
    sort: sortBy
  };

  const { data: technicians = [], isLoading } = useQuery({
    queryKey: queryKeys.technicians.list(queryParams),
    queryFn: async ({ signal }) => {
      const res = await marketplaceApi.getTechnicians(queryParams, { signal });
      return Array.isArray(res) ? res : [];
    },
    staleTime: 60 * 1000
  });

  // Load verified reviews when modal is open
  const detailQuery = useQuery({
    queryKey: queryKeys.technicians.detail(selectedTechnician?.id || ""),
    queryFn: ({ signal }) =>
      marketplaceApi.getTechnician(selectedTechnician!.id, userLat, userLng, { signal }),
    enabled: Boolean(selectedTechnician?.id)
  });

  useEffect(() => {
    const techId = searchParams.get("techId");
    if (techId && technicians.length > 0 && !selectedTechnician) {
      const found = technicians.find((t) => t.id === techId || t.partnerId === techId);
      if (found) setSelectedTechnician(found);
    }
  }, [searchParams, technicians, selectedTechnician]);

  const visibleTrades = useMemo(
    () =>
      selectedGroup === "all"
        ? TECHNICIAN_TRADES
        : TECHNICIAN_TRADES.filter((t) => t.group === selectedGroup),
    [selectedGroup]
  );

  const distanceOptions = useMemo(() => buildDynamicDistanceOptions(technicians), [technicians]);
  const availabilityOptions = useMemo(() => buildDynamicAvailabilityOptions(technicians), [technicians]);
  const chargeOptions = useMemo(() => buildDynamicChargeOptions(technicians), [technicians]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedMaxDistance !== "all") count++;
    if (selectedTimeFilter !== "all") count++;
    if (selectedChargeFilter !== "all") count++;
    if (sortBy !== "recommended") count++;
    return count;
  }, [selectedMaxDistance, selectedTimeFilter, selectedChargeFilter, sortBy]);

  const filteredTechnicians = useMemo(() => {
    let list = [...technicians];

    if (selectedMaxDistance !== "all") {
      list = list.filter((t) => t.distanceKm != null && t.distanceKm <= selectedMaxDistance);
    }

    if (selectedTimeFilter === "today") {
      list = list.filter((t) => t.isAvailableToday);
    } else if (selectedTimeFilter === "mon-sat") {
      list = list.filter((t) => t.availableDays.includes("Sat"));
    } else if (selectedTimeFilter === "all-days") {
      list = list.filter((t) => t.availableDays.length >= 7 || t.availableDays.includes("Sun"));
    }

    if (selectedChargeFilter !== "all") {
      list = list.filter((t) => matchesTechnicianRateBracket(t, selectedChargeFilter));
    }

    if (sortBy === "nearest") {
      list.sort((a, b) => (a.distanceKm ?? 999_999) - (b.distanceKm ?? 999_999));
    } else if (sortBy === "price_asc") {
      list.sort((a, b) => a.chargePerHour - b.chargePerHour);
    } else if (sortBy === "price_desc") {
      list.sort((a, b) => b.chargePerHour - a.chargePerHour);
    } else if (sortBy === "rating") {
      list.sort((a, b) => (b.bayesianRating ?? b.rating ?? 0) - (a.bayesianRating ?? a.rating ?? 0));
    }

    return list;
  }, [technicians, selectedMaxDistance, selectedTimeFilter, selectedChargeFilter, sortBy]);

  const outsideRadiusCount = useMemo(
    () => filteredTechnicians.filter((t) => t.withinServiceRadius === false).length,
    [filteredTechnicians]
  );

  const toggleWishlist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setWishlist((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) delete next[id];
      try {
        window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const selectCategoryChip = (slug: string) => {
    setSelectedCategory(slug);
    setOpenDropdown(null);
    if (routeCategory) {
      navigate(slug === "all" ? "/technicians" : `/technicians/${slug}`);
      return;
    }
    const next = new URLSearchParams(searchParams);
    if (slug === "all") next.delete("category");
    else next.set("category", slug);
    next.delete("techId");
    setSearchParams(next);
  };

  const clearAllFilters = () => {
    setSelectedCategory("all");
    setSelectedGroup("all");
    setSelectedMaxDistance("all");
    setSelectedTimeFilter("all");
    setSelectedChargeFilter("all");
    setSortBy("recommended");
    setOpenDropdown(null);
    if (routeCategory) navigate("/technicians");
    else setSearchParams({});
  };

  const bookingMutation = useMutation({
    mutationFn: (values: TechnicianBookingInput) =>
      marketplaceApi.bookTechnician(selectedTechnician!.id, values),
    onSuccess: (data) => {
      setBookingSuccessMsg(data.message);
      setBookedBooking(data.booking);
      void queryClient.invalidateQueries({ queryKey: queryKeys.technicians.customerBookings() });
    }
  });

  const liveEstimate = selectedTechnician
    ? computeTechnicianBookingEstimate({
        bookingType,
        chargePerHour: selectedTechnician.chargePerHour,
        chargePerDay: selectedTechnician.chargePerDay,
        visitCharge: selectedTechnician.visitCharge ?? 199,
        estimatedHours
      })
    : 0;

  const selectableSlots = useMemo(
    () => deriveTimeSlotsForWorkingHours(selectedTechnician?.workingHours),
    [selectedTechnician?.workingHours]
  );

  async function onIssuePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, { maxDimension: 720, maxBytes: 500_000 });
      setIssuePhotoUrl(compressed);
    } catch (err: any) {
      setPhotoError(err?.message || "Could not process photo.");
    }
  }

  return (
    <div className="min-h-screen bg-[#f1f2f4] pb-16">
      <main className="mx-auto max-w-7xl px-2.5 py-3 sm:px-4">
        <TechniciansPageBanners className="mb-3" />

        {/* Header CTA: Group Switcher + Post Site Job */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 shadow-2xs ring-1 ring-gray-200">
            {([
              { id: "all", label: "All Trades" },
              ...TECHNICIAN_TRADE_GROUPS
            ] as const).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroup(g.id)}
                className={`min-h-[36px] rounded-lg px-3 text-[11px] font-bold transition ${
                  selectedGroup === g.id ? "bg-etukas-black text-white" : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setQuoteModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-etukas-red px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-red-700 active:scale-95"
          >
            <ClipboardList size={14} /> Post a Site Job (Get 3 Quotes)
          </button>
        </div>

        {/* All 12 Trades Strip */}
        <div className="no-scrollbar mb-2.5 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Filter technicians by trade">
          <button
            type="button"
            onClick={() => selectCategoryChip("all")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              selectedCategory === "all"
                ? "bg-etukas-black text-white shadow-xs"
                : "bg-white text-gray-700 ring-1 ring-gray-200/80 hover:bg-gray-50"
            }`}
          >
            All ({TECHNICIAN_TRADES.length})
          </button>
          {visibleTrades.map((pro) => {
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

        {/* Filter Bar */}
        <div ref={filterBarRef} className="relative mb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                aria-label="Toggle filters"
                onClick={() => setOpenDropdown(openDropdown ? null : "charge")}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  activeFilterCount > 0
                    ? "border-etukas-red bg-red-50 text-etukas-red"
                    : "border-gray-200 bg-white text-gray-700"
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
                  className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    selectedMaxDistance !== "all" || openDropdown === "distance"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-700"
                  }`}
                >
                  <span>{selectedMaxDistance === "all" ? "Distance" : `Within ${selectedMaxDistance} km`}</span>
                  <ChevronDown size={13} className={openDropdown === "distance" ? "rotate-180" : ""} />
                </button>
              )}

              {(availabilityOptions.length > 0 || selectedTimeFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => setOpenDropdown(openDropdown === "time" ? null : "time")}
                  className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                    selectedTimeFilter !== "all" || openDropdown === "time"
                      ? "border-etukas-red bg-red-50 text-etukas-red"
                      : "border-gray-200 bg-white text-gray-700"
                  }`}
                >
                  <span>
                    {selectedTimeFilter === "all"
                      ? "Availability"
                      : availabilityOptions.find((o) => o.value === selectedTimeFilter)?.label || selectedTimeFilter}
                  </span>
                  <ChevronDown size={13} className={openDropdown === "time" ? "rotate-180" : ""} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "charge" ? null : "charge")}
                className={`flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  selectedChargeFilter !== "all" || sortBy !== "recommended" || openDropdown === "charge"
                    ? "border-etukas-red bg-red-50 text-etukas-red"
                    : "border-gray-200 bg-white text-gray-700"
                }`}
              >
                <span>
                  {selectedChargeFilter !== "all"
                    ? chargeOptions.find((c) => c.value === selectedChargeFilter)?.label || "Rate"
                    : sortBy === "recommended"
                    ? "Sort: Recommended"
                    : sortBy === "nearest"
                    ? "Nearest First"
                    : sortBy === "price_asc"
                    ? "Rate: Low-High"
                    : sortBy === "price_desc"
                    ? "Rate: High-Low"
                    : "Top Rated"}
                </span>
                <ChevronDown size={13} className={openDropdown === "charge" ? "rotate-180" : ""} />
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMaxDistance("all");
                    setSelectedTimeFilter("all");
                    setSelectedChargeFilter("all");
                    setSortBy("recommended");
                    setOpenDropdown(null);
                  }}
                  className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-gray-500 hover:text-etukas-red"
                >
                  Clear
                </button>
              )}
            </div>

            <span className="shrink-0 pb-1 text-[11px] font-medium text-gray-500 tabular-nums">
              {filteredTechnicians.length} {filteredTechnicians.length === 1 ? "pro" : "pros"}
            </span>
          </div>

          {openDropdown === "distance" && (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-full max-w-[260px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setSelectedMaxDistance("all");
                  setOpenDropdown(null);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                  selectedMaxDistance === "all" ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span>All Distances ({technicians.length})</span>
                {selectedMaxDistance === "all" && <CheckCircle2 size={14} />}
              </button>
              {distanceOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSelectedMaxDistance(opt.value);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                    selectedMaxDistance === opt.value ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>{opt.label} <span className="text-[11px] text-gray-400">({opt.count})</span></span>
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
                  selectedTimeFilter === "all" ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <span>Any Day / Time ({technicians.length})</span>
                {selectedTimeFilter === "all" && <CheckCircle2 size={14} />}
              </button>
              {availabilityOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setSelectedTimeFilter(opt.value);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                    selectedTimeFilter === opt.value ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>{opt.label} <span className="text-[11px] text-gray-400">({opt.count})</span></span>
                  {selectedTimeFilter === opt.value && <CheckCircle2 size={14} />}
                </button>
              ))}
            </div>
          )}

          {openDropdown === "charge" && (
            <div className="absolute left-0 top-full z-30 mt-1.5 w-full max-w-[280px] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              {chargeOptions.length > 0 && (
                <>
                  <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Service Rate</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedChargeFilter("all");
                      setOpenDropdown(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs ${
                      selectedChargeFilter === "all" ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <span>All Rates ({technicians.length})</span>
                    {selectedChargeFilter === "all" && <CheckCircle2 size={14} />}
                  </button>
                  {chargeOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSelectedChargeFilter(opt.value);
                        setOpenDropdown(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs ${
                        selectedChargeFilter === opt.value ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      <span>{opt.label} <span className="text-[11px] text-gray-400">({opt.count})</span></span>
                      {selectedChargeFilter === opt.value && <CheckCircle2 size={14} />}
                    </button>
                  ))}
                  <div className="my-1.5 border-t border-gray-100" />
                </>
              )}
              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-gray-400">Sort By</p>
              {([
                { value: "recommended", label: "Recommended (Best Local Value)" },
                { value: "nearest", label: "Nearest First" },
                { value: "price_asc", label: "Rate: Low to High" },
                { value: "price_desc", label: "Rate: High to Low" },
                { value: "rating", label: "Highest Rated (Verified)" }
              ] as const).map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => {
                    setSortBy(s.value);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs ${
                    sortBy === s.value ? "bg-red-50 font-bold text-etukas-red" : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>{s.label}</span>
                  {sortBy === s.value && <CheckCircle2 size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>

        {outsideRadiusCount > 0 && (
          <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
            Showing {outsideRadiusCount} pro{outsideRadiusCount > 1 ? "s" : ""} outside their typical travel radius—confirm extra travel fee before booking.
          </div>
        )}

        {/* Cards Grid */}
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
            <h3 className="mt-4 text-base font-bold text-gray-900">No verified technicians found</h3>
            <p className="mt-1 max-w-md text-xs text-gray-500">
              Try expanding your distance range, clearing filters, or posting a site job to invite quotes.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="secondary" className="text-xs" onClick={clearAllFilters}>Reset Filters</Button>
              <Button className="text-xs" onClick={() => setQuoteModalOpen(true)}>Post a Site Job</Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
            {filteredTechnicians.map((tech) => {
              const isWishlisted = Boolean(wishlist[tech.id]);
              const modeMeta = TECHNICIAN_PRICING_MODE_META[tech.pricingMode || "HOURLY"];
              const primaryPrice =
                tech.pricingMode === "VISIT_INSPECTION" || tech.pricingMode === "PROJECT_QUOTE"
                  ? tech.visitCharge ?? 199
                  : tech.pricingMode === "DAILY"
                  ? tech.chargePerDay
                  : tech.chargePerHour;

              return (
                <div
                  key={tech.id}
                  onClick={() => setSelectedTechnician(tech)}
                  className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-gray-100 bg-white p-2.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-gradient-to-b from-gray-50 via-gray-100/60 to-gray-200/50 p-2">
                    <div className="absolute left-2 top-2 z-10 flex flex-col gap-1">
                      {tech.isFeatured ? (
                        <span className="rounded-sm bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-xs">
                          Featured
                        </span>
                      ) : (
                        <span className="rounded-sm bg-emerald-600/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white shadow-xs">
                          Verified
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleWishlist(tech.id, e)}
                      className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-500 shadow-sm transition hover:scale-110 active:scale-95"
                      aria-label="Save technician"
                    >
                      <Heart size={15} className={isWishlisted ? "fill-red-500 text-red-500" : "text-gray-600"} />
                    </button>

                    <div className="flex h-full w-full items-center justify-center">
                      <img
                        src={tech.avatar || FALLBACK_TECHNICIAN_IMAGE}
                        alt={tech.name}
                        className="h-full w-full object-contain drop-shadow-md transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                        onError={createSafeImageHandler(FALLBACK_TECHNICIAN_IMAGE)}
                      />
                    </div>

                    <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1 rounded-md bg-white/95 px-1.5 py-0.5 shadow-xs">
                      {tech.reviewCount > 0 ? (
                        <>
                          <span className="text-[10px] font-extrabold text-gray-900 tabular-nums">
                            {tech.rating.toFixed(1)}
                          </span>
                          <Star size={10} className="fill-emerald-600 text-emerald-600" />
                          <span className="text-[9px] text-gray-400">|</span>
                          <span className="text-[9px] font-medium text-gray-500 tabular-nums">
                            {tech.reviewCount}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] font-bold text-blue-700">New Verified Pro</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 text-[11px] font-extrabold tracking-tight text-gray-900 sm:text-xs">
                        <BadgeCheck size={14} className="shrink-0 text-blue-600" />
                        <span className="line-clamp-1 uppercase font-black text-gray-950">{tech.name}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[10px] font-medium text-gray-600 sm:text-[11px]">
                        {tech.categories.join(", ")}
                      </p>

                      <div className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-gray-500">
                        <MapPin size={11} className="shrink-0 text-red-500" />
                        <span className="line-clamp-1 text-gray-700">
                          {tech.distanceKm != null ? formatDistanceLabel(tech.distanceKm, tech.city) : tech.city || "Local"}
                        </span>
                        <span className="text-[9px] text-gray-400">({tech.serviceRadiusKm}km)</span>
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9px] font-medium text-emerald-700">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={10} /> {tech.workingHours}
                        </span>
                        {(tech.crewSize ?? 1) > 1 && (
                          <span className="inline-flex items-center gap-0.5 text-gray-600">
                            <Users size={10} /> Crew of {tech.crewSize}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 border-t border-gray-100 pt-1.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="tabular-nums text-xs font-extrabold text-gray-900 sm:text-sm">
                          ₹{primaryPrice.toLocaleString("en-IN")}
                        </span>
                        <span className="text-[10px] font-medium text-gray-500">{modeMeta.shortLabel}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-gray-500 tabular-nums">
                        <span>Day: ₹{tech.chargePerDay.toLocaleString("en-IN")}</span>
                        {tech.withinServiceRadius === false && (
                          <span className="font-bold text-amber-700">Far</span>
                        )}
                      </div>

                      {tech.kycBadges && tech.kycBadges.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {tech.kycBadges.slice(0, 2).map((b) => (
                            <span key={b} className="rounded-sm bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">
                              {b}
                            </span>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTechnician(tech);
                        }}
                        className="mt-2 min-h-[36px] w-full rounded-lg bg-etukas-red py-1.5 text-center text-[10px] font-bold text-white shadow-xs transition hover:brightness-110 active:scale-95 sm:text-xs"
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

      {/* Booking & Reviews Modal */}
      {selectedTechnician && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setSelectedTechnician(null);
                setBookingSuccessMsg(null);
                setBookedBooking(null);
              }}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200"
            >
              <X size={18} />
            </button>

            {bookingSuccessMsg ? (
              <div className="py-6 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 size={36} />
                </div>
                <h3 className="mt-4 text-xl font-extrabold text-gray-900">Booking Request Sent!</h3>
                <p className="mt-2 text-sm text-gray-600">{bookingSuccessMsg}</p>

                <div className="mx-auto mt-4 grid max-w-sm grid-cols-2 gap-2 text-center">
                  {(bookedBooking?.serviceRequestId || bookedBooking?.bookingId) && (
                    <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
                      <p className="text-[10px] font-bold uppercase text-orange-700">Request ID</p>
                      <p className="mt-1 font-mono text-base font-black text-orange-950">
                        {bookedBooking.serviceRequestId || bookedBooking.bookingId}
                      </p>
                    </div>
                  )}
                  {bookedBooking?.completionPin && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-[10px] font-bold uppercase text-emerald-700">Completion PIN</p>
                      <p className="mt-1 font-mono text-base font-black text-emerald-950">
                        {bookedBooking.completionPin}
                      </p>
                    </div>
                  )}
                </div>

                <p className="mt-3 text-[11px] text-gray-500">
                  Share the 4-digit Completion PIN only after work is finished satisfactorily.
                </p>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <Link
                    to="/account?tab=services"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-orange-300 bg-orange-50 px-4 text-xs font-bold text-orange-700 hover:bg-orange-100"
                  >
                    Track in My Bookings
                  </Link>
                  <Button
                    className="min-h-[44px] flex-1 text-xs font-bold"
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
                <div className="flex gap-3.5 border-b border-gray-100 pb-4 pr-8">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-gray-100 bg-gray-50 p-1">
                    <img
                      src={selectedTechnician.avatar || FALLBACK_TECHNICIAN_IMAGE}
                      alt={selectedTechnician.name}
                      onError={createSafeImageHandler(FALLBACK_TECHNICIAN_IMAGE)}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-extrabold text-gray-900">{selectedTechnician.name}</h3>
                      <BadgeCheck size={16} className="text-blue-600" />
                    </div>
                    <p className="text-xs font-semibold text-etukas-red">{selectedTechnician.businessName}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{selectedTechnician.categories.join(" • ")}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      {selectedTechnician.reviewCount > 0 ? (
                        <span className="flex items-center gap-0.5 font-bold text-gray-900 tabular-nums">
                          <Star size={12} className="fill-amber-400 text-amber-400" />
                          {selectedTechnician.rating.toFixed(1)} ({selectedTechnician.reviewCount} verified)
                        </span>
                      ) : (
                        <span className="font-bold text-blue-700">New Verified Pro</span>
                      )}
                      <span className="text-gray-300">•</span>
                      <span className="font-semibold text-emerald-700">
                        {selectedTechnician.experienceYears}+ yrs exp
                      </span>
                    </div>
                  </div>
                </div>

                {/* Key Info Grid */}
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs tabular-nums">
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <p className="font-medium text-gray-400">Standard Rates</p>
                    <p className="mt-0.5 font-bold text-gray-900">
                      Visit ₹{selectedTechnician.visitCharge ?? 199} • ₹{selectedTechnician.chargePerHour}/hr
                    </p>
                    <p className="text-[10px] text-gray-500">
                      Day: ₹{selectedTechnician.chargePerDay}
                      {(selectedTechnician.crewSize ?? 1) > 1 ? ` (Crew of ${selectedTechnician.crewSize})` : ""}
                    </p>
                  </div>
                  <div className="rounded-xl bg-gray-50 p-2.5">
                    <p className="font-medium text-gray-400">Distance & Coverage</p>
                    <p className="mt-0.5 font-bold text-gray-900">
                      {selectedTechnician.distanceKm != null
                        ? `${selectedTechnician.distanceKm} km away`
                        : selectedTechnician.city || "Local"}
                    </p>
                    <p className="text-[10px] text-gray-500">Covers up to {selectedTechnician.serviceRadiusKm} km</p>
                  </div>
                </div>

                {selectedTechnician.bio && (
                  <p className="mt-2.5 rounded-xl bg-blue-50/60 p-2.5 text-xs text-gray-700">
                    {selectedTechnician.bio}
                  </p>
                )}

                {/* Phone reveal gated behind login */}
                <div className="mt-3 flex items-center justify-between rounded-xl border border-gray-200 bg-white p-3">
                  <div>
                    <p className="text-xs font-semibold text-gray-900">Direct Contact</p>
                    <p className="text-[11px] text-gray-500 font-mono">
                      {selectedTechnician.isPhoneMasked ? selectedTechnician.mobile || "Sign in to reveal" : selectedTechnician.mobile}
                    </p>
                  </div>
                  {currentUser && !selectedTechnician.isPhoneMasked ? (
                    <a
                      href={`tel:${selectedTechnician.mobile}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white"
                    >
                      <Phone size={14} /> Call Now
                    </a>
                  ) : (
                    <Link
                      to="/login"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3 text-xs font-bold text-gray-700"
                    >
                      <Lock size={13} /> Sign in to Call
                    </Link>
                  )}
                </div>

                {/* Verified Reviews */}
                {(detailQuery.data?.recentReviews?.length ?? 0) > 0 && (
                  <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Verified Customer Reviews
                    </p>
                    <div className="mt-2 space-y-2">
                      {detailQuery.data!.recentReviews!.slice(0, 3).map((r) => (
                        <div key={r.id} className="rounded-lg bg-white p-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-gray-900">{r.customerName}</span>
                            <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700">
                              <Star size={11} className="fill-emerald-600 text-emerald-600" /> {r.rating}
                            </span>
                          </div>
                          {r.comment && <p className="mt-0.5 text-[11px] text-gray-600">{r.comment}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Booking Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    bookingMutation.mutate({
                      technicianId: selectedTechnician.id,
                      customerName: String(fd.get("customerName") || ""),
                      customerPhone: String(fd.get("customerPhone") || ""),
                      serviceCategory: String(fd.get("serviceCategory") || selectedTechnician.categories[0]),
                      bookingDate: String(fd.get("bookingDate") || getTodayIso()),
                      timeSlot: String(fd.get("timeSlot") || selectableSlots[0]),
                      bookingType,
                      estimatedHours: bookingType === "HOURLY" ? estimatedHours : 1,
                      address: String(fd.get("address") || ""),
                      siteLat: userLat ?? null,
                      siteLng: userLng ?? null,
                      issuePhotoUrl: issuePhotoUrl ?? null,
                      notes: String(fd.get("notes") || "").trim() || undefined
                    });
                  }}
                  className="mt-4 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Request Service Appointment
                  </h4>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Your Name *
                      <Input name="customerName" required defaultValue={currentUser?.name || userAddress.recipient || ""} className="mt-1 text-xs" />
                    </label>
                    <label className="block text-xs font-semibold text-gray-700">
                      Phone Number *
                      <Input name="customerPhone" type="tel" required defaultValue={currentUser?.mobile || ""} placeholder="10-digit mobile" className="mt-1 text-xs" />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Service *
                      <select name="serviceCategory" className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-xs">
                        {selectedTechnician.categories.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-gray-700">
                      Preferred Date *
                      <Input name="bookingDate" type="date" required min={getTodayIso()} defaultValue={getTodayIso()} className="mt-1 text-xs" />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Time Slot *
                      <select name="timeSlot" className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-xs">
                        {selectableSlots.map((slot) => (
                          <option key={slot} value={slot}>{slot}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-gray-700">
                      Booking Mode
                      <select
                        value={bookingType}
                        onChange={(e) => setBookingType(e.target.value as TechnicianPricingMode)}
                        className="mt-1 h-10 w-full rounded-md border border-gray-300 bg-white px-2 text-xs"
                      >
                        <option value="VISIT_INSPECTION">Visit / Inspection (₹{selectedTechnician.visitCharge ?? 199})</option>
                        <option value="HOURLY">Hourly (₹{selectedTechnician.chargePerHour}/hr)</option>
                        <option value="DAILY">Full Day (₹{selectedTechnician.chargePerDay}/day)</option>
                        <option value="PROJECT_QUOTE">Site Quote Visit (₹{selectedTechnician.visitCharge ?? 199})</option>
                      </select>
                    </label>
                  </div>

                  {bookingType === "HOURLY" && (
                    <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-gray-700">Estimated Hours</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEstimatedHours((h) => Math.max(1, h - 1))}
                          className="h-8 w-8 rounded-lg border border-gray-300 bg-white font-bold"
                        >
                          −
                        </button>
                        <span className="w-8 text-center font-extrabold tabular-nums">{estimatedHours}h</span>
                        <button
                          type="button"
                          onClick={() => setEstimatedHours((h) => Math.min(24, h + 1))}
                          className="h-8 w-8 rounded-lg border border-gray-300 bg-white font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  <label className="block text-xs font-semibold text-gray-700">
                    Site Address *
                    <Input
                      name="address"
                      required
                      defaultValue={[userAddress.line1, userAddress.city].filter(Boolean).join(", ")}
                      placeholder="House/plot no, street, landmark"
                      className="mt-1 text-xs"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-gray-700">
                    Work Notes / Issue Description
                    <textarea
                      name="notes"
                      rows={2}
                      placeholder="Describe the repair or work needed (materials available, urgency, etc.)"
                      className="mt-1 w-full rounded-md border border-gray-300 p-2 text-xs"
                    />
                  </label>

                  <div>
                    <input ref={issuePhotoRef} type="file" accept="image/*" onChange={onIssuePhotoPick} className="hidden" />
                    <button
                      type="button"
                      onClick={() => issuePhotoRef.current?.click()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-100"
                    >
                      <Camera size={14} /> {issuePhotoUrl ? "Change Site Photo" : "Attach Issue Photo (Optional)"}
                    </button>
                    {photoError && <p className="mt-1 text-[11px] text-red-600">{photoError}</p>}
                    {issuePhotoUrl && <img src={issuePhotoUrl} alt="Site issue" className="mt-2 h-20 rounded-lg border object-cover" />}
                  </div>

                  {/* Live Estimate Summary */}
                  <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs">
                    <span className="font-bold text-gray-700">Estimated Total</span>
                    <span className="text-base font-black text-etukas-red tabular-nums">
                      ₹{liveEstimate.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {bookingMutation.error && (
                    <p className="rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-700">
                      {bookingMutation.error.message}
                    </p>
                  )}

                  <div className="flex gap-2 pt-1">
                    <Button type="button" variant="secondary" onClick={() => setSelectedTechnician(null)} className="min-h-[44px] text-xs">
                      Cancel
                    </Button>
                    <Button type="submit" disabled={bookingMutation.isPending} className="min-h-[44px] flex-1 text-xs font-bold">
                      {bookingMutation.isPending ? "Sending Request..." : "Send Booking Request"}
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      <SiteJobQuoteModal open={quoteModalOpen} onClose={() => setQuoteModalOpen(false)} />
    </div>
  );
}
