import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { DEFAULT_RANKING_WEIGHT_PRESETS } from "@etukas/shared";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../config/prisma.js";
import { createApp } from "../express-app.js";
import { signAccessToken } from "../middleware/auth.js";
import {
  applyDiversityAndTieBreak,
  computeBayesianRating,
  computeColdStartBoost,
  computePeerStatsMap,
  computeProductOrganicScore,
  computeSellerOrganicScore,
  computeSellerReliabilityComponents,
  emptySellerMetrics,
  estimateListingLandedPriceMinor,
  evaluatePromotionQualityGate,
  interleavePromotedListings,
  type PromotedCandidateInput,
  type RankableListingInput,
  type ScoredProduct
} from "../modules/ranking/ranking.math.js";

async function invokeApp(
  app: ReturnType<typeof createApp>,
  options: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const req = new IncomingMessage(socket);
    req.method = options.method.toUpperCase();
    req.url = options.url;
    const rawBody = options.body !== undefined ? JSON.stringify(options.body) : "";
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers ?? {})) {
      headers[k.toLowerCase()] = v;
    }
    if (rawBody) {
      headers["content-type"] = "application/json";
      headers["content-length"] = String(Buffer.byteLength(rawBody));
    }
    req.headers = headers;
    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    res.write = ((chunk: any, enc?: any, cb?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
      return origWrite(chunk, enc, cb);
    }) as typeof res.write;
    res.end = ((chunk?: any, enc?: any, cb?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
      origEnd(cb);
      const text = Buffer.concat(chunks).toString("utf8");
      resolve({
        status: res.statusCode,
        body: text ? JSON.parse(text) : null
      });
      return res;
    }) as typeof res.end;
    res.on("error", reject);
    app(req, res);
    if (rawBody) req.push(Buffer.from(rawBody));
    req.push(null);
  });
}

function makeListing(overrides: Partial<RankableListingInput> & { id: string; storeId: string }): RankableListingInput {
  return {
    id: overrides.id,
    storeId: overrides.storeId,
    priceMinor: overrides.priceMinor ?? 38_000,
    discountMinor: overrides.discountMinor ?? 0,
    stockQuantity: overrides.stockQuantity ?? 100,
    minOrderQuantity: overrides.minOrderQuantity ?? 10,
    deliveryRadiusKm: overrides.deliveryRadiusKm ?? 25,
    deliveryFeeBaseMinor: overrides.deliveryFeeBaseMinor ?? 0,
    deliveryFeePerKmMinor: overrides.deliveryFeePerKmMinor ?? 0,
    rateConfirmedAt: overrides.rateConfirmedAt ?? new Date("2026-12-18T10:00:00.000Z"),
    updatedAt: overrides.updatedAt ?? new Date("2026-12-18T10:00:00.000Z"),
    createdAt: overrides.createdAt ?? new Date("2026-12-01T10:00:00.000Z"),
    distanceKm: overrides.distanceKm !== undefined ? overrides.distanceKm : 5,
    isActive: overrides.isActive ?? true,
    product: overrides.product ?? {
      id: `prod-${overrides.id}`,
      name: `UltraTech OPC 53 Cement`,
      brand: "UltraTech",
      category: { slug: "cement", name: "Cement" }
    },
    store: overrides.store ?? {
      id: overrides.storeId,
      serviceRadiusKm: 25,
      isActive: true,
      sellerProfile: {
        id: `sp-${overrides.storeId}`,
        verificationStatus: "APPROVED",
        verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
        isSuspended: false,
        fraudFlagged: false
      }
    },
    listingOrders30d: overrides.listingOrders30d ?? 5
  };
}

