import { useQuery } from "@tanstack/react-query";
import { marketplaceApi } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import type { BricksSubCategory } from "../../types/bricks";

export function useBricksCatalog(params?: {
  subCategory?: BricksSubCategory | "all";
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}) {
  const query = useQuery({
    queryKey: queryKeys.bricks.catalog(params),
    queryFn: ({ signal }) => marketplaceApi.bricksCatalogWithMeta(params, { signal }),
    staleTime: 60_000,
    retry: 1
  });

  return {
    ...query,
    items: query.data?.items ?? [],
    appliedRadiusKm: query.data?.meta?.appliedRadiusKm ?? null,
    radiusExpanded: Boolean(query.data?.meta?.radiusExpanded),
    includesLongRangeManufacturers: Boolean(
      query.data?.meta?.includesLongRangeManufacturers
    )
  };
}

export function useBricksItemDetail(
  categorySlug?: string,
  itemSlug?: string,
  params?: {
    city?: string;
    latitude?: number;
    longitude?: number;
  }
) {
  const query = useQuery({
    queryKey: queryKeys.bricks.itemDetail(categorySlug || "", itemSlug || "", params),
    queryFn: ({ signal }) =>
      marketplaceApi.bricksItemBySlug(categorySlug || "", itemSlug || "", params, {
        signal
      }),
    enabled: Boolean(categorySlug && itemSlug),
    staleTime: 60_000,
    retry: 1
  });

  return {
    ...query,
    item: query.data?.item ?? null,
    offers: query.data?.offers ?? []
  };
}
