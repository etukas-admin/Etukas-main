import {
  Boxes,
  Building2,
  Grid3X3,
  Home,
  Info,
  Package,
  ShoppingCart,
  Store,
  Wrench,
  type LucideIcon
} from "lucide-react";

export const CART_BADGE_MAX = 99;

/** Formats cart badge counts consistently across header and mobile bottom navigation. */
export function formatCartCount(count: number): string {
  return count > CART_BADGE_MAX ? `${CART_BADGE_MAX}+` : String(count);
}

export const DEFAULT_SEARCH_PLACEHOLDER = "Search cement, bricks, steel, tiles...";

/** Returns a contextual search placeholder when browsing inside a specific category. */
export function getSearchPlaceholder(activeCategoryName?: string | null): string {
  return activeCategoryName ? `Search in ${activeCategoryName}...` : DEFAULT_SEARCH_PLACEHOLDER;
}

export type NavItemConfig = {
  label: string;
  href: string;
  icon: LucideIcon;
};

/** Primary customer navigation shared across desktop secondary header and mobile drawer. */
export const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  { label: "Home", href: "/", icon: Home },
  { label: "Products", href: "/products", icon: Package },
  { label: "Categories", href: "/categories", icon: Grid3X3 },
  { label: "Stores", href: "/stores", icon: Store },
  { label: "Rentals", href: "/rentals", icon: Wrench },
  { label: "Real Estate", href: "/real-estate", icon: Building2 },
  { label: "Designs", href: "/designs", icon: Boxes }
];

export const MOBILE_DRAWER_EXTRA_ITEMS: readonly NavItemConfig[] = [
  { label: "About Us", href: "/about", icon: Info },
  { label: "Cart", href: "/cart", icon: ShoppingCart }
];

export const MOBILE_NAV_ITEMS: readonly NavItemConfig[] = [
  ...PRIMARY_NAV_ITEMS,
  ...MOBILE_DRAWER_EXTRA_ITEMS
];
