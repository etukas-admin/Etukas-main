import {
  DEFAULT_RANKING_WEIGHT_PRESETS,
  DEFAULT_SUBSCRIPTION_PLANS,
  resolveRankingPresetKey,
  type AdminQualityGateCheck,
  type RankingWeightPreset,
  type SellerVisibilityScoreResponse,
  type SubscriptionTier,
  type VisibilityIndicator
} from "@etukas/shared";

export type SellerMetricsInput = {
  storeId: string;
  sellerProfileId: string;
  ordersReceived90d: number;
  ordersAccepted90d: number;
  ordersDelivered90d: number;
  ordersOnTime90d: number;
  sellerCancelled90d: number;
  ordersCompleted30d: number;
  verifiedReviewsCount: number;
  verifiedRatingAvg: number;
  uniqueBuyers180d: number;
  repeatBuyers180d: number;
  freshListingsRatio: number;
  activeInStockSkus: number;
};

export type RankableListingInput = {
  id: string;
  storeId: string;
  priceMinor: number;
  discountMinor?: number | null;
  stockQuantity?: number | null;
  minOrderQuantity?: number | null;
  deliveryRadiusKm?: number | null;
  deliveryFeeBaseMinor?: number | null;
  deliveryFeePerKmMinor?: number | null;
  rateConfirmedAt?: Date | string | null;
  updatedAt?: Date | string | null;
  createdAt?: Date | string | null;
  distanceKm: number | null;
  isActive?: boolean;
  product: {
    id: string;
    name?: string | null;
    brand?: string | null;
    category?: { slug?: string | null; name?: string | null } | null;
    cementMetadata?: any;
    tmtMetadata?: any;
    bricksMetadata?: any;
    sandMetadata?: any;
    aggregateMetadata?: any;
    tileMarbleMetadata?: any;
  };
  store: {
    id: string;
    serviceRadiusKm?: number | null;
    isActive?: boolean | null;
    sellerProfile?: {
      id?: string;
      verificationStatus?: string | null;
      verifiedAt?: Date | string | null;
      isSuspended?: boolean | null;
      fraudFlagged?: boolean | null;
    } | null;
  };
  listingOrders30d?: number;
};

export type PeerGroupStats = {
  minLandedMinor: number;
  p90LandedMinor: number;
  peerCount: number;
  maxLogVelocity: number;
};

export type ScoredProduct<T extends RankableListingInput = RankableListingInput> = {
  item: T;
  organicScore: number;
  landedPricePerUnitMinor: number;
  estimatedDeliveryFeeMinor: number;
  verifiedRating: number | null;
  reviewsCount: number;
  rateFreshnessLabel: string;
  isFreshRate: boolean;
  distanceScore: number;
};

export type PromotedCandidateInput<T extends RankableListingInput = RankableListingInput> = {
  campaignId: string;
  storeProductId: string;
  sellerProfileId: string;
  storeId: string;
  tier: SubscriptionTier;
  badgeLabel: "Featured" | "Sponsored";
  targetRadiusKm: number;
  startsAt: Date | string;
  endsAt: Date | string;
  subscriptionStatus: string;
  subscriptionStartsAt: Date | string;
  subscriptionEndsAt: Date | string;
  campaignStatus: string;
  scoredProduct: ScoredProduct<T>;
};

