import { useState } from "react";
import { MapPin, ShieldCheck, Filter } from "lucide-react";
import { Link } from "react-router-dom";
import { StoreProduct } from "../../services/api";
import { Skeleton } from "../../components/ui/Skeleton";
import { MarketplaceProductCard } from "../../components/products/MarketplaceProductCard";

interface BuildingSuppliesGridProps {
  products?: StoreProduct[];
  isLoading?: boolean;
  locationCity?: string;
  onProductSelect?: (product: StoreProduct) => void;
}

const CATEGORY_TABS = [
  { label: "All Supplies", slug: "all" },
  { label: "Tiles & Flooring", slug: "tiles-flooring" },
  { label: "Paints & Finishes", slug: "paints" },
  { label: "Plumbing & Sanitary", slug: "plumbing" },
  { label: "Electrical", slug: "electrical-materials" }
] as const;

export function BuildingSuppliesGrid({ products, isLoading, locationCity, onProductSelect }: BuildingSuppliesGridProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Filter supplies for structured discovery (Tiles, Paints, Plumbing, Electrical, etc.)
  const heavySupplies = products?.filter((item) => {
    const slug = item.product.category?.slug;
    if (selectedCategory === "all") {
      return (
        slug === "tiles-flooring" ||
        slug === "paints" ||
        slug === "plumbing" ||
        slug === "electrical-materials" ||
        slug === "construction-machinery" ||
        slug === "bricks-blocks"
      );
    }
    return slug === selectedCategory;
  }) ?? [];

  // Fallback to general products if specific category filter is empty
  const displayItems = heavySupplies.length > 0 ? heavySupplies : (products ?? []);

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
      {/* Section Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide text-blue-700">
              <ShieldCheck size={12} /> VERIFIED LOCAL SUPPLIERS
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500">
              <MapPin size={11} className="text-etukas-red" />
              {locationCity || "Local"} &amp; surrounding yards
            </span>
          </div>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl">
            Heavy &amp; General Building Supplies
          </h2>
          <p className="mt-1 text-xs text-gray-600 sm:text-sm">
            Tiles, bathroom fittings, paints, and plumbing materials from authorized regional dealers
          </p>
        </div>

        <Link
          to="/products"
          className="text-xs font-bold text-etukas-red hover:underline sm:text-sm self-start md:self-auto"
        >
          View complete catalog &rarr;
        </Link>
      </div>

      {/* Category Filter Tabs */}
      <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2 pt-1 no-scrollbar">
        <Filter size={14} className="shrink-0 text-gray-400" />
        {CATEGORY_TABS.map((tab) => {
          const isActive = selectedCategory === tab.slug;
          return (
            <button
              key={tab.slug}
              type="button"
              onClick={() => setSelectedCategory(tab.slug)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-200 ${
                isActive
                  ? "bg-etukas-black text-white shadow-sm"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-gray-900"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Multi-Column Grid (2-col mobile -> 3-col tablet -> 4-col desktop) */}
      {!isLoading && displayItems.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-gray-200 bg-gray-50/80 p-8 text-center">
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
        <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 lg:gap-5">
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
