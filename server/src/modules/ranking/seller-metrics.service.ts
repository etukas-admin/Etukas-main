import {
  DEFAULT_RANKING_WEIGHT_PRESETS,
  type CampaignPlacement,
  type RankingWeightPreset,
  type SubscriptionTier
} from "@etukas/shared";
import { OrderStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { emptySellerMetrics, type SellerMetricsInput } from "./ranking.math.js";

function isSchemaMissing(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === "P2021" || code === "P2022";
}

function toNum(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Recomputes and upserts seller_metrics_snapshots for a single store using strictly
 * PostgreSQL Order and Review rows (never demo SEED_ORDERS).
 */
export async function refreshSellerMetricsSnapshot(storeId: string): Promise<void> {
  if (!storeId) return;
  try {
    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true, sellerProfileId: true }
    });
    if (!store) return;

    const now = new Date();
    const d90 = new Date(now.getTime() - 90 * 86_400_000);
    const d30 = new Date(now.getTime() - 30 * 86_400_000);
    const d180 = new Date(now.getTime() - 180 * 86_400_000);
    const d7 = new Date(now.getTime() - 7 * 86_400_000);

    const [orders180d, reviews, listings] = await Promise.all([
      prisma.order.findMany({
        where: { storeId, createdAt: { gte: d180 } },
        select: {
          customerId: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          acceptedAt: true,
          deliveredAt: true,
          promisedDeliveryAt: true,
          cancelledByRole: true
        }
      }),
      prisma.review.findMany({
        where: {
          isApproved: true,
          order: { storeId, status: OrderStatus.DELIVERED }
        },
        select: { rating: true }
      }),
      prisma.storeProduct.findMany({
        where: { storeId, isActive: true, stockQuantity: { gt: 0 } },
        select: { rateConfirmedAt: true, updatedAt: true }
      })
    ]);

    let ordersReceived90d = 0;
    let ordersAccepted90d = 0;
    let ordersDelivered90d = 0;
    let ordersOnTime90d = 0;
    let sellerCancelled90d = 0;
    let ordersCompleted30d = 0;
    const customerOrderCount180d = new Map<string, number>();

    for (const ord of orders180d) {
      const createdMs = ord.createdAt.getTime();
      if (ord.status === OrderStatus.DELIVERED) {
        customerOrderCount180d.set(
          ord.customerId,
          (customerOrderCount180d.get(ord.customerId) ?? 0) + 1
        );
      }

      if (createdMs >= d30.getTime() && ord.status === OrderStatus.DELIVERED) {
        ordersCompleted30d += 1;
      }

      if (createdMs >= d90.getTime()) {
        if (ord.status !== OrderStatus.PENDING_PAYMENT) {
          ordersReceived90d += 1;
        }
        if (
          ord.acceptedAt ||
          ord.status === OrderStatus.ACCEPTED ||
          ord.status === OrderStatus.PREPARING ||
          ord.status === OrderStatus.DISPATCHED ||
          ord.status === OrderStatus.DELIVERED
        ) {
          ordersAccepted90d += 1;
        }
        if (ord.status === OrderStatus.DELIVERED) {
          ordersDelivered90d += 1;
          const deliveredAt = ord.deliveredAt ?? ord.updatedAt;
          const promisedAt =
            ord.promisedDeliveryAt ?? new Date(ord.createdAt.getTime() + 48 * 3_600_000);
          if (deliveredAt.getTime() <= promisedAt.getTime()) {
            ordersOnTime90d += 1;
          }
        }
        if (
          ord.status === OrderStatus.REJECTED ||
          (ord.status === OrderStatus.CANCELLED && ord.cancelledByRole === "SELLER")
        ) {
          sellerCancelled90d += 1;
        }
      }
    }

    const verifiedReviewsCount = reviews.length;
    const verifiedRatingAvg =
      verifiedReviewsCount > 0
        ? Number(
            (
              reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / verifiedReviewsCount
            ).toFixed(2)
          )
        : 0;

    let repeatBuyers180d = 0;
    for (const count of customerOrderCount180d.values()) {
      if (count > 1) repeatBuyers180d += 1;
    }

    const activeInStockSkus = listings.length;
    const freshCount = listings.filter((l) => {
      const ref = l.rateConfirmedAt ?? l.updatedAt;
      return ref.getTime() >= d7.getTime();
    }).length;
    const freshListingsRatio =
      activeInStockSkus > 0 ? Number((freshCount / activeInStockSkus).toFixed(3)) : 1;

    await prisma.sellerMetricsSnapshot.upsert({
      where: { storeId },
      create: {
        storeId,
        sellerProfileId: store.sellerProfileId,
        ordersReceived90d,
        ordersAccepted90d,
        ordersDelivered90d,
        ordersOnTime90d,
        sellerCancelled90d,
        ordersCompleted30d,
        verifiedReviewsCount,
        verifiedRatingAvg,
        uniqueBuyers180d: customerOrderCount180d.size,
        repeatBuyers180d,
        freshListingsRatio,
        activeInStockSkus,
        computedAt: now
      },
      update: {
        sellerProfileId: store.sellerProfileId,
        ordersReceived90d,
        ordersAccepted90d,
        ordersDelivered90d,
        ordersOnTime90d,
        sellerCancelled90d,
        ordersCompleted30d,
        verifiedReviewsCount,
        verifiedRatingAvg,
        uniqueBuyers180d: customerOrderCount180d.size,
        repeatBuyers180d,
        freshListingsRatio,
        activeInStockSkus,
        computedAt: now
      }
    });
  } catch {
    // Non-blocking: never fail orders/reviews when snapshot table is not migrated or DB offline
  }
}

