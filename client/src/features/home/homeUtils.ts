import type { StoreProduct } from "../../services/api";

export type SupplyCategoryTab = {
  slug: string;
  label: string;
  count: number;
};

const FAST_MOVING_CATEGORY_SLUGS = new Set([
  "cement",
  "steel-iron-bars",
  "bricks-blocks",
  "sand-aggregates",
  "stones-aggregates"
]);

/**
 * Formats a distance in km cleanly without showing awkward "0 km away" labels.
 */
export function formatDistanceLabel(
  distanceKm?: number | null,
  fallback?: string | null,
  suffix = "away"
): string {
  if (distanceKm != null && Number.isFinite(distanceKm)) {
    if (distanceKm < 0.5) {
      return "Nearby";
    }
    const rounded = Number(distanceKm.toFixed(1));
    return suffix ? `${rounded} km ${suffix}` : `${rounded} km`;
  }
  return fallback?.trim() || "Local delivery";
}

/**
 * Prioritizes fast-moving construction materials and discounted deals for the top carousel,
 * falling back to all local products when none match those categories.
 */
export function filterFlashDealProducts(
  products?: readonly StoreProduct[]
): StoreProduct[] {
  const list = products ? [...products] : [];
  if (list.length === 0) {
    return [];
  }

  const prioritized = list.filter((item) => {
    const slug = item.product.category?.slug;
    return Boolean(
      (slug && FAST_MOVING_CATEGORY_SLUGS.has(slug)) ||
        (item.discountMinor && item.discountMinor > 0)
    );
  });

  return prioritized.length > 0 ? prioritized : list;
}

/**
 * Builds dynamic category filter tabs from the live local products list,
 * starting with "All Supplies" followed by each populated category sorted by count.
 */
export function buildBuildingSupplyTabs(
  products?: readonly StoreProduct[]
): SupplyCategoryTab[] {
  const list = products ?? [];
  const countsBySlug = new Map<string, { label: string; count: number }>();

  for (const item of list) {
    const slug = item.product.category?.slug?.trim();
    const name = item.product.category?.name?.trim();
    if (!slug || !name) continue;
    const existing = countsBySlug.get(slug);
    if (existing) {
      existing.count += 1;
    } else {
      countsBySlug.set(slug, { label: name, count: 1 });
    }
  }

  const categoryTabs: SupplyCategoryTab[] = Array.from(countsBySlug.entries())
    .map(([slug, meta]) => ({ slug, label: meta.label, count: meta.count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label);
    });

  return [{ slug: "all", label: "All Supplies", count: list.length }, ...categoryTabs];
}

/**
 * Returns every local supply when `selectedCategory === "all"`, or strictly filters
 * by category slug without leaking unrelated products into empty category tabs.
 */
export function filterBuildingSupplies(
  products: readonly StoreProduct[] | undefined,
  selectedCategory: string
): StoreProduct[] {
  const list = products ? [...products] : [];
  if (list.length === 0) {
    return [];
  }
  if (!selectedCategory || selectedCategory === "all") {
    return list;
  }
  return list.filter((item) => item.product.category?.slug === selectedCategory);
}
