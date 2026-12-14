import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpDown,
  Bath,
  Car,
  ChefHat,
  ChevronDown,
  Footprints,
  Layers,
  LayoutGrid,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  X
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { marketplaceApi } from "../../../services/api";
import {
  TILES_MARBLES_CATEGORY_SLUG,
  TILE_MARBLE_BRAND_PRESETS,
  TILE_MARBLE_QUICK_FINISH_FILTERS,
  TILE_MARBLE_ROOM_FILTERS,
  TILE_MARBLE_SIZE_FILTERS,
  matchesTileMarbleFilters,
  type TileMarbleProductMode,
  type TileMarbleRoomFilterId
} from "../../../types/tilesMarbles";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import { cn } from "../../../lib/utils";
import { TileMarbleProductCard } from "../components/TileMarbleProductCard";
import { TilesMarblesPageBanners } from "../../banners";

type ModeTab = "ALL" | TileMarbleProductMode;
type FacetDrawer = "size" | "finish" | "brand" | "sort" | null;
type SortOption = "nearest" | "price_asc" | "price_desc";

function RoomIcon({ id }: { id: TileMarbleRoomFilterId }) {
  switch (id) {
    case "Floor":
      return <LayoutGrid size={13} />;
    case "Bathroom":
      return <Bath size={13} />;
    case "Kitchen":
      return <ChefHat size={13} />;
    case "Wall":
      return <Square size={13} />;
    case "Parking":
      return <Car size={13} />;
    case "Stairs":
      return <Footprints size={13} />;
    default:
      return <Layers size={13} />;
  }
}

const SORT_LABELS: Record<SortOption, string> = {
  nearest: "Nearest First",
  price_asc: "Price: Low to High",
  price_desc: "Price: High to Low"
};