export function emptySellerMetrics(storeId: string, sellerProfileId = ""): SellerMetricsInput {
  return {
    storeId,
    sellerProfileId,
    ordersReceived90d: 0,
    ordersAccepted90d: 0,
    ordersDelivered90d: 0,
    ordersOnTime90d: 0,
    sellerCancelled90d: 0,
    ordersCompleted30d: 0,
    verifiedReviewsCount: 0,
    verifiedRatingAvg: 0,
    uniqueBuyers180d: 0,
    repeatBuyers180d: 0,
    freshListingsRatio: 1,
    activeInStockSkus: 0
  };
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function resolveCategoryRefQuantity(categorySlug: string, minOrderQty: number): number {
  const moq = Math.max(1, Math.round(minOrderQty || 1));
  if (categorySlug === "cement") return Math.max(moq, 20);
  if (categorySlug === "bricks-blocks") return Math.max(moq, 500);
  if (categorySlug === "tiles-flooring") return Math.max(moq, 10);
  return moq;
}

/**
 * Estimates real landed unit price (sticker - discount + delivery fee / reference qty)
 * matching Etukas's category-specific delivery rules.
 */
export function estimateListingLandedPriceMinor(
  item: RankableListingInput,
  distanceKm: number | null
): {
  landedPricePerUnitMinor: number;
  estimatedDeliveryFeeMinor: number;
  netUnitPriceMinor: number;
} {
  const price = Math.max(0, Number(item.priceMinor || 0));
  const discount = Math.max(0, Math.min(price, Number(item.discountMinor || 0)));
  const netUnitPriceMinor = Math.max(1, price - discount);
  const categorySlug = (item.product?.category?.slug ?? "").trim().toLowerCase();
  const refQty = resolveCategoryRefQuantity(categorySlug, Number(item.minOrderQuantity || 1));
  const effectiveDistKm = distanceKm !== null && Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 10;

  let estimatedDeliveryFeeMinor = 0;

  if (item.deliveryFeeBaseMinor != null || item.deliveryFeePerKmMinor != null) {
    const baseFee = Math.max(0, Number(item.deliveryFeeBaseMinor ?? 0));
    const perKmFee = Math.max(0, Number(item.deliveryFeePerKmMinor ?? 0));
    estimatedDeliveryFeeMinor = Math.round(baseFee + perKmFee * effectiveDistKm);
  } else if (categorySlug === "bricks-blocks") {
    const bricksRate = Number(item.product?.bricksMetadata?.delivery_charge_per_brick_per_km_inr ?? 0);
    if (bricksRate > 0) {
      estimatedDeliveryFeeMinor = Math.round(bricksRate * 100 * refQty * effectiveDistKm);
    }
  } else if (categorySlug === "sand-aggregates") {
    const sandMeta = item.product?.sandMetadata;
    if (
      sandMeta?.transport_charge_mode === "extra_per_km" &&
      Number(sandMeta?.transport_rate_per_km_inr ?? 0) > 0
    ) {
      estimatedDeliveryFeeMinor = Math.round(
        Number(sandMeta.transport_rate_per_km_inr) * 100 * effectiveDistKm
      );
    }
  } else {
    const refSubtotalMinor = netUnitPriceMinor * refQty;
    if (refSubtotalMinor > 0 && refSubtotalMinor <= 500_000) {
      estimatedDeliveryFeeMinor = 25_000; // Matches CheckoutPage ₹250 fee <= ₹5,000
    }
    if (categorySlug === "cement") {
      const unloading = item.product?.cementMetadata?.unloading;
      if (unloading?.mode === "extra" && Number(unloading?.charge_per_bag_inr ?? 0) > 0) {
        estimatedDeliveryFeeMinor += Math.round(
          Number(unloading.charge_per_bag_inr) * 100 * refQty
        );
      }
    }
  }

  const landedPricePerUnitMinor = Math.round(
    (netUnitPriceMinor * refQty + estimatedDeliveryFeeMinor) / refQty
  );

  return {
    landedPricePerUnitMinor,
    estimatedDeliveryFeeMinor,
    netUnitPriceMinor
  };
}

export function buildPeerGroupKey(item: RankableListingInput, presetKey: "branded" | "bulk_local"): string {
  const cat = (item.product?.category?.slug ?? "general").trim().toLowerCase() || "general";
  if (presetKey === "branded") {
    const brand = (item.product?.brand ?? "").trim().toLowerCase();
    const grade = String(
      item.product?.cementMetadata?.variants?.[0]?.grade ??
        item.product?.tmtMetadata?.grade ??
        item.product?.tileMarbleMetadata?.productMode ??
        ""
    )
      .trim()
      .toLowerCase();
    if (brand && grade) return `${cat}::${brand}::${grade}`;
    if (brand) return `${cat}::${brand}`;
    return cat;
  }

  const subKey = String(
    item.product?.bricksMetadata?.sub_category ??
      item.product?.sandMetadata?.sand_category ??
      item.product?.aggregateMetadata?.aggregate_size ??
      ""
  )
    .trim()
    .toLowerCase();
  return subKey ? `${cat}::${subKey}` : cat;
}

export function computePeerStatsMap(
  items: ReadonlyArray<{
    item: RankableListingInput;
    landedPricePerUnitMinor: number;
    orders30d: number;
  }>,
  presetKey: "branded" | "bulk_local"
): Map<string, PeerGroupStats> {
  const groups = new Map<string, number[]>();
  const categoryAll = new Map<string, number[]>();
  let maxLogVelocity = Math.log(1 + 5);

  for (const row of items) {
    const key = buildPeerGroupKey(row.item, presetKey);
    const cat = (row.item.product?.category?.slug ?? "general").trim().toLowerCase() || "general";

    const list = groups.get(key) ?? [];
    list.push(row.landedPricePerUnitMinor);
    groups.set(key, list);

    const catList = categoryAll.get(cat) ?? [];
    catList.push(row.landedPricePerUnitMinor);
    categoryAll.set(cat, catList);

    const logVel = Math.log(1 + Math.max(0, row.orders30d));
    if (logVel > maxLogVelocity) {
      maxLogVelocity = logVel;
    }
  }

  const statsMap = new Map<string, PeerGroupStats>();
  const computeStats = (values: number[]): PeerGroupStats => {
    const sorted = [...values].sort((a, b) => a - b);
    const minLandedMinor = sorted[0] ?? 0;
    const p90Idx = Math.min(sorted.length - 1, Math.ceil((sorted.length - 1) * 0.9));
    const p90LandedMinor = sorted[p90Idx] ?? minLandedMinor;
    return {
      minLandedMinor,
      p90LandedMinor,
      peerCount: sorted.length,
      maxLogVelocity
    };
  };

  for (const row of items) {
    const key = buildPeerGroupKey(row.item, presetKey);
    if (statsMap.has(key)) continue;
    const direct = groups.get(key) ?? [];
    if (direct.length >= 2) {
      statsMap.set(key, computeStats(direct));
    } else {
      const cat = (row.item.product?.category?.slug ?? "general").trim().toLowerCase() || "general";
      statsMap.set(key, computeStats(categoryAll.get(cat) ?? direct));
    }
  }

  return statsMap;
}

export function computeFreshnessDetails(
  rateConfirmedAt?: Date | string | null,
  updatedAt?: Date | string | null,
  now = new Date()
): { score: number; label: string; isFreshRate: boolean; timestampMs: number } {
  const raw = rateConfirmedAt ?? updatedAt;
  const ts = raw ? new Date(raw).getTime() : 0;
  if (!Number.isFinite(ts) || ts <= 0) {
    return { score: 0.3, label: "Rate check pending", isFreshRate: false, timestampMs: 0 };
  }
  const ageHours = Math.max(0, (now.getTime() - ts) / 3_600_000);
  if (ageHours <= 24) {
    return { score: 1.0, label: "Rate updated today", isFreshRate: true, timestampMs: ts };
  }
  if (ageHours <= 72) {
    return { score: 0.8, label: "Rate updated recently", isFreshRate: true, timestampMs: ts };
  }
  if (ageHours <= 168) {
    return { score: 0.55, label: "Updated this week", isFreshRate: false, timestampMs: ts };
  }
  if (ageHours <= 720) {
    return { score: 0.3, label: "Updated this month", isFreshRate: false, timestampMs: ts };
  }
  return { score: 0.1, label: "Older rate", isFreshRate: false, timestampMs: ts };
}

export function computeSellerReliabilityComponents(metrics: SellerMetricsInput): {
  acceptanceRate: number;
  onTimeRate: number;
  sellerCancelRate: number;
  cancelPenaltyScore: number;
  blendedScore: number;
} {
  const acceptanceRate =
    metrics.ordersReceived90d >= 3
      ? clamp01(metrics.ordersAccepted90d / Math.max(1, metrics.ordersReceived90d))
      : 0.9;

  const onTimeRate =
    metrics.ordersDelivered90d >= 3
      ? clamp01(metrics.ordersOnTime90d / Math.max(1, metrics.ordersDelivered90d))
      : 0.88;

  const sellerCancelRate =
    metrics.ordersReceived90d > 0
      ? clamp01(metrics.sellerCancelled90d / Math.max(1, metrics.ordersReceived90d))
      : 0;

  const cancelPenaltyScore = Math.max(0, 1 - sellerCancelRate * 5.0);
  const blendedScore = clamp01(
    0.35 * acceptanceRate + 0.35 * onTimeRate + 0.3 * cancelPenaltyScore
  );

  return {
    acceptanceRate,
    onTimeRate,
    sellerCancelRate,
    cancelPenaltyScore,
    blendedScore
  };
}

export function computeBayesianRating(
  reviewsCount: number,
  ratingAvg: number,
  priorMean = 4.1,
  priorCount = 10
): number {
  const v = Math.max(0, reviewsCount);
  const avg = v > 0 ? Math.min(5, Math.max(1, ratingAvg)) : priorMean;
  return (v * avg + priorCount * priorMean) / Math.max(1, v + priorCount);
}

export function computeColdStartBoost(params: {
  verifiedAt?: Date | string | null;
  isSuspended?: boolean | null;
  fraudFlagged?: boolean | null;
  ordersDelivered90d: number;
  sellerCancelRate: number;
  boostPts?: number;
  boostDays?: number;
  now?: Date;
}): number {
  if (params.isSuspended || params.fraudFlagged) return 0;
  if (params.ordersDelivered90d >= 10 || params.sellerCancelRate > 0.05) return 0;
  if (!params.verifiedAt) return 0;

  const verifiedMs = new Date(params.verifiedAt).getTime();
  if (!Number.isFinite(verifiedMs) || verifiedMs <= 0) return 0;

  const now = params.now ?? new Date();
  const daysSince = Math.max(0, (now.getTime() - verifiedMs) / 86_400_000);
  const maxDays = Math.max(1, params.boostDays ?? 21);
  if (daysSince >= maxDays) return 0;

  const maxPts = Math.max(0, params.boostPts ?? 8);
  return Number((maxPts * Math.max(0, 1 - daysSince / maxDays)).toFixed(2));
}

/**
 * Layer 2A: Computes 0-100 Organic Score for a single eligible product listing.
 * Never reads subscription tiers or promotional budgets.
 */
export function computeProductOrganicScore<T extends RankableListingInput>(params: {
  item: T;
  landedPricePerUnitMinor: number;
  estimatedDeliveryFeeMinor: number;
  peerStats: PeerGroupStats;
  sellerMetrics: SellerMetricsInput;
  preset: RankingWeightPreset;
  now?: Date;
}): ScoredProduct<T> {
  const now = params.now ?? new Date();
  const { item, peerStats, sellerMetrics, preset } = params;

  // 1. Landed Price Competitiveness
  const priceScore =
    peerStats.peerCount < 2 || peerStats.p90LandedMinor <= peerStats.minLandedMinor
      ? 0.7
      : clamp01(
          1 -
            (params.landedPricePerUnitMinor - peerStats.minLandedMinor) /
              (peerStats.p90LandedMinor - peerStats.minLandedMinor)
        );

  // 2. Distance / Proximity Decay
  const decayKm = Math.max(1, preset.distanceDecayKm || 15);
  const distanceScore =
    item.distanceKm !== null && Number.isFinite(item.distanceKm)
      ? clamp01(1 / (1 + Math.max(0, item.distanceKm) / decayKm))
      : 0.5;

  // 3. Reliability & Delivery Performance
  const reliability = computeSellerReliabilityComponents(sellerMetrics);

  // 4. Bayesian-Smoothed Rating + Repeat Buyers
  const rBayes = computeBayesianRating(
    sellerMetrics.verifiedReviewsCount,
    sellerMetrics.verifiedRatingAvg,
    preset.bayesianPriorMean,
    preset.bayesianPriorCount
  );
  const normRating = clamp01((rBayes - 1) / 4);
  const smoothedRepeat = clamp01(
    (sellerMetrics.repeatBuyers180d + 0.6) / (sellerMetrics.uniqueBuyers180d + 3)
  );
  const ratingAndRepeatScore = clamp01(0.8 * normRating + 0.2 * smoothedRepeat);

  // 5. Log-scaled 30d Order Velocity
  const effectiveOrders30d =
    item.listingOrders30d !== undefined && item.listingOrders30d > 0
      ? item.listingOrders30d
      : sellerMetrics.ordersCompleted30d * 0.5;
  const velocityScore =
    effectiveOrders30d <= 0
      ? 0.25
      : clamp01(Math.log(1 + effectiveOrders30d) / Math.max(Math.log(6), peerStats.maxLogVelocity));

  // 6. Price & Stock Freshness
  const freshness = computeFreshnessDetails(item.rateConfirmedAt, item.updatedAt, now);

  // 7. New Seller Cold-Start Boost
  const coldStartPts = computeColdStartBoost({
    verifiedAt: item.store?.sellerProfile?.verifiedAt,
    isSuspended: item.store?.sellerProfile?.isSuspended,
    fraudFlagged: item.store?.sellerProfile?.fraudFlagged,
    ordersDelivered90d: sellerMetrics.ordersDelivered90d,
    sellerCancelRate: reliability.sellerCancelRate,
    boostPts: preset.coldStartBoostPts,
    boostDays: preset.coldStartDays,
    now
  });

  const weightedUnitScore =
    preset.wPrice * priceScore +
    preset.wDistance * distanceScore +
    preset.wReliability * reliability.blendedScore +
    preset.wRating * ratingAndRepeatScore +
    preset.wVelocity * velocityScore +
    preset.wFreshness * freshness.score;

  const organicScore = Math.min(100, Number((100 * weightedUnitScore + coldStartPts).toFixed(2)));

  return {
    item,
    organicScore,
    landedPricePerUnitMinor: params.landedPricePerUnitMinor,
    estimatedDeliveryFeeMinor: params.estimatedDeliveryFeeMinor,
    verifiedRating:
      sellerMetrics.verifiedReviewsCount > 0
        ? Number(sellerMetrics.verifiedRatingAvg.toFixed(1))
        : null,
    reviewsCount: sellerMetrics.verifiedReviewsCount,
    rateFreshnessLabel: freshness.label,
    isFreshRate: freshness.isFreshRate,
    distanceScore
  };
}

/**
 * Layer 2B: Separate Seller / Store Composite Score (0-100) for Nearby Stores ranking.
 */
export function computeSellerOrganicScore(params: {
  distanceKm: number | null;
  verifiedAt?: Date | string | null;
  isSuspended?: boolean | null;
  fraudFlagged?: boolean | null;
  metrics: SellerMetricsInput;
  now?: Date;
}): {
  organicScore: number;
  verifiedRating: number | null;
  reviewsCount: number;
  onTimeRatePct: number | null;
} {
  const now = params.now ?? new Date();
  const { metrics } = params;
  const rel = computeSellerReliabilityComponents(metrics);
  const distScore =
    params.distanceKm !== null && Number.isFinite(params.distanceKm)
      ? clamp01(1 / (1 + Math.max(0, params.distanceKm) / 15))
      : 0.5;
  const rBayes = computeBayesianRating(metrics.verifiedReviewsCount, metrics.verifiedRatingAvg);
  const ratingScore = clamp01(
    0.8 * clamp01((rBayes - 1) / 4) +
      0.2 * clamp01((metrics.repeatBuyers180d + 0.6) / (metrics.uniqueBuyers180d + 3))
  );
  const velocityScore =
    metrics.ordersCompleted30d > 0
      ? clamp01(Math.log(1 + metrics.ordersCompleted30d) / Math.log(1 + 40))
      : 0.25;
  const freshnessScore = clamp01(metrics.freshListingsRatio);
  const breadthScore =
    metrics.activeInStockSkus > 0
      ? clamp01(Math.log(1 + metrics.activeInStockSkus) / Math.log(1 + 15))
      : 0.2;

  const coldBoost = computeColdStartBoost({
    verifiedAt: params.verifiedAt,
    isSuspended: params.isSuspended,
    fraudFlagged: params.fraudFlagged,
    ordersDelivered90d: metrics.ordersDelivered90d,
    sellerCancelRate: rel.sellerCancelRate,
    now
  });

  const weighted =
    0.28 * rel.blendedScore +
    0.25 * distScore +
    0.22 * ratingScore +
    0.12 * velocityScore +
    0.08 * freshnessScore +
    0.05 * breadthScore;

  return {
    organicScore: Math.min(100, Number((100 * weighted + coldBoost).toFixed(2))),
    verifiedRating:
      metrics.verifiedReviewsCount > 0 ? Number(metrics.verifiedRatingAvg.toFixed(1)) : null,
    reviewsCount: metrics.verifiedReviewsCount,
    onTimeRatePct:
      metrics.ordersDelivered90d >= 3 ? Math.round(rel.onTimeRate * 100) : null
  };
}

/**
 * Strict Quality Gate for Paid Promotion Slots:
 * Money buys visibility only when seller trust, stock, radius, and active windows pass.
 */
export function evaluatePromotionQualityGate(
  candidate: {
    verificationStatus?: string | null;
    isSuspended?: boolean | null;
    fraudFlagged?: boolean | null;
    storeIsActive?: boolean | null;
    listingIsActive?: boolean | null;
    stockQuantity?: number | null;
    priceMinor?: number | null;
    distanceKm?: number | null;
    deliveryRadiusKm?: number | null;
    targetRadiusKm?: number | null;
    subscriptionStatus?: string | null;
    subscriptionStartsAt?: Date | string | null;
    subscriptionEndsAt?: Date | string | null;
    campaignStatus?: string | null;
    campaignStartsAt?: Date | string | null;
    campaignEndsAt?: Date | string | null;
  },
  sellerMetrics: SellerMetricsInput,
  now = new Date()
): AdminQualityGateCheck {
  const reasons: string[] = [];
  const nowMs = now.getTime();

  if (candidate.verificationStatus !== "APPROVED") {
    reasons.push("Seller is not APPROVED");
  }
  if (candidate.isSuspended) {
    reasons.push("Seller is suspended");
  }
  if (candidate.fraudFlagged) {
    reasons.push("Seller has an active fraud/policy flag");
  }
  if (candidate.storeIsActive === false) {
    reasons.push("Store is inactive");
  }
  if (candidate.listingIsActive === false) {
    reasons.push("Product listing is inactive");
  }
  if (candidate.stockQuantity !== undefined && candidate.stockQuantity !== null && candidate.stockQuantity <= 0) {
    reasons.push("Product is out of stock");
  }
  if (candidate.priceMinor !== undefined && candidate.priceMinor !== null && candidate.priceMinor <= 0) {
    reasons.push("Listing has invalid price");
  }

  // Lazy expiration checks
  if (candidate.subscriptionStatus && candidate.subscriptionStatus !== "ACTIVE") {
    reasons.push(`Subscription status is ${candidate.subscriptionStatus}`);
  }
  if (candidate.subscriptionStartsAt && new Date(candidate.subscriptionStartsAt).getTime() > nowMs) {
    reasons.push("Subscription has not started yet");
  }
  if (candidate.subscriptionEndsAt && new Date(candidate.subscriptionEndsAt).getTime() <= nowMs) {
    reasons.push("Subscription has expired");
  }

  if (candidate.campaignStatus && candidate.campaignStatus !== "ACTIVE") {
    reasons.push(`Campaign status is ${candidate.campaignStatus}`);
  }
  if (candidate.campaignStartsAt && new Date(candidate.campaignStartsAt).getTime() > nowMs) {
    reasons.push("Campaign has not started yet");
  }
  if (candidate.campaignEndsAt && new Date(candidate.campaignEndsAt).getTime() <= nowMs) {
    reasons.push("Campaign has expired");
  }

  // Distance vs delivery & campaign radius
  if (candidate.distanceKm !== null && candidate.distanceKm !== undefined) {
    const maxAllowed = Math.min(
      candidate.deliveryRadiusKm ?? 25,
      candidate.targetRadiusKm ?? candidate.deliveryRadiusKm ?? 25
    );
    if (candidate.distanceKm > maxAllowed) {
      reasons.push(`Buyer outside ${maxAllowed} km serviceable/campaign radius`);
    }
  }

  // Rating & Cancellation Gate
  if (sellerMetrics.verifiedReviewsCount >= 5 && sellerMetrics.verifiedRatingAvg < 3.8) {
    reasons.push(`Verified rating (${sellerMetrics.verifiedRatingAvg.toFixed(1)}) is below 3.8`);
  }

  const rel = computeSellerReliabilityComponents(sellerMetrics);
  if (sellerMetrics.ordersReceived90d >= 5 && rel.sellerCancelRate > 0.05) {
    reasons.push(
      `Seller cancellation rate (${Math.round(rel.sellerCancelRate * 100)}%) exceeds 5% limit`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons
  };
}

export function deterministicTieBreakCompare<T extends RankableListingInput>(
  a: ScoredProduct<T>,
  b: ScoredProduct<T>
): number {
  if (Math.abs(a.organicScore - b.organicScore) >= 0.01) {
    return b.organicScore - a.organicScore;
  }
  const distA = a.item.distanceKm ?? Number.POSITIVE_INFINITY;
  const distB = b.item.distanceKm ?? Number.POSITIVE_INFINITY;
  if (distA !== distB) return distA - distB;

  if (a.landedPricePerUnitMinor !== b.landedPricePerUnitMinor) {
    return a.landedPricePerUnitMinor - b.landedPricePerUnitMinor;
  }

  const tsA = new Date(a.item.rateConfirmedAt ?? a.item.updatedAt ?? 0).getTime() || 0;
  const tsB = new Date(b.item.rateConfirmedAt ?? b.item.updatedAt ?? 0).getTime() || 0;
  if (tsA !== tsB) return tsB - tsA;

  return a.item.id.localeCompare(b.item.id);
}

/**
 * Layer 3: Greedy diversity re-ranker ensuring <= maxConsecutive consecutive listings
 * from the same seller, with graceful fallback if only 1 seller exists.
 */
export function applyDiversityAndTieBreak<T extends RankableListingInput>(
  scoredItems: readonly ScoredProduct<T>[],
  maxConsecutivePerSeller = 2
): ScoredProduct<T>[] {
  const remaining = [...scoredItems].sort(deterministicTieBreakCompare);
  const result: ScoredProduct<T>[] = [];

  while (remaining.length > 0) {
    const tail = result.slice(-maxConsecutivePerSeller);
    const sameTailSeller =
      tail.length === maxConsecutivePerSeller &&
      tail.every((r) => r.item.storeId === tail[0].item.storeId)
        ? tail[0].item.storeId
        : null;

    let chosenIdx = 0;
    if (sameTailSeller) {
      const altIdx = remaining.findIndex((candidate) => candidate.item.storeId !== sameTailSeller);
      if (altIdx >= 0) {
        chosenIdx = altIdx;
      }
    }

    const [picked] = remaining.splice(chosenIdx, 1);
    result.push(picked);
  }

  return result;
}

function hourlyRotationHash(campaignId: string, now: Date): number {
  const hourBucket = now.toISOString().slice(0, 13);
  const seed = `${campaignId}::${hourBucket}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export type InterleavedFeedItem<T extends RankableListingInput> = ScoredProduct<T> & {
  isPromoted: boolean;
  promotionBadge: "Featured" | "Sponsored" | null;
  campaignId: string | null;
};

/**
 * Interleaves quality-gated promoted listings into capped fixed slots (e.g. 1, 5, 10)
 * keeping >= 75-87.5% of the feed organic, capping 1 promoted slot per seller per page,
 * and deduplicating promoted products from the organic list below.
 */
export function interleavePromotedListings<T extends RankableListingInput>(
  organicItems: readonly ScoredProduct<T>[],
  promotedCandidates: readonly PromotedCandidateInput<T>[],
  options: {
    pageSize: number;
    page: number;
    sellerMetricsMap: ReadonlyMap<string, SellerMetricsInput>;
    now?: Date;
  }
): InterleavedFeedItem<T>[] {
  const now = options.now ?? new Date();
  const baseOrganic: InterleavedFeedItem<T>[] = organicItems.map((o) => ({
    ...o,
    isPromoted: false,
    promotionBadge: null,
    campaignId: null
  }));

  if (options.page !== 1 || promotedCandidates.length === 0 || baseOrganic.length === 0) {
    return baseOrganic;
  }

  const slotPositions = options.pageSize <= 12 ? [0, 4] : [0, 4, 9];
  const tierRank = (tier: SubscriptionTier) =>
    tier === "PRO_ULTRA" ? 3 : tier === "PRO" ? 2 : 1;

  const eligible = promotedCandidates
    .filter((cand) => {
      const metrics =
        options.sellerMetricsMap.get(cand.storeId) ??
        emptySellerMetrics(cand.storeId, cand.sellerProfileId);
      const sp = cand.scoredProduct.item;
      const gate = evaluatePromotionQualityGate(
        {
          verificationStatus: sp.store?.sellerProfile?.verificationStatus ?? "APPROVED",
          isSuspended: sp.store?.sellerProfile?.isSuspended,
          fraudFlagged: sp.store?.sellerProfile?.fraudFlagged,
          storeIsActive: sp.store?.isActive,
          listingIsActive: sp.isActive,
          stockQuantity: sp.stockQuantity,
          priceMinor: sp.priceMinor,
          distanceKm: sp.distanceKm,
          deliveryRadiusKm: sp.deliveryRadiusKm ?? sp.store?.serviceRadiusKm,
          targetRadiusKm: Math.min(
            cand.targetRadiusKm,
            DEFAULT_SUBSCRIPTION_PLANS[cand.tier]?.maxPromoRadiusKm ?? 25
          ),
          subscriptionStatus: cand.subscriptionStatus,
          subscriptionStartsAt: cand.subscriptionStartsAt,
          subscriptionEndsAt: cand.subscriptionEndsAt,
          campaignStatus: cand.campaignStatus,
          campaignStartsAt: cand.startsAt,
          campaignEndsAt: cand.endsAt
        },
        metrics,
        now
      );
      return gate.eligible;
    })
    .sort((a, b) => {
      const tDiff = tierRank(b.tier) - tierRank(a.tier);
      if (tDiff !== 0) return tDiff;
      const sDiff = b.scoredProduct.organicScore - a.scoredProduct.organicScore;
      if (Math.abs(sDiff) >= 0.01) return sDiff;
      return hourlyRotationHash(a.campaignId, now) - hourlyRotationHash(b.campaignId, now);
    });

  // Pick at most 1 promoted slot per seller per page
  const chosenPromos: PromotedCandidateInput<T>[] = [];
  const usedSellerIds = new Set<string>();
  const usedProductIds = new Set<string>();

  for (const cand of eligible) {
    if (chosenPromos.length >= slotPositions.length) break;
    if (usedSellerIds.has(cand.sellerProfileId) || usedProductIds.has(cand.storeProductId)) {
      continue;
    }
    usedSellerIds.add(cand.sellerProfileId);
    usedProductIds.add(cand.storeProductId);
    chosenPromos.push(cand);
  }

  if (chosenPromos.length === 0) {
    return baseOrganic;
  }

  // Deduplicate promoted products from organic feed
  const organicQueue = baseOrganic.filter((o) => !usedProductIds.has(o.item.id));
  const combined: InterleavedFeedItem<T>[] = [];
  const maxTargetLength = Math.min(options.pageSize, organicQueue.length + chosenPromos.length);

  let promoIdx = 0;
  let orgIdx = 0;

  for (let pos = 0; pos < maxTargetLength; pos++) {
    if (slotPositions.includes(pos) && promoIdx < chosenPromos.length) {
      const p = chosenPromos[promoIdx++];
      combined.push({
        ...p.scoredProduct,
        isPromoted: true,
        promotionBadge: p.badgeLabel,
        campaignId: p.campaignId
      });
    } else if (orgIdx < organicQueue.length) {
      combined.push(organicQueue[orgIdx++]);
    }
  }

  return combined;
}

export function computeSellerVisibilitySummary(params: {
  metrics: SellerMetricsInput;
  staleListingsCount: number;
  totalActiveListings: number;
  subscription?: {
    tier: SubscriptionTier | "FREE";
    status: string;
    endsAt: string | null;
    impressionsCount: number;
    clicksCount: number;
  };
}): SellerVisibilityScoreResponse {
  const { metrics, staleListingsCount, totalActiveListings } = params;
  const rel = computeSellerReliabilityComponents(metrics);

  const freshRatio =
    totalActiveListings > 0
      ? clamp01((totalActiveListings - staleListingsCount) / totalActiveListings)
      : 1;

  const freshnessIndicator: VisibilityIndicator = {
    key: "price_freshness",
    label: "Price & Stock Freshness",
    status: freshRatio >= 0.8 ? "green" : freshRatio >= 0.5 ? "amber" : "red",
    valueLabel:
      totalActiveListings === 0
        ? "No active SKUs"
        : staleListingsCount === 0
          ? "All rates fresh"
          : `${staleListingsCount} of ${totalActiveListings} older than 7d`,
    hint:
      staleListingsCount === 0
        ? "Great! Fresh daily prices rank higher."
        : "Tap 'Confirm Today's Rates' to boost visibility."
  };

  const acceptancePct = Math.round(rel.acceptanceRate * 100);
  const cancelPct = Math.round(rel.sellerCancelRate * 100);
  const acceptanceIndicator: VisibilityIndicator = {
    key: "order_acceptance",
    label: "Order Acceptance & Low Cancellations",
    status:
      rel.acceptanceRate >= 0.9 && rel.sellerCancelRate <= 0.03
        ? "green"
        : rel.acceptanceRate >= 0.75 && rel.sellerCancelRate <= 0.05
          ? "amber"
          : "red",
    valueLabel:
      metrics.ordersReceived90d < 3
        ? "New Yard Baseline"
        : `${acceptancePct}% accepted · ${cancelPct}% cancelled`,
    hint:
      rel.sellerCancelRate > 0.05
        ? "Keep seller cancellations under 5% to protect ranking & Featured eligibility."
        : "Fast order acceptance builds buyer trust."
  };

  const onTimePct = Math.round(rel.onTimeRate * 100);
  const onTimeIndicator: VisibilityIndicator = {
    key: "on_time_delivery",
    label: "On-Time Dispatch & Delivery",
    status: rel.onTimeRate >= 0.88 ? "green" : rel.onTimeRate >= 0.75 ? "amber" : "red",
    valueLabel:
      metrics.ordersDelivered90d < 3 ? "New Yard Baseline" : `${onTimePct}% on-time`,
    hint: "Update vehicle & driver status promptly when dispatching orders."
  };

  const overallScore = Math.round(
    clamp01(0.35 * freshRatio + 0.35 * rel.blendedScore + 0.3 * rel.onTimeRate) * 100
  );

  return {
    overallScore,
    tierLabel:
      overallScore >= 78
        ? "High Visibility"
        : overallScore >= 55
          ? "Moderate Visibility"
          : "Needs Attention",
    indicators: [freshnessIndicator, acceptanceIndicator, onTimeIndicator],
    staleListingsCount,
    totalActiveListings,
    subscription: params.subscription ?? {
      tier: "FREE",
      status: "ORGANIC_ONLY",
      endsAt: null,
      impressionsCount: 0,
      clicksCount: 0
    }
  };
}

export function getDefaultPreset(categorySlug?: string | null): RankingWeightPreset {
  const key = resolveRankingPresetKey(categorySlug);
  return DEFAULT_RANKING_WEIGHT_PRESETS[key];
}
