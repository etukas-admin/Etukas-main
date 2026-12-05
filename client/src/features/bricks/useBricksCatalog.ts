import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { marketplaceApi } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import {
  BRICKS_MASTER_CATALOG,
  findMasterBricksItem,
  type BricksCatalogItem,
  type BricksSubCategory
} from "../../types/bricks";

export function useBricksCatalog(params?: {
  subCategory?: BricksSubCategory | "all";
  q?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}) {
  const query = useQuery({
    queryKey: queryKeys.bricks.catalog(params),
    queryFn: ({ signal }) => marketplaceApi.bricksCatalog(params, { signal }),
    staleTime: 60_000,
    retry: 1
  });

  const fallbackItems = useMemo<BricksCatalogItem[]>(() => {
    const qLower = params?.q?.trim().toLowerCase() ?? "";
    return BRICKS_MASTER_CATALOG.filter((item) => {
      if (
        params?.subCategory &&
        params.subCategory !== "all" &&
        item.sub_category !== params.subCategory
      ) {
        return false;
      }
      if (qLower) {
        const hay = `${item.name} ${item.telugu_subtitle} ${item.origin_or_brand} ${item.origin_region} ${item.is_code} ${item.quick_spec_pill}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    }).map((item) => ({
      ...item,
      variants: item.variants.map((v) => ({ ...v })),
      bulk_slabs: item.bulk_slabs.map((s) => ({ ...s })),
      unloading: { ...item.unloading }
    }));
  }, [params?.subCategory, params?.q]);

  const items = query.data && query.data.length > 0 ? query.data : fallbackItems;

  return {
    ...query,
    items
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

  const fallbackDetail = useMemo(() => {
    if (!categorySlug || !itemSlug) return null;
    const master = findMasterBricksItem(categorySlug, itemSlug);
    if (!master) return null;
    return {
      item: {
        ...master,
        variants: master.variants.map((v) => ({ ...v })),
        bulk_slabs: master.bulk_slabs.map((s) => ({ ...s })),
        unloading: { ...master.unloading }
      },
      offers: [] as BricksCatalogItem[]
    };
  }, [categorySlug, itemSlug]);

  const detail = query.data ?? fallbackDetail;

  return {
    ...query,
    item: detail?.item ?? null,
    offers: detail?.offers ?? []
  };
}
