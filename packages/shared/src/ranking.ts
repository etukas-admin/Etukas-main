import { z } from "zod";

export const PRODUCT_SORT_OPTIONS = [
  "recommended",
  "relevance",
  "price_asc",
  "price_desc",
  "nearest",
  "top_rated",
  "newest"
] as const;

export type ProductSortOption = (typeof PRODUCT_SORT_OPTIONS)[number];

export const STORE_SORT_OPTIONS = ["recommended", "nearest", "top_rated"] as const;
export type StoreSortOption = (typeof STORE_SORT_OPTIONS)[number];

export const SUBSCRIPTION_TIERS = ["BASIC", "PRO", "PRO_ULTRA"] as const;
export type SubscriptionTier = (typeof SUBSCRIPTION_TIERS)[number];

export const CAMPAIGN_PLACEMENTS = [
  "category",
  "search",
  "homepage",
  "spotlight",
  "stores"
] as const;
export type CampaignPlacement = (typeof CAMPAIGN_PLACEMENTS)[number];

export const RANKING_EVENT_TYPES = [
  "IMPRESSION",
  "CLICK",
  "ADD_TO_CART",
  "ORDER_PLACED",
  "ORDER_CANCELLED"
] as const;
export type RankingEventType = (typeof RANKING_EVENT_TYPES)[number];

export const RANKING_SURFACES = [
  "products",
  "search",
  "cement_hub",
  "tmt_hub",
  "bricks_hub",
  "cross_sell",
  "stores"
] as const;
export type RankingSurface = (typeof RANKING_SURFACES)[number];

export type RankingWeightPreset = {
  presetKey: string;
  label: string;
  wPrice: number;
  wDistance: number;
  wReliability: number;
  wRating: number;
  wVelocity: number;
  wFreshness: number;
  distanceDecayKm: number;
  coldStartBoostPts: number;
  coldStartDays: number;
  bayesianPriorMean: number;
  bayesianPriorCount: number;
  updatedAt?: string;
};

export const DEFAULT_RANKING_WEIGHT_PRESETS: Record<"branded" | "bulk_local", RankingWeightPreset> = {
  branded: {
    presetKey: "branded",
    label: "Branded Materials (Cement, TMT, Tiles, Electricals, Paints)",
    wPrice: 0.28,
    wDistance: 0.14,
    wReliability: 0.25,
    wRating: 0.15,
    wVelocity: 0.1,
    wFreshness: 0.08,
    distanceDecayKm: 15,
    coldStartBoostPts: 8,
    coldStartDays: 21,
    bayesianPriorMean: 4.1,
    bayesianPriorCount: 10
  },
  bulk_local: {
    presetKey: "bulk_local",
    label: "Bulk Local Materials (Sand, Bricks, Blocks, Aggregates)",
    wPrice: 0.2,
    wDistance: 0.25,
    wReliability: 0.22,
    wRating: 0.18,
    wVelocity: 0.08,
    wFreshness: 0.07,
    distanceDecayKm: 10,
    coldStartBoostPts: 8,
    coldStartDays: 21,
    bayesianPriorMean: 4.1,
    bayesianPriorCount: 10
  }
};

export const BULK_LOCAL_CATEGORY_SLUGS = new Set([
  "sand-aggregates",
  "bricks-blocks",
  "stones-aggregates",
  "cement-poles",
  "construction-machinery"
]);

export function resolveRankingPresetKey(categorySlug?: string | null): "branded" | "bulk_local" {
  const normalized = (categorySlug ?? "").trim().toLowerCase();
  if (normalized && BULK_LOCAL_CATEGORY_SLUGS.has(normalized)) {
    return "bulk_local";
  }
  return "branded";
}

export type SubscriptionPlanSpec = {
  tier: SubscriptionTier;
  name: string;
  monthlyPriceMinor: number;
  maxPromotedListings: number;
  allowedPlacements: readonly CampaignPlacement[];
  maxPromoRadiusKm: number;
  slotPriority: number;
  badgeText: string;
};