describe("Etukas Intelligent Ranking Engine (Layer 1-3 + Hybrid Promotions)", () => {
  const now = new Date("2026-12-18T12:00:00.000Z");

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("1. Compares real landed price (sticker + delivery fee) rather than raw sticker price", () => {
    // Seller A: lower sticker ₹370, high delivery fee (₹500 + ₹100/km @ 10km = ₹1500 / 20 bags = ₹75/bag) -> landed ₹445
    const sellerA = makeListing({
      id: "sp-a",
      storeId: "store-a",
      priceMinor: 37_000,
      deliveryFeeBaseMinor: 50_000,
      deliveryFeePerKmMinor: 10_000,
      distanceKm: 10
    });
    // Seller B: higher sticker ₹390, free delivery -> landed ₹390
    const sellerB = makeListing({
      id: "sp-b",
      storeId: "store-b",
      priceMinor: 39_000,
      deliveryFeeBaseMinor: 0,
      deliveryFeePerKmMinor: 0,
      distanceKm: 10
    });

    const landedA = estimateListingLandedPriceMinor(sellerA, sellerA.distanceKm);
    const landedB = estimateListingLandedPriceMinor(sellerB, sellerB.distanceKm);
    expect(landedA.landedPricePerUnitMinor).toBe(44_500);
    expect(landedB.landedPricePerUnitMinor).toBe(39_000);

    const peerStats = computePeerStatsMap(
      [
        { item: sellerA, landedPricePerUnitMinor: landedA.landedPricePerUnitMinor, orders30d: 5 },
        { item: sellerB, landedPricePerUnitMinor: landedB.landedPricePerUnitMinor, orders30d: 5 }
      ],
      "branded"
    );
    const stats = peerStats.get("cement::ultratech")!;
    const metricsA = emptySellerMetrics("store-a");
    const metricsB = emptySellerMetrics("store-b");

    const scoreA = computeProductOrganicScore({
      item: sellerA,
      landedPricePerUnitMinor: landedA.landedPricePerUnitMinor,
      estimatedDeliveryFeeMinor: landedA.estimatedDeliveryFeeMinor,
      peerStats: stats,
      sellerMetrics: metricsA,
      preset: DEFAULT_RANKING_WEIGHT_PRESETS.branded,
      now
    });
    const scoreB = computeProductOrganicScore({
      item: sellerB,
      landedPricePerUnitMinor: landedB.landedPricePerUnitMinor,
      estimatedDeliveryFeeMinor: landedB.estimatedDeliveryFeeMinor,
      peerStats: stats,
      sellerMetrics: metricsB,
      preset: DEFAULT_RANKING_WEIGHT_PRESETS.branded,
      now
    });

    expect(scoreB.organicScore).toBeGreaterThan(scoreA.organicScore);
  });

  it("2. Uses Bayesian smoothing so a 1-review 5.0 seller does not beat a proven 20-review 4.7 yard", () => {
    const oneReviewBayes = computeBayesianRating(1, 5.0, 4.1, 10); // (5 + 41) / 11 = 4.1818
    const provenBayes = computeBayesianRating(20, 4.7, 4.1, 10); // (94 + 41) / 30 = 4.50
    expect(provenBayes).toBeGreaterThan(oneReviewBayes);
    expect(oneReviewBayes).toBeCloseTo(4.182, 2);
    expect(provenBayes).toBeCloseTo(4.5, 2);
  });

  it("3. Applies sharp penalty for seller-initiated cancellations", () => {
    const reliable = computeSellerReliabilityComponents({
      ...emptySellerMetrics("s1"),
      ordersReceived90d: 20,
      ordersAccepted90d: 20,
      ordersDelivered90d: 19,
      ordersOnTime90d: 19,
      sellerCancelled90d: 0
    });
    const risky = computeSellerReliabilityComponents({
      ...emptySellerMetrics("s2"),
      ordersReceived90d: 20,
      ordersAccepted90d: 18,
      ordersDelivered90d: 15,
      ordersOnTime90d: 13,
      sellerCancelled90d: 4 // 20% cancellation -> GREATEST(0, 1 - 0.2 * 5.0) = 0
    });
    expect(reliable.cancelPenaltyScore).toBe(1);
    expect(risky.cancelPenaltyScore).toBe(0);
    expect(reliable.blendedScore).toBeGreaterThan(risky.blendedScore);
  });

  it("4. Applies temporary cold-start boost (+8 max over 21 days) only to clean newly verified sellers", () => {
    const brandNew = computeColdStartBoost({
      verifiedAt: now,
      ordersDelivered90d: 2,
      sellerCancelRate: 0,
      now
    });
    const tenDaysOld = computeColdStartBoost({
      verifiedAt: new Date(now.getTime() - 10 * 86_400_000),
      ordersDelivered90d: 2,
      sellerCancelRate: 0,
      now
    });
    const expired = computeColdStartBoost({
      verifiedAt: new Date(now.getTime() - 25 * 86_400_000),
      ordersDelivered90d: 2,
      sellerCancelRate: 0,
      now
    });
    const suspended = computeColdStartBoost({
      verifiedAt: now,
      isSuspended: true,
      ordersDelivered90d: 0,
      sellerCancelRate: 0,
      now
    });

    expect(brandNew).toBe(8);
    expect(tenDaysOld).toBeGreaterThan(0);
    expect(tenDaysOld).toBeLessThan(8);
    expect(expired).toBe(0);
    expect(suspended).toBe(0);
  });

  it("5. Computes separate Seller Organic Score with graceful neutral distance fallback when GPS is absent", () => {
    const strongMetrics = {
      ...emptySellerMetrics("store-1"),
      ordersReceived90d: 30,
      ordersAccepted90d: 29,
      ordersDelivered90d: 28,
      ordersOnTime90d: 27,
      ordersCompleted30d: 18,
      verifiedReviewsCount: 15,
      verifiedRatingAvg: 4.6,
      uniqueBuyers180d: 20,
      repeatBuyers180d: 8,
      freshListingsRatio: 1,
      activeInStockSkus: 12
    };
    const nearbyScore = computeSellerOrganicScore({
      distanceKm: 3,
      metrics: strongMetrics,
      now
    });
    const noGpsScore = computeSellerOrganicScore({
      distanceKm: null,
      metrics: strongMetrics,
      now
    });
    expect(nearbyScore.organicScore).toBeGreaterThan(noGpsScore.organicScore);
    expect(noGpsScore.organicScore).toBeGreaterThan(50);
  });

  it("6. Enforces strict Quality Gate and lazy subscription/campaign expiration without cron", () => {
    const cleanMetrics = {
      ...emptySellerMetrics("s1"),
      ordersReceived90d: 20,
      ordersAccepted90d: 20,
      ordersDelivered90d: 20,
      ordersOnTime90d: 19,
      sellerCancelled90d: 0,
      verifiedReviewsCount: 10,
      verifiedRatingAvg: 4.5
    };
    const future = new Date(now.getTime() + 5 * 86_400_000);
    const past = new Date(now.getTime() - 60_000);

    const validGate = evaluatePromotionQualityGate(
      {
        verificationStatus: "APPROVED",
        isSuspended: false,
        fraudFlagged: false,
        storeIsActive: true,
        listingIsActive: true,
        stockQuantity: 50,
        priceMinor: 35_000,
        distanceKm: 8,
        deliveryRadiusKm: 25,
        targetRadiusKm: 25,
        subscriptionStatus: "ACTIVE",
        subscriptionStartsAt: past,
        subscriptionEndsAt: future,
        campaignStatus: "ACTIVE",
        campaignStartsAt: past,
        campaignEndsAt: future
      },
      cleanMetrics,
      now
    );
    expect(validGate.eligible).toBe(true);

    // Expired subscription stops immediately at query time
    const expiredSubGate = evaluatePromotionQualityGate(
      {
        verificationStatus: "APPROVED",
        stockQuantity: 50,
        priceMinor: 35_000,
        subscriptionStatus: "ACTIVE",
        subscriptionStartsAt: new Date(now.getTime() - 10 * 86_400_000),
        subscriptionEndsAt: past,
        campaignStatus: "ACTIVE",
        campaignStartsAt: past,
        campaignEndsAt: future
      },
      cleanMetrics,
      now
    );
    expect(expiredSubGate.eligible).toBe(false);
    expect(expiredSubGate.reasons).toContain("Subscription has expired");

    // Bad rating & high cancellation rate blocked even if paying
    const badQualityGate = evaluatePromotionQualityGate(
      {
        verificationStatus: "APPROVED",
        stockQuantity: 50,
        priceMinor: 35_000
      },
      {
        ...cleanMetrics,
        verifiedReviewsCount: 6,
        verifiedRatingAvg: 3.4,
        ordersReceived90d: 10,
        sellerCancelled90d: 2
      },
      now
    );
    expect(badQualityGate.eligible).toBe(false);
    expect(badQualityGate.reasons.length).toBeGreaterThanOrEqual(2);
  });

  it("7. Layer 3 caps consecutive same-seller listings at 2 and breaks exact ties deterministically", () => {
    const makeScored = (
      id: string,
      storeId: string,
      organicScore: number,
      distanceKm: number
    ): ScoredProduct => ({
      item: makeListing({ id, storeId, distanceKm }),
      organicScore,
      landedPricePerUnitMinor: 40_000,
      estimatedDeliveryFeeMinor: 0,
      verifiedRating: 4.5,
      reviewsCount: 10,
      rateFreshnessLabel: "Rate updated today",
      isFreshRate: true,
      distanceScore: 0.8
    });

    const sorted = applyDiversityAndTieBreak([
      makeScored("a1", "store-a", 95, 4),
      makeScored("a2", "store-a", 94, 4),
      makeScored("a3", "store-a", 93, 4),
      makeScored("b1", "store-b", 90, 5),
      makeScored("tie-far", "store-c", 85, 12),
      makeScored("tie-near", "store-d", 85, 2)
    ]);

    // First 3 cannot all be store-a because store-b exists
    expect(sorted.slice(0, 4).map((s) => s.item.id)).toEqual(["a1", "a2", "b1", "a3"]);
    // Tie break picks closer distance (tie-near before tie-far)
    expect(sorted.slice(4).map((s) => s.item.id)).toEqual(["tie-near", "tie-far"]);
  });

  it("8. Interleaves quality-gated promoted listings in slots 1 & 5, keeps organic scores clean, and deduplicates", () => {
    const organic: ScoredProduct[] = Array.from({ length: 12 }, (_, idx) => ({
      item: makeListing({ id: `prod-${idx + 1}`, storeId: `store-${(idx % 4) + 1}` }),
      organicScore: 90 - idx,
      landedPricePerUnitMinor: 40_000,
      estimatedDeliveryFeeMinor: 0,
      verifiedRating: 4.5,
      reviewsCount: 12,
      rateFreshnessLabel: "Rate updated today",
      isFreshRate: true,
      distanceScore: 0.8
    }));

    const metricsMap = new Map([
      ["store-1", { ...emptySellerMetrics("store-1"), verifiedReviewsCount: 10, verifiedRatingAvg: 4.6 }],
      ["store-2", { ...emptySellerMetrics("store-2"), verifiedReviewsCount: 10, verifiedRatingAvg: 4.7 }]
    ]);
    const future = new Date(now.getTime() + 86_400_000);
    const past = new Date(now.getTime() - 86_400_000);

    const promotedCandidates: PromotedCandidateInput[] = [
      {
        campaignId: "camp-basic",
        storeProductId: "prod-10",
        sellerProfileId: "sp-store-1",
        storeId: "store-1",
        tier: "BASIC",
        badgeLabel: "Featured",
        targetRadiusKm: 25,
        startsAt: past,
        endsAt: future,
        subscriptionStatus: "ACTIVE",
        subscriptionStartsAt: past,
        subscriptionEndsAt: future,
        campaignStatus: "ACTIVE",
        scoredProduct: organic[9] // prod-10
      },
      {
        campaignId: "camp-ultra",
        storeProductId: "prod-12",
        sellerProfileId: "sp-store-2",
        storeId: "store-2",
        tier: "PRO_ULTRA",
        badgeLabel: "Sponsored",
        targetRadiusKm: 50,
        startsAt: past,
        endsAt: future,
        subscriptionStatus: "ACTIVE",
        subscriptionStartsAt: past,
        subscriptionEndsAt: future,
        campaignStatus: "ACTIVE",
        scoredProduct: organic[11] // prod-12
      }
    ];

    const feed = interleavePromotedListings(organic, promotedCandidates, {
      page: 1,
      pageSize: 12,
      sellerMetricsMap: metricsMap,
      now
    });

    expect(feed).toHaveLength(12);
    // Slot 1 (index 0) -> PRO_ULTRA (prod-12); Slot 5 (index 4) -> BASIC (prod-10)
    expect(feed[0].item.id).toBe("prod-12");
    expect(feed[0].isPromoted).toBe(true);
    expect(feed[0].promotionBadge).toBe("Sponsored");
    expect(feed[4].item.id).toBe("prod-10");
    expect(feed[4].isPromoted).toBe(true);
    expect(feed[4].promotionBadge).toBe("Featured");

    // Promoted items are deduplicated (appear once)
    expect(feed.filter((f) => f.item.id === "prod-12")).toHaveLength(1);
    expect(feed.filter((f) => f.item.id === "prod-10")).toHaveLength(1);
    // Organic score untouched
    expect(feed[0].organicScore).toBe(organic[11].organicScore);
  });
});