export function TilesMarblesHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get("mode")?.toUpperCase();
  const [selectedMode, setSelectedMode] = useState<ModeTab>(
    initialMode === "TILE" || initialMode === "MARBLE" ? initialMode : "ALL"
  );
  const [selectedRoom, setSelectedRoom] = useState<TileMarbleRoomFilterId>(
    (searchParams.get("room") as TileMarbleRoomFilterId) || "All"
  );
  const [selectedSize, setSelectedSize] = useState<string>(
    searchParams.get("size") || "all"
  );
  const [selectedFinish, setSelectedFinish] = useState<string>(
    searchParams.get("finish") || "all"
  );
  const [selectedBrand, setSelectedBrand] = useState<string>(
    searchParams.get("brand") || "all"
  );
  const [sortBy, setSortBy] = useState<SortOption>("nearest");
  const [openFacet, setOpenFacet] = useState<FacetDrawer>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);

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

  const updateMode = (mode: ModeTab) => {
    setSelectedMode(mode);
    const next = new URLSearchParams(searchParams);
    if (mode === "ALL") next.delete("mode");
    else next.set("mode", mode);
    setSearchParams(next, { replace: true });
  };

  const cityParam = activeAddress?.city || activeAddress?.district;

  const tilesQuery = useQuery({
    queryKey: [
      "tiles-marbles-products",
      cityParam ?? "",
      activeAddress?.latitude ?? null,
      activeAddress?.longitude ?? null
    ],
    queryFn: ({ signal }) =>
      marketplaceApi.productsWithMeta(
        {
          category: TILES_MARBLES_CATEGORY_SLUG,
          city: cityParam,
          latitude: activeAddress?.latitude,
          longitude: activeAddress?.longitude,
          pageSize: 50
        },
        { signal }
      )
  });

  const allItems = tilesQuery.data?.data ?? [];

  const modeCounts = useMemo(() => {
    let tiles = 0;
    let marbles = 0;
    for (const item of allItems) {
      if (item.product.tileMarbleMetadata?.productMode === "MARBLE") marbles += 1;
      else tiles += 1;
    }
    return { all: allItems.length, tiles, marbles };
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const matched = allItems.filter((item) => {
      const meta = item.product.tileMarbleMetadata ?? null;
      const text = `${item.product.name} ${item.product.description} ${
        item.product.brand || ""
      } ${item.store.name} ${item.store.city} ${meta?.lotNumber || ""}`;
      return matchesTileMarbleFilters(meta, text, {
        productMode: selectedMode,
        roomUse: selectedRoom,
        sizeFt: selectedSize,
        finish: selectedFinish,
        brand: selectedBrand,
        q: searchQuery
      });
    });

    if (sortBy === "price_asc") {
      return [...matched].sort(
        (a, b) =>
          (a.product.tileMarbleMetadata?.pricePerSqFt ?? a.priceMinor / 100) -
          (b.product.tileMarbleMetadata?.pricePerSqFt ?? b.priceMinor / 100)
      );
    }
    if (sortBy === "price_desc") {
      return [...matched].sort(
        (a, b) =>
          (b.product.tileMarbleMetadata?.pricePerSqFt ?? b.priceMinor / 100) -
          (a.product.tileMarbleMetadata?.pricePerSqFt ?? a.priceMinor / 100)
      );
    }
    return matched;
  }, [
    allItems,
    selectedMode,
    selectedRoom,
    selectedSize,
    selectedFinish,
    selectedBrand,
    searchQuery,
    sortBy
  ]);

  const hasActiveFilters =
    selectedMode !== "ALL" ||
    selectedRoom !== "All" ||
    selectedSize !== "all" ||
    selectedFinish !== "all" ||
    selectedBrand !== "all" ||
    sortBy !== "nearest" ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    updateMode("ALL");
    setSelectedRoom("All");
    setSelectedSize("all");
    setSelectedFinish("all");
    setSelectedBrand("all");
    setSortBy("nearest");
    setSearchQuery("");
    setOpenFacet(null);
  };

  const selectedSizeLabel =
    TILE_MARBLE_SIZE_FILTERS.find((s) => s.id === selectedSize)?.label ??
    selectedSize;

  return (
    <main className="min-h-screen bg-gray-50/60 pb-20 md:pb-12">
      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-4 pb-6 lg:px-6">
        <TilesMarblesPageBanners />
        {/* Verified Partner Listings & Location Strip (Bricks / Cement Style) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Tiles &amp; Marbles
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-bold text-gray-700 shadow-2xs">
              <MapPin size={12} className="text-etukas-red" /> {deliveryLabel}
            </span>
          </div>
          <Link
            to="/location"
            className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-white px-3 py-1 text-[11px] font-extrabold text-gray-800 hover:border-etukas-red hover:text-etukas-red"
          >
            Change Location
          </Link>
        </div>

        {/* Clean, Compact Filter Card (CementHubPage / BricksHubPage Style) */}
        <div className="space-y-3 rounded-2xl border border-gray-200/90 bg-white p-3.5 shadow-xs sm:p-4">
          {/* Top Row: Segmented Mode Toggle + Search */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div
              role="tablist"
              aria-label="Tiles or Marbles Mode"
              className="inline-flex w-full overflow-x-auto rounded-xl bg-gray-100 p-1 md:w-auto"
            >
              {(
                [
                  { id: "ALL", label: "All", count: modeCounts.all },
                  { id: "TILE", label: "Tiles", count: modeCounts.tiles },
                  { id: "MARBLE", label: "Marbles", count: modeCounts.marbles }
                ] as const
              ).map((tab) => {
                const active = selectedMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => updateMode(tab.id)}
                    className={cn(
                      "flex-1 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-extrabold transition-all md:flex-none",
                      active
                        ? "bg-white text-etukas-red shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    {tab.label}
                    {allItems.length > 0 ? (
                      <span
                        className={cn(
                          "ml-1 text-[10px] font-bold",
                          active ? "text-etukas-red/80" : "text-gray-400"
                        )}
                      >
                        ({tab.count})
                      </span>
                    ) : null}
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
                placeholder="Search design, Kajaria, marble lot..."
                className="h-9 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 text-xs font-semibold text-etukas-black outline-none transition focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
                >
                  <X size={13} />
                </button>
              ) : null}
            </div>
          </div>

          {/* Room / Application Quick Pills */}
          <div className="border-t border-gray-100 pt-2.5">
            <div
              role="group"
              aria-label="Filter by room"
              className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
            >
              {TILE_MARBLE_ROOM_FILTERS.map((room) => {
                const active = selectedRoom === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoom(room.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-extrabold transition-all",
                      active
                        ? "border-etukas-red bg-etukas-red text-white shadow-xs"
                        : "border-gray-200 bg-gray-50 text-gray-700 hover:border-etukas-red/40 hover:text-etukas-red"
                    )}
                  >
                    <RoomIcon id={room.id} />
                    <span>{room.id === "All" ? "All Rooms" : room.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Facet Trigger Bar (Size, Finish, Brand, Sort) */}
          <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-gray-400">
              <SlidersHorizontal size={12} /> Filters:
            </span>

            {/* Size Trigger */}
            <button
              type="button"
              onClick={() => setOpenFacet((prev) => (prev === "size" ? null : "size"))}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition",
                selectedSize !== "all" || openFacet === "size"
                  ? "border-etukas-red bg-etukas-pink text-etukas-red"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
              )}
            >
              <span>{selectedSize !== "all" ? `Size: ${selectedSizeLabel}` : "Size"}</span>
              {selectedSize !== "all" ? (
                <X
                  size={12}
                  className="ml-0.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedSize("all");
                  }}
                />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>

            {/* Finish Trigger */}
            <button
              type="button"
              onClick={() => setOpenFacet((prev) => (prev === "finish" ? null : "finish"))}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition",
                selectedFinish !== "all" || openFacet === "finish"
                  ? "border-etukas-red bg-etukas-pink text-etukas-red"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
              )}
            >
              <span>{selectedFinish !== "all" ? `Finish: ${selectedFinish}` : "Finish"}</span>
              {selectedFinish !== "all" ? (
                <X
                  size={12}
                  className="ml-0.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFinish("all");
                  }}
                />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>

            {/* Brand Trigger */}
            <button
              type="button"
              onClick={() => setOpenFacet((prev) => (prev === "brand" ? null : "brand"))}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition",
                selectedBrand !== "all" || openFacet === "brand"
                  ? "border-etukas-red bg-etukas-pink text-etukas-red"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
              )}
            >
              <span>{selectedBrand !== "all" ? selectedBrand : "Brand"}</span>
              {selectedBrand !== "all" ? (
                <X
                  size={12}
                  className="ml-0.5"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedBrand("all");
                  }}
                />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>

            {/* Sort Trigger */}
            <button
              type="button"
              onClick={() => setOpenFacet((prev) => (prev === "sort" ? null : "sort"))}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold transition",
                sortBy !== "nearest" || openFacet === "sort"
                  ? "border-etukas-black bg-etukas-black text-white"
                  : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
              )}
            >
              <ArrowUpDown size={11} />
              <span>{sortBy === "nearest" ? "Sort" : SORT_LABELS[sortBy]}</span>
            </button>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto text-xs font-extrabold text-etukas-red hover:underline"
              >
                Clear all
              </button>
            ) : null}
          </div>

          {/* Expandable Inline Chip Tray for Selected Facet */}
          {openFacet ? (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-gray-100 bg-gray-50/90 p-2.5">
              {openFacet === "size"
                ? TILE_MARBLE_SIZE_FILTERS.map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => {
                        setSelectedSize(sz.id);
                        setOpenFacet(null);
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-bold transition",
                        selectedSize === sz.id
                          ? "border-etukas-red bg-etukas-red text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                      )}
                    >
                      {sz.label}
                    </button>
                  ))
                : null}

              {openFacet === "finish"
                ? TILE_MARBLE_QUICK_FINISH_FILTERS.map((fin) => (
                    <button
                      key={fin.id}
                      type="button"
                      onClick={() => {
                        setSelectedFinish(fin.id);
                        setOpenFacet(null);
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-bold transition",
                        selectedFinish === fin.id
                          ? "border-etukas-red bg-etukas-red text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                      )}
                    >
                      {fin.label}
                    </button>
                  ))
                : null}

              {openFacet === "brand" ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBrand("all");
                      setOpenFacet(null);
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-bold transition",
                      selectedBrand === "all"
                        ? "border-etukas-red bg-etukas-red text-white"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                    )}
                  >
                    All Brands
                  </button>
                  {TILE_MARBLE_BRAND_PRESETS.map((brand) => (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => {
                        setSelectedBrand(brand);
                        setOpenFacet(null);
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-bold transition",
                        selectedBrand === brand
                          ? "border-etukas-red bg-etukas-red text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                      )}
                    >
                      {brand}
                    </button>
                  ))}
                </>
              ) : null}

              {openFacet === "sort"
                ? (["nearest", "price_asc", "price_desc"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSortBy(opt);
                        setOpenFacet(null);
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-bold transition",
                        sortBy === opt
                          ? "border-etukas-black bg-etukas-black text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                      )}
                    >
                      {SORT_LABELS[opt]}
                    </button>
                  ))
                : null}
            </div>
          ) : null}
        </div>

        {/* Results Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <p>
            Showing <strong className="text-etukas-black">{filteredItems.length}</strong>{" "}
            {filteredItems.length === 1 ? "listing" : "listings"} near{" "}
            <strong className="text-etukas-black">{activeAddress.city || "you"}</strong>
          </p>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck size={13} /> Direct Showroom &amp; Stockyard Dispatch
          </span>
        </div>

        {/* 2-Col Mobile -> 3-Col Tablet -> 4-Col Desktop Grid */}
        {tilesQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-gray-100 bg-white p-3 shadow-sm"
              >
                <Skeleton className="aspect-square w-full rounded-lg" />
                <Skeleton className="mt-3 h-4 w-3/4" />
                <Skeleton className="mt-2 h-3 w-1/2" />
                <Skeleton className="mt-4 h-9 w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <p className="text-sm font-black text-gray-900">
              No tiles or marble lots match this filter nearby.
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Try clearing a filter or changing your delivery location.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl bg-etukas-red px-4 py-2 text-xs font-black text-white hover:bg-red-700"
                >
                  Show All {allItems.length} Listings
                </button>
              ) : null}
              <Link
                to="/location"
                className="inline-flex items-center rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-extrabold text-gray-800 hover:border-etukas-red"
              >
                Change Delivery Location
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {filteredItems.map((item) => (
              <TileMarbleProductCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
