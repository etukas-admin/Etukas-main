import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_AD_BANNER_PAGE_KEY,
  type AdBannerPageKey,
  type ProductSortOption,
  type StoreSortOption
} from "@etukas/shared";
import { marketplaceApi } from "../services/api";
import { queryKeys } from "../lib/queryKeys";

/**
 * Reusable Marketplace Hooks with AbortSignal cancellation and consistent query keys.
 */

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.all,
    queryFn: ({ signal }) => marketplaceApi.categories({ signal }),
    staleTime: 10 * 60 * 1000 // Categories are static, keep fresh for 10 minutes
  });
}

export function useProducts(
  params?: {
    category?: string;
    brand?: string;
    storeId?: string;
    city?: string;
    pageSize?: number;
    q?: string;
    sort?: ProductSortOption;
    latitude?: number;
    longitude?: number;
  },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: queryKeys.products.list(params),
    queryFn: ({ signal }) => marketplaceApi.products(params, { signal }),
    enabled: options?.enabled ?? true,
    staleTime: 2 * 60 * 1000 // 2 minutes
  });
}

export function useProduct(
  id?: string,
  params?: { latitude?: number; longitude?: number; city?: string }
) {
  return useQuery({
    queryKey: queryKeys.products.detail(id || "", params),
    queryFn: ({ signal }) => marketplaceApi.productById(id || "", params, { signal }),
    enabled: Boolean(id),
    staleTime: 2 * 60 * 1000
  });
}

export function useStores(params?: {
  city?: string;
  latitude?: number;
  longitude?: number;
  sort?: StoreSortOption;
}) {
  return useQuery({
    queryKey: queryKeys.stores.nearby(params),
    queryFn: ({ signal }) => marketplaceApi.stores(params, { signal }),
    staleTime: 5 * 60 * 1000 // 5 minutes
  });
}

export function useComplementarySuggestions(
  params: {
    sourceCategory?: string;
    sourceCategories?: string[];
    excludeProductIds?: string[];
    cartStoreIds?: string[];
    latitude?: number;
    longitude?: number;
    city?: string;
    limit?: number;
  },
  options?: { enabled?: boolean }
) {
  const hasSource = Boolean(params.sourceCategory || params.sourceCategories?.length);
  return useQuery({
    queryKey: queryKeys.ranking.suggestions(params),
    queryFn: ({ signal }) => marketplaceApi.rankingSuggestions(params, { signal }),
    enabled: (options?.enabled ?? true) && hasSource,
    staleTime: 2 * 60 * 1000
  });
}

export function usePublicBanners() {
  return useQuery({
    queryKey: queryKeys.banners.public(),
    queryFn: ({ signal }) => marketplaceApi.publicBanners({ signal }),
    staleTime: 10 * 60 * 1000 // 10 minutes
  });
}

/**
 * Fetches live ad banners once per page/app load or browser refresh
 * (no background polling, keeping Vercel Hobby function invocations minimal).
 */
export function usePublicAdBanners(pageKey?: AdBannerPageKey) {
  return useQuery({
    queryKey: queryKeys.banners.publicAds(),
    queryFn: ({ signal }) => marketplaceApi.publicAdBanners({ signal }),
    select: pageKey
      ? (banners) =>
          banners.filter(
            (banner) => (banner.pageKey ?? DEFAULT_AD_BANNER_PAGE_KEY) === pageKey
          )
      : undefined,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false
  });
}

export function useSpotlightPromotions(params?: {
  city?: string;
  latitude?: number;
  longitude?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: queryKeys.promotions.spotlight(params),
    queryFn: ({ signal }) => marketplaceApi.spotlightPromotions(params, { signal }),
    staleTime: 60 * 1000 // 1 minute
  });
}
