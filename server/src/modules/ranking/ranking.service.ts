import {
  resolveRankingPresetKey,
  type CampaignPlacement,
  type ProductRankingMeta,
  type ProductSortOption,
  type StoreSortOption
} from "@etukas/shared";
import {
  applyDiversityAndTieBreak,
  computePeerStatsMap,
  computeProductOrganicScore,
  computeSellerOrganicScore,
  emptySellerMetrics,
  estimateListingLandedPriceMinor,
  interleavePromotedListings,
  type PromotedCandidateInput,
  type RankableListingInput,
  type ScoredProduct
} from "./ranking.math.js";
import {
  loadActiveCampaignsForPlacement,
  loadListingOrders30dMap,
  loadRankingWeightsMap,
  loadSellerMetricsMap
} from "./seller-metrics.service.js";

/**
 * Layer 1 Hard Eligibility Filter (in-memory safeguard mirroring PostgreSQL WHERE):
 * Excludes out-of-stock, zero/negative price, inactive, unverified, suspended, or undeliverable items.
 */
export function isListingEligible<T extends RankableListingInput & { isDeliverable?: boolean }>(
  item: T
): boolean {
  if (item.isDeliverable === false) return false;
  if (item.isActive === false) return false;
  if (item.stockQuantity !== undefined && item.stockQuantity !== null && item.stockQuantity <= 0) {
    return false;
  }
  if (Number(item.priceMinor ?? 0) <= 0) return false;
  if (item.store?.isActive === false) return false;
  const prof = item.store?.sellerProfile;
  if (prof?.verificationStatus && prof.verificationStatus !== "APPROVED") return false;
  if (prof?.isSuspended) return false;
  return true;
}

export async function rankProductListings<
  T extends RankableListingInput & { isDeliverable?: boolean }