export const DEFAULT_SUBSCRIPTION_PLANS: Record<SubscriptionTier, SubscriptionPlanSpec> = {
  BASIC: {
    tier: "BASIC",
    name: "Basic Featured",
    monthlyPriceMinor: 99_900,
    maxPromotedListings: 2,
    allowedPlacements: ["category"],
    maxPromoRadiusKm: 25,
    slotPriority: 1,
    badgeText: "Featured"
  },
  PRO: {
    tier: "PRO",
    name: "Pro Visibility",
    monthlyPriceMinor: 249_900,
    maxPromotedListings: 6,
    allowedPlacements: ["category", "search", "spotlight"],
    maxPromoRadiusKm: 50,
    slotPriority: 2,
    badgeText: "Featured"
  },
  PRO_ULTRA: {
    tier: "PRO_ULTRA",
    name: "Pro Ultra Partner",
    monthlyPriceMinor: 499_900,
    maxPromotedListings: 15,
    allowedPlacements: ["homepage", "category", "search", "spotlight", "stores"],
    maxPromoRadiusKm: 100,
    slotPriority: 3,
    badgeText: "Sponsored"
  }
};

export type DefaultCrossSellRule = {
  sourceCategorySlug: string;
  targetCategorySlug: string;
  priority: number;
  reasonLabel: string;
};

export const DEFAULT_CROSS_SELL_RULES: readonly DefaultCrossSellRule[] = [
  { sourceCategorySlug: "cement", targetCategorySlug: "sand-aggregates", priority: 1, reasonLabel: "Essential for concrete & mortar mix" },
  { sourceCategorySlug: "cement", targetCategorySlug: "steel-iron-bars", priority: 2, reasonLabel: "Pair with TMT steel for RCC slabs" },
  { sourceCategorySlug: "cement", targetCategorySlug: "stones-aggregates", priority: 3, reasonLabel: "20mm aggregate for structural concrete" },
  { sourceCategorySlug: "steel-iron-bars", targetCategorySlug: "cement", priority: 1, reasonLabel: "Required cement for RCC casting" },
  { sourceCategorySlug: "steel-iron-bars", targetCategorySlug: "stones-aggregates", priority: 2, reasonLabel: "Crushed stone for slab & column work" },
  { sourceCategorySlug: "steel-iron-bars", targetCategorySlug: "sand-aggregates", priority: 3, reasonLabel: "Concrete M-Sand for RCC work" },
  { sourceCategorySlug: "bricks-blocks", targetCategorySlug: "cement", priority: 1, reasonLabel: "PPC cement for masonry & plastering" },
  { sourceCategorySlug: "bricks-blocks", targetCategorySlug: "sand-aggregates", priority: 2, reasonLabel: "Fine P-Sand / M-Sand for brick mortar" },
  { sourceCategorySlug: "tiles-flooring", targetCategorySlug: "cement", priority: 1, reasonLabel: "Adhesive & base cement for tile laying" },
  { sourceCategorySlug: "tiles-flooring", targetCategorySlug: "sand-aggregates", priority: 2, reasonLabel: "Bedding sand for floor leveling" },
  { sourceCategorySlug: "tiles-flooring", targetCategorySlug: "plumbing", priority: 3, reasonLabel: "Bathroom & floor drain fittings" },
  { sourceCategorySlug: "sand-aggregates", targetCategorySlug: "cement", priority: 1, reasonLabel: "Pair with cement for concrete & plaster" },
  { sourceCategorySlug: "sand-aggregates", targetCategorySlug: "stones-aggregates", priority: 2, reasonLabel: "Complete your RCC aggregate mix" },
  { sourceCategorySlug: "stones-aggregates", targetCategorySlug: "cement", priority: 1, reasonLabel: "High-strength OPC 53 cement for RCC" },
  { sourceCategorySlug: "stones-aggregates", targetCategorySlug: "sand-aggregates", priority: 2, reasonLabel: "Washed M-Sand for concrete batching" },
  { sourceCategorySlug: "electrical-materials", targetCategorySlug: "plumbing", priority: 1, reasonLabel: "Complete MEP rough-in supplies" },
  { sourceCategorySlug: "electrical-materials", targetCategorySlug: "paints", priority: 2, reasonLabel: "Wall finish after concealed wiring" }
];

