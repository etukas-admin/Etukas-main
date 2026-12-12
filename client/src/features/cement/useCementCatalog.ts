import { useQuery } from "@tanstack/react-query";
import { marketplaceApi } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import type {
  CementBrandTier,
  CementStageFilter
} from "../../types/cement";

export function useCementBrands(params?: {
  tier?: CementBrandTier | "all";
  stage?: CementStageFilter;
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}) {
  const query = useQuery({
    queryKey: queryKeys.cement.brands(params),
    queryFn: ({ signal }) => marketplaceApi.cementBrands(params, { signal }),
    staleTime: 60_000,
    retry: 1
  });

  const brands = query.data ?? [];

  return {
    ...query,
    brands
  };
}

export function useCementBrandDetail(
  brandSlug?: string,
  params?: {
    city?: string;
    latitude?: number;
    longitude?: number;
  }
) {
  const query = useQuery({
    queryKey: queryKeys.cement.brandDetail(brandSlug || "", params),
    queryFn: ({ signal }) =>
      marketplaceApi.cementBrandBySlug(brandSlug || "", params, { signal }),
    enabled: Boolean(brandSlug),
    staleTime: 60_000,
    retry: 1
  });

  return {
    ...query,
    brand: query.data?.brand ?? null,
    offers: query.data?.offers ?? []
  };
}