>(
  candidates: readonly T[],
  options: {
    sort?: ProductSortOption;
    categorySlug?: string | null;
    searchQuery?: string | null;
    page?: number;
    pageSize?: number;
    now?: Date;
    skipPromotions?: boolean;
  } = {}
): Promise<Array<T & { ranking: ProductRankingMeta }>> {
  const now = options.now ?? new Date();
  const sort = options.sort ?? "recommended";
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.max(1, options.pageSize ?? 24);

  // Layer 1: Hard Eligibility Filter
  const eligible = candidates.filter(isListingEligible);
  if (eligible.length === 0) return [];

  const storeIds = Array.from(new Set(eligible.map((item) => item.storeId).filter(Boolean)));
  const productIds = Array.from(new Set(eligible.map((item) => item.id).filter(Boolean)));

  const placement: CampaignPlacement = options.searchQuery ? "search" : "category";
  const [sellerMetricsMap, weightsMap, listingOrdersMap, activeCampaigns] = await Promise.all([
    loadSellerMetricsMap(storeIds),
    loadRankingWeightsMap(),
    loadListingOrders30dMap(productIds),
    options.skipPromotions
      ? Promise.resolve([])
      : loadActiveCampaignsForPlacement(placement, options.categorySlug, now)
  ]);

  const defaultPresetKey = resolveRankingPresetKey(options.categorySlug);
  const precomputed = eligible.map((item) => {
    const landed = estimateListingLandedPriceMinor(item, item.distanceKm);
    const orders30d = listingOrdersMap.get(item.id) ?? 0;
    return {
      item: { ...item, listingOrders30d: orders30d },
      landedPricePerUnitMinor: landed.landedPricePerUnitMinor,
      estimatedDeliveryFeeMinor: landed.estimatedDeliveryFeeMinor,
      orders30d
    };
  });

  const peerStatsMap = computePeerStatsMap(precomputed, defaultPresetKey);

  // Layer 2: Organic Composite Scoring (0-100)
  const scored: ScoredProduct<T>[] = precomputed.map((entry) => {
    const itemCat = entry.item.product?.category?.slug ?? options.categorySlug;
    const presetKey = resolveRankingPresetKey(itemCat);
    const preset = weightsMap.get(presetKey) ?? weightsMap.get("branded")!;
    const peerKey =
      presetKey === "branded"
        ? `${(itemCat ?? "general").trim().toLowerCase()}::${(entry.item.product?.brand ?? "").trim().toLowerCase()}`
        : (itemCat ?? "general").trim().toLowerCase();

    const peerStats =
      peerStatsMap.get(peerKey) ??
      Array.from(peerStatsMap.values())[0] ?? {
        minLandedMinor: entry.landedPricePerUnitMinor,
        p90LandedMinor: entry.landedPricePerUnitMinor,
        peerCount: 1,
        maxLogVelocity: Math.log(6)
      };

    const sellerMetrics =
      sellerMetricsMap.get(entry.item.storeId) ?? emptySellerMetrics(entry.item.storeId);

    return computeProductOrganicScore({
      item: entry.item,
      landedPricePerUnitMinor: entry.landedPricePerUnitMinor,
      estimatedDeliveryFeeMinor: entry.estimatedDeliveryFeeMinor,
      peerStats,
      sellerMetrics,
      preset,
      now
    });
  });

  // Non-recommended explicit user sorts remain pure (no paid interleaving)
  if (sort === "price_asc" || sort === "price_desc" || sort === "nearest" || sort === "top_rated" || sort === "newest") {
    const sortedExplicit = [...scored].sort((a, b) => {
      if (sort === "price_asc") {
        if (a.landedPricePerUnitMinor !== b.landedPricePerUnitMinor) {
          return a.landedPricePerUnitMinor - b.landedPricePerUnitMinor;
        }
      } else if (sort === "price_desc") {
        if (a.landedPricePerUnitMinor !== b.landedPricePerUnitMinor) {
          return b.landedPricePerUnitMinor - a.landedPricePerUnitMinor;
        }
      } else if (sort === "nearest") {
        const dA = a.item.distanceKm ?? Number.POSITIVE_INFINITY;
        const dB = b.item.distanceKm ?? Number.POSITIVE_INFINITY;
        if (dA !== dB) return dA - dB;
      } else if (sort === "top_rated") {
        const rA = a.verifiedRating ?? 0;
        const rB = b.verifiedRating ?? 0;
        if (rA !== rB) return rB - rA;
        if (a.reviewsCount !== b.reviewsCount) return b.reviewsCount - a.reviewsCount;
      } else if (sort === "newest") {
        const tA = new Date(a.item.createdAt ?? a.item.updatedAt ?? 0).getTime() || 0;
        const tB = new Date(b.item.createdAt ?? b.item.updatedAt ?? 0).getTime() || 0;
        if (tA !== tB) return tB - tA;
      }
      return b.organicScore - a.organicScore;
    });

    return sortedExplicit.map((s) => ({
      ...s.item,
      ranking: {
        isPromoted: false,
        promotionBadge: null,
        campaignId: null,
        estimatedLandedPriceMinor: s.landedPricePerUnitMinor,
        estimatedDeliveryFeeMinor: s.estimatedDeliveryFeeMinor,
        verifiedRating: s.verifiedRating,
        reviewsCount: s.reviewsCount,
        rateFreshnessLabel: s.rateFreshnessLabel,
        isFreshRate: s.isFreshRate
      }
    }));
  }

  // Layer 3: Diversity Re-Ranking + Hybrid Promoted Interleaving
  const diversifiedOrganic = applyDiversityAndTieBreak(scored, 2);

  const scoredById = new Map(diversifiedOrganic.map((s) => [s.item.id, s]));
  const promoCandidates: PromotedCandidateInput<T>[] = [];

  for (const camp of activeCampaigns) {
    if (camp.storeProductId) {
      const sp = scoredById.get(camp.storeProductId);
      if (sp) {
        promoCandidates.push({
          campaignId: camp.id,
          storeProductId: sp.item.id,
          sellerProfileId: camp.sellerProfileId,
          storeId: camp.storeId,
          tier: camp.tier,
          badgeLabel: camp.badgeLabel,
          targetRadiusKm: camp.targetRadiusKm,
          startsAt: camp.startsAt,
          endsAt: camp.endsAt,
          subscriptionStatus: camp.subscriptionStatus,
          subscriptionStartsAt: camp.subscriptionStartsAt,
          subscriptionEndsAt: camp.subscriptionEndsAt,
          campaignStatus: camp.status,
          scoredProduct: sp
        });
      }
    } else {
      // Store-wide campaign for this category: pick the seller's highest organic scoring product
      const storeTop = diversifiedOrganic.find((s) => s.item.storeId === camp.storeId);
      if (storeTop) {
        promoCandidates.push({
          campaignId: camp.id,
          storeProductId: storeTop.item.id,
          sellerProfileId: camp.sellerProfileId,
          storeId: camp.storeId,
          tier: camp.tier,
          badgeLabel: camp.badgeLabel,
          targetRadiusKm: camp.targetRadiusKm,
          startsAt: camp.startsAt,
          endsAt: camp.endsAt,
          subscriptionStatus: camp.subscriptionStatus,
          subscriptionStartsAt: camp.subscriptionStartsAt,
          subscriptionEndsAt: camp.subscriptionEndsAt,
          campaignStatus: camp.status,
          scoredProduct: storeTop
        });
      }
    }
  }

  const finalFeed = interleavePromotedListings(diversifiedOrganic, promoCandidates, {
    page,
    pageSize,
    sellerMetricsMap,
    now
  });

  return finalFeed.map((entry) => ({
    ...entry.item,
    ranking: {
      isPromoted: entry.isPromoted,
      promotionBadge: entry.promotionBadge,
      campaignId: entry.campaignId,
      estimatedLandedPriceMinor: entry.landedPricePerUnitMinor,
      estimatedDeliveryFeeMinor: entry.estimatedDeliveryFeeMinor,
      verifiedRating: entry.verifiedRating,
      reviewsCount: entry.reviewsCount,
      rateFreshnessLabel: entry.rateFreshnessLabel,
      isFreshRate: entry.isFreshRate
    }
  }));
}