export async function loadSellerMetricsMap(
  storeIds: readonly string[]
): Promise<Map<string, SellerMetricsInput>> {
  const map = new Map<string, SellerMetricsInput>();
  if (storeIds.length === 0) return map;

  try {
    const rows = await prisma.sellerMetricsSnapshot.findMany({
      where: { storeId: { in: Array.from(new Set(storeIds)) } }
    });
    for (const row of rows) {
      map.set(row.storeId, {
        storeId: row.storeId,
        sellerProfileId: row.sellerProfileId,
        ordersReceived90d: row.ordersReceived90d,
        ordersAccepted90d: row.ordersAccepted90d,
        ordersDelivered90d: row.ordersDelivered90d,
        ordersOnTime90d: row.ordersOnTime90d,
        sellerCancelled90d: row.sellerCancelled90d,
        ordersCompleted30d: row.ordersCompleted30d,
        verifiedReviewsCount: row.verifiedReviewsCount,
        verifiedRatingAvg: toNum(row.verifiedRatingAvg, 0),
        uniqueBuyers180d: row.uniqueBuyers180d,
        repeatBuyers180d: row.repeatBuyers180d,
        freshListingsRatio: toNum(row.freshListingsRatio, 1),
        activeInStockSkus: row.activeInStockSkus
      });
    }
  } catch (error) {
    if (!isSchemaMissing(error)) {
      // Fallback gracefully to empty defaults in local/test modes
    }
  }

  for (const id of storeIds) {
    if (!map.has(id)) {
      map.set(id, emptySellerMetrics(id));
    }
  }

  return map;
}

export async function loadRankingWeightsMap(): Promise<Map<string, RankingWeightPreset>> {
  const map = new Map<string, RankingWeightPreset>();
  map.set("branded", DEFAULT_RANKING_WEIGHT_PRESETS.branded);
  map.set("bulk_local", DEFAULT_RANKING_WEIGHT_PRESETS.bulk_local);

  try {
    const rows = await prisma.rankingWeight.findMany();
    for (const row of rows) {
      map.set(row.presetKey, {
        presetKey: row.presetKey,
        label: row.label,
        wPrice: toNum(row.wPrice, 0.25),
        wDistance: toNum(row.wDistance, 0.2),
        wReliability: toNum(row.wReliability, 0.22),
        wRating: toNum(row.wRating, 0.16),
        wVelocity: toNum(row.wVelocity, 0.09),
        wFreshness: toNum(row.wFreshness, 0.08),
        distanceDecayKm: row.distanceDecayKm,
        coldStartBoostPts: toNum(row.coldStartBoostPts, 8),
        coldStartDays: row.coldStartDays,
        bayesianPriorMean: toNum(row.bayesianPriorMean, 4.1),
        bayesianPriorCount: row.bayesianPriorCount,
        updatedAt: row.updatedAt.toISOString()
      });
    }
  } catch {
    // Use defaults when table is not migrated or offline
  }

  return map;
}

export type ActiveCampaignRecord = {
  id: string;
  sellerProfileId: string;
  storeId: string;
  storeProductId: string | null;
  categorySlug: string | null;
  placement: string;
  badgeLabel: "Featured" | "Sponsored";
  targetRadiusKm: number;
  startsAt: Date;
  endsAt: Date;
  status: string;
  tier: SubscriptionTier;
  subscriptionStatus: string;
  subscriptionStartsAt: Date;
  subscriptionEndsAt: Date;
};

export async function loadActiveCampaignsForPlacement(
  placement: CampaignPlacement,
  categorySlug?: string | null,
  now = new Date()
): Promise<ActiveCampaignRecord[]> {
  try {
    const rows = await prisma.promotionCampaign.findMany({
      where: {
        status: "ACTIVE",
        placement,
        startsAt: { lte: now },
        endsAt: { gt: now },
        ...(categorySlug ? { OR: [{ categorySlug }, { categorySlug: null }] } : {}),
        subscription: {
          status: "ACTIVE",
          startsAt: { lte: now },
          endsAt: { gt: now }
        }
      },
      include: {
        subscription: {
          select: {
            tier: true,
            status: true,
            startsAt: true,
            endsAt: true
          }
        }
      }
    });

    return rows
      .filter((r) => Boolean(r.subscription))
      .map((r) => ({
        id: r.id,
        sellerProfileId: r.sellerProfileId,
        storeId: r.storeId,
        storeProductId: r.storeProductId,
        categorySlug: r.categorySlug,
        placement: r.placement,
        badgeLabel: r.badgeLabel === "Sponsored" ? "Sponsored" : "Featured",
        targetRadiusKm: r.targetRadiusKm,
        startsAt: r.startsAt,
        endsAt: r.endsAt,
        status: r.status,
        tier: r.subscription!.tier,
        subscriptionStatus: r.subscription!.status,
        subscriptionStartsAt: r.subscription!.startsAt,
        subscriptionEndsAt: r.subscription!.endsAt
      }));
  } catch {
    return [];
  }
}

export async function loadListingOrders30dMap(
  storeProductIds: readonly string[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (storeProductIds.length === 0) return counts;
  try {
    const d30 = new Date(Date.now() - 30 * 86_400_000);
    const grouped = await prisma.orderItem.groupBy({
      by: ["storeProductId"],
      where: {
        storeProductId: { in: Array.from(new Set(storeProductIds)) },
        order: {
          status: OrderStatus.DELIVERED,
          createdAt: { gte: d30 }
        }
      },
      _count: { _all: true }
    });
    for (const row of grouped) {
      counts.set(row.storeProductId, row._count._all);
    }
  } catch {
    // Non-fatal fallback
  }
  return counts;
}