export const rankingWeightUpdateSchema = z
  .object({
    label: z.string().trim().min(2).max(140).optional(),
    wPrice: z.coerce.number().min(0).max(1),
    wDistance: z.coerce.number().min(0).max(1),
    wReliability: z.coerce.number().min(0).max(1),
    wRating: z.coerce.number().min(0).max(1),
    wVelocity: z.coerce.number().min(0).max(1),
    wFreshness: z.coerce.number().min(0).max(1),
    distanceDecayKm: z.coerce.number().int().min(1).max(200).default(15),
    coldStartBoostPts: z.coerce.number().min(0).max(25).default(8),
    coldStartDays: z.coerce.number().int().min(0).max(60).default(21),
    bayesianPriorMean: z.coerce.number().min(1).max(5).default(4.1),
    bayesianPriorCount: z.coerce.number().int().min(1).max(100).default(10)
  })
  .superRefine((val, ctx) => {
    const sum =
      val.wPrice +
      val.wDistance +
      val.wReliability +
      val.wRating +
      val.wVelocity +
      val.wFreshness;
    if (Math.abs(sum - 1) > 0.002) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["wPrice"],
        message: `Ranking weights must sum to 1.00 (100%). Current sum: ${(sum * 100).toFixed(1)}%`
      });
    }
  });

export type RankingWeightUpdateInput = z.infer<typeof rankingWeightUpdateSchema>;

export const adminAssignSubscriptionSchema = z
  .object({
    sellerProfileId: z.string().trim().min(1),
    tier: z.enum(SUBSCRIPTION_TIERS),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime(),
    paymentReference: z.string().trim().max(120).optional().nullable(),
    notes: z.string().trim().max(300).optional().nullable()
  })
  .refine(
    (v) => {
      const start = v.startsAt ? Date.parse(v.startsAt) : Date.now();
      const end = Date.parse(v.endsAt);
      return Number.isFinite(start) && Number.isFinite(end) && end > start;
    },
    { message: "End date must be after start date", path: ["endsAt"] }
  );

export const adminCreateCampaignSchema = z
  .object({
    sellerProfileId: z.string().trim().min(1),
    storeId: z.string().trim().min(1),
    storeProductId: z.string().trim().optional().nullable(),
    categorySlug: z.string().trim().max(120).optional().nullable(),
    placement: z.enum(CAMPAIGN_PLACEMENTS).default("category"),
    title: z.string().trim().max(100).optional().nullable(),
    offerText: z.string().trim().max(80).optional().nullable(),
    badgeLabel: z.enum(["Featured", "Sponsored"]).default("Featured"),
    targetRadiusKm: z.coerce.number().int().min(1).max(200).default(25),
    startsAt: z.string().datetime().optional(),
    endsAt: z.string().datetime()
  })
  .refine(
    (v) => {
      const start = v.startsAt ? Date.parse(v.startsAt) : Date.now();
      const end = Date.parse(v.endsAt);
      return Number.isFinite(start) && Number.isFinite(end) && end > start;
    },
    { message: "Campaign end date must be after start date", path: ["endsAt"] }
  );

export const adminCrossSellRuleSchema = z
  .object({
    sourceCategorySlug: z.string().trim().min(2).max(120),
    targetCategorySlug: z.string().trim().min(2).max(120),
    priority: z.coerce.number().int().min(1).max(20).default(1),
    reasonLabel: z.string().trim().min(3).max(160),
    isActive: z.boolean().default(true)
  })
  .refine((v) => v.sourceCategorySlug.toLowerCase() !== v.targetCategorySlug.toLowerCase(), {
    message: "Source and target categories must be different",
    path: ["targetCategorySlug"]
  });