export async function rankNearbyStores<
  T extends {
    id: string;
    sellerProfileId?: string;
    distanceKm: number | null;
    sellerProfile?: {
      verificationStatus?: string | null;
      verifiedAt?: Date | string | null;
      isSuspended?: boolean | null;
      fraudFlagged?: boolean | null;
    } | null;
  }
>(
  stores: readonly T[],
  options: { sort?: StoreSortOption; now?: Date } = {}
): Promise<
  Array<
    T & {
      ranking: {
        isFeatured: boolean;
        verifiedRating: number | null;
        reviewsCount: number;
        onTimeRatePct: number | null;
        organicScore: number;
      };
    }
  >
> {
  const now = options.now ?? new Date();
  const sort = options.sort ?? "recommended";
  const storeIds = stores.map((s) => s.id);
  const [metricsMap, storeCampaigns] = await Promise.all([
    loadSellerMetricsMap(storeIds),
    loadActiveCampaignsForPlacement("stores", null, now)
  ]);

  const featuredStoreIds = new Set(
    storeCampaigns.filter((c) => c.tier === "PRO_ULTRA").map((c) => c.storeId)
  );

  const scored = stores.map((store) => {
    const metrics = metricsMap.get(store.id) ?? emptySellerMetrics(store.id, store.sellerProfileId);
    const res = computeSellerOrganicScore({
      distanceKm: store.distanceKm,
      verifiedAt: store.sellerProfile?.verifiedAt,
      isSuspended: store.sellerProfile?.isSuspended,
      fraudFlagged: store.sellerProfile?.fraudFlagged,
      metrics,
      now
    });

    return {
      store,
      ...res,
      isFeatured: featuredStoreIds.has(store.id) && !store.sellerProfile?.fraudFlagged
    };
  });

  scored.sort((a, b) => {
    if (sort === "nearest") {
      const dA = a.store.distanceKm ?? Number.POSITIVE_INFINITY;
      const dB = b.store.distanceKm ?? Number.POSITIVE_INFINITY;
      if (dA !== dB) return dA - dB;
    } else if (sort === "top_rated") {
      const rA = a.verifiedRating ?? 0;
      const rB = b.verifiedRating ?? 0;
      if (rA !== rB) return rB - rA;
      if (a.reviewsCount !== b.reviewsCount) return b.reviewsCount - a.reviewsCount;
    } else {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if (Math.abs(a.organicScore - b.organicScore) >= 0.01) {
        return b.organicScore - a.organicScore;
      }
    }
    const dA = a.store.distanceKm ?? Number.POSITIVE_INFINITY;
    const dB = b.store.distanceKm ?? Number.POSITIVE_INFINITY;
    return dA - dB;
  });

  return scored.map((entry) => ({
    ...entry.store,
    ranking: {
      isFeatured: entry.isFeatured,
      verifiedRating: entry.verifiedRating,
      reviewsCount: entry.reviewsCount,
      onTimeRatePct: entry.onTimeRatePct,
      organicScore: entry.organicScore
    }
  }));
}

