import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { marketplaceApi } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import {
  brandMatchesStageFilter,
  CEMENT_MASTER_BRANDS,
  findMasterCementBrandBySlug,
  type CementBrandCatalogItem,
  type CementBrandTier,
  type CementStageFilter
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

  const fallbackBrands = useMemo<CementBrandCatalogItem[]>(() => {
    const qLower = params?.q?.trim().toLowerCase() ?? "";
    const stage: CementStageFilter = params?.stage ?? "all";
    return CEMENT_MASTER_BRANDS.filter((brand) => {
      if (params?.tier && params.tier !== "all" && brand.tier !== params.tier) {
        return false;
      }
      if (!brandMatchesStageFilter(brand, stage)) {
        return false;
      }
      if (qLower) {
        const hay = `${brand.name} ${brand.manufacturer} ${brand.origin_region} ${brand.available_grades.join(" ")} ${brand.variants.map((v) => v.name).join(" ")}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    }).map((b) => ({
      ...b,
      variants: b.variants.map((v) => ({ ...v })),
      bulk_slabs: b.bulk_slabs.map((s) => ({ ...s })),
      unloading: { ...b.unloading }
    }));
  }, [params?.tier, params?.stage, params?.q]);

  const brands = query.data && query.data.length > 0 ? query.data : fallbackBrands;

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

  const fallbackDetail = useMemo(() => {
    if (!brandSlug) return null;
    const master = findMasterCementBrandBySlug(brandSlug);
    if (!master) return null;
    return {
      brand: {
        ...master,
        variants: master.variants.map((v) => ({ ...v })),
        bulk_slabs: master.bulk_slabs.map((s) => ({ ...s })),
        unloading: { ...master.unloading }
      },
      offers: [] as CementBrandCatalogItem[]
    };
  }, [brandSlug]);

  const detail = query.data ?? fallbackDetail;

  return {
    ...query,
    brand: detail?.brand ?? null,
    offers: detail?.offers ?? []
  };
}