export const rankingEventBatchSchema = z.object({
  events: z
    .array(
      z.object({
        eventType: z.enum(RANKING_EVENT_TYPES),
        visitorId: z.string().trim().max(80).optional().nullable(),
        sessionKey: z.string().trim().max(80).optional().nullable(),
        storeProductId: z.string().trim().max(120).optional().nullable(),
        storeId: z.string().trim().max(120).optional().nullable(),
        campaignId: z.string().trim().max(120).optional().nullable(),
        categorySlug: z.string().trim().max(120).optional().nullable(),
        surface: z.enum(RANKING_SURFACES).default("products"),
        position: z.coerce.number().int().min(0).max(500).optional().nullable(),
        isPromoted: z.boolean().optional().default(false),
        organicScore: z.coerce.number().min(0).max(100).optional().nullable(),
        distanceKm: z.coerce.number().min(0).max(10000).optional().nullable(),
        landedPriceMinor: z.coerce.number().int().min(0).optional().nullable()
      })
    )
    .min(1)
    .max(20)
});

export type ProductRankingMeta = {
  isPromoted: boolean;
  promotionBadge?: "Featured" | "Sponsored" | null;
  campaignId?: string | null;
  estimatedLandedPriceMinor?: number | null;
  estimatedDeliveryFeeMinor?: number | null;
  verifiedRating?: number | null;
  reviewsCount: number;
  rateFreshnessLabel?: string | null;
  isFreshRate?: boolean;
};

export type SellerRankingMeta = {
  isFeatured: boolean;
  verifiedRating?: number | null;
  reviewsCount: number;
  onTimeRatePct?: number | null;
  organicScore?: number;
};

export type ComplementarySuggestionItem = {
  storeProductId: string;
  productId: string;
  productName: string;
  unit: string;
  priceMinor: number;
  discountMinor: number;
  estimatedLandedPriceMinor: number;
  imageUrl?: string | null;
  categorySlug: string;
  categoryName: string;
  reasonLabel: string;
  sameYardBonusApplied: boolean;
  storeId: string;
  storeName: string;
  distanceKm: number | null;
  deliveryRadiusKm: number;
  verifiedRating: number | null;
  reviewsCount: number;
};

export type ComplementarySuggestionsResponse = {
  sourceCategories: string[];
  items: ComplementarySuggestionItem[];
};

export type VisibilityIndicatorStatus = "green" | "amber" | "red";

export type VisibilityIndicator = {
  key: "price_freshness" | "order_acceptance" | "on_time_delivery";
  label: string;
  status: VisibilityIndicatorStatus;
  valueLabel: string;
  hint: string;
};

export type SellerVisibilityScoreResponse = {
  overallScore: number;
  tierLabel: "High Visibility" | "Moderate Visibility" | "Needs Attention";
  indicators: VisibilityIndicator[];
  staleListingsCount: number;
  totalActiveListings: number;
  subscription: {
    tier: SubscriptionTier | "FREE";
    status: string;
    endsAt: string | null;
    impressionsCount: number;
    clicksCount: number;
  };
};

export type AdminQualityGateCheck = {
  eligible: boolean;
  reasons: string[];
};

export type AdminSellerSubscriptionRecord = {
  id: string;
  sellerProfileId: string;
  businessName: string;
  sellerId?: string | null;
  tier: SubscriptionTier;
  status: string;
  startsAt: string;
  endsAt: string;
  isCurrentlyActive: boolean;
  paymentReference?: string | null;
  notes?: string | null;
  qualityGate: AdminQualityGateCheck;
};

export type AdminPromotionCampaignRecord = {
  id: string;
  sellerProfileId: string;
  businessName: string;
  storeId: string;
  storeName: string;
  storeProductId?: string | null;
  productName?: string | null;
  categorySlug?: string | null;
  placement: string;
  title?: string | null;
  offerText?: string | null;
  badgeLabel: string;
  targetRadiusKm: number;
  status: string;
  startsAt: string;
  endsAt: string;
  impressionsCount: number;
  clicksCount: number;
  isCurrentlyLive: boolean;
  qualityGate: AdminQualityGateCheck;
};

export type AdminCrossSellRuleRecord = {
  id: string;
  sourceCategorySlug: string;
  targetCategorySlug: string;
  priority: number;
  reasonLabel: string;
  isActive: boolean;
  updatedAt: string;
};