/**
 * Ranks competing seller offers for Cement, TMT Steel, or Bricks hubs
 * using the same Organic Score principles (Landed Price, Distance, Reliability, Rating, Freshness).
 */
export async function sortCategoryOffersByScore<
  T extends {
    store_id?: string | null;
    distance_km?: number | null;
    updated_at?: string | null;
  }
>(
  offers: readonly T[],
  options: {
    categorySlug: string;
    getPriceInr: (offer: T) => number;
  }
): Promise<T[]> {
  if (offers.length <= 1) return [...offers];

  const storeIds = Array.from(
    new Set(offers.map((o) => o.store_id).filter((id): id is string => Boolean(id)))
  );
  const [metricsMap, weightsMap] = await Promise.all([
    loadSellerMetricsMap(storeIds),
    loadRankingWeightsMap()
  ]);

  const presetKey = resolveRankingPresetKey(options.categorySlug);
  const preset = weightsMap.get(presetKey) ?? weightsMap.get("branded")!;
  const prices = offers.map((o) => Math.max(1, options.getPriceInr(o))).sort((a, b) => a - b);
  const minPrice = prices[0] ?? 1;
  const p90Price = prices[Math.min(prices.length - 1, Math.floor((prices.length - 1) * 0.9))] ?? minPrice;

  const scored = offers.map((offer) => {
    const price = Math.max(1, options.getPriceInr(offer));
    const priceScore =
      p90Price <= minPrice ? 0.7 : Math.min(1, Math.max(0, 1 - (price - minPrice) / (p90Price - minPrice)));
    const distScore =
      offer.distance_km !== null && offer.distance_km !== undefined && Number.isFinite(offer.distance_km)
        ? 1 / (1 + Math.max(0, offer.distance_km) / Math.max(1, preset.distanceDecayKm))
        : 0.5;
    const metrics = offer.store_id
      ? metricsMap.get(offer.store_id) ?? emptySellerMetrics(offer.store_id)
      : emptySellerMetrics("master");
    const sellerScoreRes = computeSellerOrganicScore({
      distanceKm: offer.distance_km ?? null,
      metrics
    });
    const combinedScore =
      preset.wPrice * priceScore * 100 +
      preset.wDistance * distScore * 100 +
      (1 - preset.wPrice - preset.wDistance) * sellerScoreRes.organicScore;

    return { offer, combinedScore, price };
  });

  scored.sort((a, b) => {
    if (Math.abs(a.combinedScore - b.combinedScore) >= 0.05) {
      return b.combinedScore - a.combinedScore;
    }
    const dA = a.offer.distance_km ?? Number.POSITIVE_INFINITY;
    const dB = b.offer.distance_km ?? Number.POSITIVE_INFINITY;
    if (dA !== dB) return dA - dB;
    return a.price - b.price;
  });

  return scored.map((s) => s.offer);
}