describe("Ranking, Cross-Sell & Admin Weights API (Mocked Prisma)", () => {
  const app = createApp();
  const adminToken = signAccessToken({
    id: "admin-1",
    email: "admin@etukas.com",
    roles: [Role.ADMIN]
  });
  const customerToken = signAccessToken({
    id: "cust-1",
    email: "buyer@etukas.com",
    roles: [Role.CUSTOMER]
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects non-admin weight updates (403) and rejects weights not summing to 1.00 (400)", async () => {
    const userFindUniqueSpy = vi
      .spyOn(prisma.user, "findUnique")
      .mockImplementation((async (args: any) => {
        if (args?.where?.id === "admin-1") {
          return {
            id: "admin-1",
            email: "admin@etukas.com",
            roles: [Role.ADMIN],
            isActive: true
          } as any;
        }
        return {
          id: "cust-1",
          email: "buyer@etukas.com",
          roles: [Role.CUSTOMER],
          isActive: true
        } as any;
      }) as any);

    const forbidden = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/admin/ranking/weights/branded",
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        wPrice: 0.3,
        wDistance: 0.15,
        wReliability: 0.25,
        wRating: 0.15,
        wVelocity: 0.1,
        wFreshness: 0.05
      }
    });
    expect(forbidden.status).toBe(403);
    expect(userFindUniqueSpy).toHaveBeenCalled();

    const invalidSum = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/admin/ranking/weights/branded",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        wPrice: 0.5,
        wDistance: 0.2,
        wReliability: 0.2,
        wRating: 0.15,
        wVelocity: 0.1,
        wFreshness: 0.05 // sums to 1.20
      }
    });
    expect(invalidSum.status).toBe(400);

    const upsertSpy = vi.spyOn(prisma.rankingWeight, "upsert").mockResolvedValue({
      presetKey: "branded",
      label: "Branded Preset",
      wPrice: 0.3 as any,
      wDistance: 0.15 as any,
      wReliability: 0.25 as any,
      wRating: 0.15 as any,
      wVelocity: 0.1 as any,
      wFreshness: 0.05 as any,
      distanceDecayKm: 15,
      coldStartBoostPts: 8 as any,
      coldStartDays: 21,
      bayesianPriorMean: 4.1 as any,
      bayesianPriorCount: 10,
      updatedAt: new Date("2026-12-18T12:00:00.000Z")
    } as any);
    vi.spyOn(prisma.auditLog, "create").mockResolvedValue({ id: "audit-1" } as any);

    const validRes = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/admin/ranking/weights/branded",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: {
        label: "Branded Preset",
        wPrice: 0.3,
        wDistance: 0.15,
        wReliability: 0.25,
        wRating: 0.15,
        wVelocity: 0.1,
        wFreshness: 0.05
      }
    });
    expect(validRes.status).toBe(200);
    expect(upsertSpy).toHaveBeenCalledTimes(1);
    expect(validRes.body.data.wPrice).toBe(0.3);
  });

  it("returns ranked GET /api/v1/products?sort=recommended with ranking metadata", async () => {
    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([
      {
        id: "sp-1",
        storeId: "store-1",
        productId: "prod-1",
        sku: "SKU-1",
        priceMinor: 39_500,
        currency: "INR",
        taxRateBps: 2800,
        discountMinor: 0,
        stockQuantity: 100,
        minOrderQuantity: 10,
        deliveryRadiusKm: 25,
        deliveryEta: "Same day",
        rateConfirmedAt: new Date(),
        updatedAt: new Date(),
        createdAt: new Date(),
        isActive: true,
        store: {
          id: "store-1",
          name: "Sri Sai Builders Depot",
          city: "Vijayawada",
          state: "Andhra Pradesh",
          latitude: 16.5062,
          longitude: 80.648,
          serviceRadiusKm: 25,
          isActive: true,
          sellerProfile: {
            id: "prof-1",
            verificationStatus: "APPROVED",
            verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
            isSuspended: false,
            fraudFlagged: false,
            gstin: "37ABCDE1234F1Z5",
            crusherOrMdlLicense: null
          }
        },
        product: {
          id: "prod-1",
          categoryId: "cat-cem",
          name: "UltraTech OPC 53 Cement",
          slug: "ultratech-opc-53",
          description: "50kg bag",
          unit: "bag",
          brand: "UltraTech",
          tmtMetadata: null,
          category: { id: "cat-cem", slug: "cement", name: "Cement" },
          images: []
        }
      } as any
    ]);
    vi.spyOn(prisma.sellerMetricsSnapshot, "findMany").mockResolvedValue([
      {
        storeId: "store-1",
        sellerProfileId: "prof-1",
        ordersReceived90d: 15,
        ordersAccepted90d: 15,
        ordersDelivered90d: 14,
        ordersOnTime90d: 14,
        sellerCancelled90d: 0,
        ordersCompleted30d: 9,
        verifiedReviewsCount: 8,
        verifiedRatingAvg: 4.6 as any,
        uniqueBuyers180d: 12,
        repeatBuyers180d: 4,
        freshListingsRatio: 1 as any,
        activeInStockSkus: 10
      } as any
    ]);
    vi.spyOn(prisma.rankingWeight, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.orderItem, "groupBy").mockResolvedValue([]);
    vi.spyOn(prisma.promotionCampaign, "findMany").mockResolvedValue([]);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/products?category=cement&sort=recommended&latitude=16.51&longitude=80.65"
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].ranking.verifiedRating).toBe(4.6);
    expect(res.body.data[0].ranking.reviewsCount).toBe(8);
    expect(res.body.data[0].ranking.isPromoted).toBe(false);
  });

  it("returns complementary suggestions via GET /api/v1/ranking/suggestions and accepts POST /api/v1/ranking/events", async () => {
    vi.spyOn(prisma.categoryCrossSellRule, "findMany").mockResolvedValue([
      {
        sourceCategorySlug: "cement",
        targetCategorySlug: "sand-aggregates",
        priority: 1,
        reasonLabel: "Essential for concrete & mortar mix",
        isActive: true,
        updatedAt: new Date()
      } as any
    ]);
    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([
      {
        id: "sp-sand-1",
        storeId: "store-1",
        productId: "prod-sand",
        priceMinor: 120_000,
        discountMinor: 0,
        stockQuantity: 40,
        minOrderQuantity: 1,
        deliveryRadiusKm: 30,
        rateConfirmedAt: new Date(),
        updatedAt: new Date(),
        createdAt: new Date(),
        isActive: true,
        store: {
          id: "store-1",
          name: "Sri Sai Builders Depot",
          latitude: 16.5062,
          longitude: 80.648,
          serviceRadiusKm: 30,
          isActive: true,
          sellerProfile: {
            id: "prof-1",
            verificationStatus: "APPROVED",
            verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
            isSuspended: false,
            fraudFlagged: false
          }
        },
        product: {
          id: "prod-sand",
          name: "Washed Concrete M-Sand",
          unit: "ton",
          brand: null,
          category: { slug: "sand-aggregates", name: "Sand & Aggregates" },
          images: []
        }
      } as any
    ]);
    vi.spyOn(prisma.sellerMetricsSnapshot, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.rankingWeight, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.orderItem, "groupBy").mockResolvedValue([]);

    const suggestRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/ranking/suggestions?sourceCategory=cement&latitude=16.51&longitude=80.65&limit=4"
    });
    expect(suggestRes.status).toBe(200);
    expect(suggestRes.body.data.items).toHaveLength(1);
    expect(suggestRes.body.data.items[0].categorySlug).toBe("sand-aggregates");
    expect(suggestRes.body.data.items[0].reasonLabel).toBe("Essential for concrete & mortar mix");

    const createManySpy = vi
      .spyOn(prisma.rankingEvent, "createMany")
      .mockResolvedValue({ count: 1 } as any);

    const eventRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/ranking/events",
      body: {
        events: [
          {
            eventType: "CLICK",
            surface: "products",
            storeProductId: "sp-1",
            storeId: "store-1",
            categorySlug: "cement",
            position: 1,
            isPromoted: false
          }
        ]
      }
    });
    expect(eventRes.status).toBe(201);
    expect(eventRes.body.data.recorded).toBe(1);
    expect(createManySpy).toHaveBeenCalledTimes(1);
  });
});
