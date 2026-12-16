import { useEffect, useMemo, useState } from "react";
import { MapPin, ShieldCheck, Filter } from "lucide-react";
import { Link } from "react-router-dom";
import { StoreProduct } from "../../services/api";
import { Skeleton } from "../../components/ui/Skeleton";
import { MarketplaceProductCard } from "../../components/products/MarketplaceProductCard";
import { buildBuildingSupplyTabs, filterBuildingSupplies } from "./homeUtils";

interface BuildingSuppliesGridProps {
  products?: StoreProduct[];
  isLoading?: boolean;
  locationCity?: string;
  onProductSelect?: (product: StoreProduct) => void;
}

export function BuildingSuppliesGrid({ products, isLoading, locationCity, onProductSelect }: BuildingSuppliesGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const categoryTabs = useMemo(() => buildBuildingSupplyTabs(products), [products]);

  useEffect(() => {
    if (
      selectedCategory !== "all" &&
      !categoryTabs.some((tab) => tab.slug === selectedCategory)
    ) {
      setSelectedCategory("all");
    }
  }, [categoryTabs, selectedCategory]);

  const displayItems = useMemo(
    () => filterBuildingSupplies(products, selectedCategory),
    [products, selectedCategory]
  );

  return (
    <section className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6 lg:px-6">
      {/* Section Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-blue-700">
              <ShieldCheck size={11} /> VERIFIED SUPPLIERS
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500">
              <MapPin size={11} className="shrink-0 text-etukas-red" />
              <span className="truncate">{locationCity || "Local"} &amp; nearby yards</span>
            </span>
          </div>
          <h2 className="mt-1.5 text-[15px] font-bold tracking-tight text-gray-900 sm:text-lg">
            Heavy &amp; General Building Supplies
          </h2>
          <p className="mt-0.5 text-[11px] text-gray-500 sm:text-xs">
            Cement, bricks, steel, sand, tiles &amp; more from verified local yards
          </p>
        </div>

        <Link
          to="/products"
          className="shrink-0 whitespace-nowrap pt-1 text-xs font-semibold text-etukas-red hover:underline"
        >
          View all &rarr;
        </Link>
      </div>

      {/* Category Filter Tabs */}
      {categoryTabs.length > 1 && (
        <div className="no-scrollbar mt-3.5 flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5">
          <Filter size={13} className="shrink-0 text-gray-400" />
          {categoryTabs.map((tab) => {
            const isActive = selectedCategory === tab.slug;
            return (
              <button
                key={tab.slug}
                type="button"
                onClick={() => setSelectedCategory(tab.slug)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? "bg-etukas-black text-white shadow-xs"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-gray-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                    isActive ? "bg-white/20 text-white" : "bg-white text-gray-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Multi-Column Grid (2-col mobile -> 3-col tablet -> 4-col desktop) */}
      {!isLoading && displayItems.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-gray-200 bg-gray-50/80 p-8 text-center">
          <p className="text-sm font-bold text-gray-800">
            No building supplies currently deliver to {locationCity || "your selected area"}.
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Sellers configure a delivery radius per product. Change your delivery site to browse nearby yards.
          </p>
          <Link
            to="/location"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700"
          >
            <MapPin size={13} /> Change Delivery Location
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
          {isLoading
            ? Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={index}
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
              ))
            : displayItems.map((item) => (
                <MarketplaceProductCard
                  key={item.id}
                  item={item}
                  onSelect={onProductSelect}
                />
              ))}
        </div>
      )}
    </section>
  );
}
