import { Router } from "express";
import { z } from "zod";
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  adminAssignSubscriptionSchema,
  adminCreateCampaignSchema,
  adminCrossSellRuleSchema,
  rankingEventBatchSchema,
  rankingWeightUpdateSchema,
  type SubscriptionTier
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { optionalAuth } from "../../middleware/auth.js";
import { parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import { evaluatePromotionQualityGate } from "./ranking.math.js";
import { loadRankingWeightsMap, loadSellerMetricsMap } from "./seller-metrics.service.js";
import { getComplementarySuggestions } from "./suggestions.service.js";

export const rankingRouter = Router();
export const adminRankingRouter = Router();

// ─── Public / Storefront Ranking Endpoints ───────────────────────────────────

rankingRouter.get("/suggestions", async (req, res, next) => {
  try {
    const rawSource = typeof req.query.sourceCategory === "string" ? req.query.sourceCategory : "";
    const rawMulti = typeof req.query.sourceCategories === "string" ? req.query.sourceCategories : "";
    const sourceCategories = [
      ...(rawSource ? [rawSource] : []),
      ...rawMulti.split(",").map((s) => s.trim()).filter(Boolean)
    ];

    const excludeProductIds =
      typeof req.query.excludeProductIds === "string"
        ? req.query.excludeProductIds.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
    const cartStoreIds =
      typeof req.query.cartStoreIds === "string"
        ? req.query.cartStoreIds.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
    const latitude = parseCoordinate(req.query.latitude) ?? undefined;
    const longitude = parseCoordinate(req.query.longitude) ?? undefined;
    const city = typeof req.query.city === "string" ? req.query.city.trim() : undefined;
    const limit = Math.min(12, Math.max(1, Number(req.query.limit || 6)));

    const data = await getComplementarySuggestions({
      sourceCategories,
      excludeProductIds,
      cartStoreIds,
      latitude,
      longitude,
      city,
      limit
    });

    return sendOk(res, data);
  } catch (error) {
    next(error);
  }
});

rankingRouter.post("/events", optionalAuth, async (req, res, next) => {
  try {
    const input = rankingEventBatchSchema.parse(req.body);
    const userId = req.user?.id ?? null;

    try {
      await prisma.rankingEvent.createMany({
        data: input.events.map((ev) => ({
          eventType: ev.eventType,
          visitorId: ev.visitorId ?? null,
          sessionKey: ev.sessionKey ?? null,
          userId,
          storeProductId: ev.storeProductId ?? null,
          storeId: ev.storeId ?? null,
          campaignId: ev.campaignId ?? null,
          categorySlug: ev.categorySlug ?? null,
          surface: ev.surface,
          position: ev.position ?? null,
          isPromoted: Boolean(ev.isPromoted),
          organicScore: ev.organicScore ?? null,
          distanceKm: ev.distanceKm ?? null,
          landedPriceMinor: ev.landedPriceMinor ?? null
        }))
      });

      const impressionCampaignIds = Array.from(
        new Set(
          input.events
            .filter((e) => e.eventType === "IMPRESSION" && e.campaignId)
            .map((e) => e.campaignId!)
        )
      );
      const clickCampaignIds = Array.from(
        new Set(
          input.events
            .filter((e) => e.eventType === "CLICK" && e.campaignId)
            .map((e) => e.campaignId!)
        )
      );

      if (impressionCampaignIds.length > 0) {
        await prisma.promotionCampaign.updateMany({
          where: { id: { in: impressionCampaignIds } },
          data: { impressionsCount: { increment: 1 } }
        });
      }
      if (clickCampaignIds.length > 0) {
        await prisma.promotionCampaign.updateMany({
          where: { id: { in: clickCampaignIds } },
          data: { clicksCount: { increment: 1 } }
        });
      }
    } catch {
      // Non-blocking when ranking tables are unmigrated or DB offline
    }

    return sendOk(res, { recorded: input.events.length }, 201);
  } catch (error) {
    next(error);
  }
});

// ─── Admin Ranking Weights Management ────────────────────────────────────────

adminRankingRouter.get("/ranking/weights", async (_req, res, next) => {
  try {
    const map = await loadRankingWeightsMap();
    return sendOk(res, Array.from(map.values()));
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.put("/ranking/weights/:presetKey", async (req, res, next) => {
  try {
    const presetKey = z.string().trim().min(2).max(60).parse(req.params.presetKey);
    const input = rankingWeightUpdateSchema.parse(req.body);

    const saved = await prisma.rankingWeight.upsert({
      where: { presetKey },
      create: {
        presetKey,
        label: input.label || presetKey,
        wPrice: input.wPrice,
        wDistance: input.wDistance,
        wReliability: input.wReliability,
        wRating: input.wRating,
        wVelocity: input.wVelocity,
        wFreshness: input.wFreshness,
        distanceDecayKm: input.distanceDecayKm,
        coldStartBoostPts: input.coldStartBoostPts,
        coldStartDays: input.coldStartDays,
        bayesianPriorMean: input.bayesianPriorMean,
        bayesianPriorCount: input.bayesianPriorCount,
        updatedById: req.user!.id
      },
      update: {
        ...(input.label ? { label: input.label } : {}),
        wPrice: input.wPrice,
        wDistance: input.wDistance,
        wReliability: input.wReliability,
        wRating: input.wRating,
        wVelocity: input.wVelocity,
        wFreshness: input.wFreshness,
        distanceDecayKm: input.distanceDecayKm,
        coldStartBoostPts: input.coldStartBoostPts,
        coldStartDays: input.coldStartDays,
        bayesianPriorMean: input.bayesianPriorMean,
        bayesianPriorCount: input.bayesianPriorCount,
        updatedById: req.user!.id
      }
    });

    await prisma.auditLog
      .create({
        data: {
          actorId: req.user!.id,
          action: "RANKING_WEIGHTS_UPDATED",
          target: presetKey,
          metadata: input as any
        }
      })
      .catch(() => {});

    return sendOk(res, {
      presetKey: saved.presetKey,
      label: saved.label,
      wPrice: Number(saved.wPrice),
      wDistance: Number(saved.wDistance),
      wReliability: Number(saved.wReliability),
      wRating: Number(saved.wRating),
      wVelocity: Number(saved.wVelocity),
      wFreshness: Number(saved.wFreshness),
      distanceDecayKm: saved.distanceDecayKm,
      coldStartBoostPts: Number(saved.coldStartBoostPts),
      coldStartDays: saved.coldStartDays,
      bayesianPriorMean: Number(saved.bayesianPriorMean),
      bayesianPriorCount: saved.bayesianPriorCount,
      updatedAt: saved.updatedAt.toISOString()
    });
  } catch (error) {
    next(error);
  }
});

// ─── Admin Subscriptions & Featured Campaigns ────────────────────────────────

async function ensurePlanIdForTier(tier: SubscriptionTier): Promise<string> {
  const spec = DEFAULT_SUBSCRIPTION_PLANS[tier];
  const plan = await prisma.subscriptionPlan.upsert({
    where: { tier },
    create: {
      tier,
      name: spec.name,
      monthlyPriceMinor: spec.monthlyPriceMinor,
      maxPromotedListings: spec.maxPromotedListings,
      allowedPlacements: [...spec.allowedPlacements],
      maxPromoRadiusKm: spec.maxPromoRadiusKm,
      slotPriority: spec.slotPriority,
      badgeText: spec.badgeText,
      isActive: true
    },
    update: {},
    select: { id: true }
  });
  return plan.id;
}

adminRankingRouter.get("/ranking/subscriptions", async (_req, res, next) => {
  try {
    const now = new Date();
    const subs = await prisma.sellerSubscription.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        sellerProfile: {
          include: {
            stores: { select: { id: true, isActive: true } }
          }
        }
      }
    });

    const storeIds = subs.flatMap((s) => s.sellerProfile.stores.map((st) => st.id));
    const metricsMap = await loadSellerMetricsMap(storeIds);

    const formatted = subs.map((s) => {
      const primaryStore = s.sellerProfile.stores[0];
      const metrics = primaryStore
        ? metricsMap.get(primaryStore.id)
        : undefined;
      const qualityGate = evaluatePromotionQualityGate(
        {
          verificationStatus: s.sellerProfile.verificationStatus,
          isSuspended: s.sellerProfile.isSuspended,
          fraudFlagged: s.sellerProfile.fraudFlagged,
          storeIsActive: primaryStore?.isActive ?? false,
          subscriptionStatus: s.status,
          subscriptionStartsAt: s.startsAt,
          subscriptionEndsAt: s.endsAt
        },
        metrics ?? {
          storeId: primaryStore?.id ?? "",
          sellerProfileId: s.sellerProfileId,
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
        },
        now
      );

      return {
        id: s.id,
        sellerProfileId: s.sellerProfileId,
        businessName: s.sellerProfile.businessName || s.sellerProfile.contactPerson,
        sellerId: s.sellerProfile.sellerId,
        tier: s.tier,
        status: s.status,
        startsAt: s.startsAt.toISOString(),
        endsAt: s.endsAt.toISOString(),
        isCurrentlyActive:
          s.status === "ACTIVE" && s.startsAt <= now && s.endsAt > now,
        paymentReference: s.paymentReference,
        notes: s.notes,
        qualityGate
      };
    });

    return sendOk(res, formatted);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.post("/ranking/subscriptions", async (req, res, next) => {
  try {
    const input = adminAssignSubscriptionSchema.parse(req.body);
    const seller = await prisma.sellerProfile.findFirst({
      where: {
        OR: [{ id: input.sellerProfileId }, { sellerId: input.sellerProfileId }]
      },
      select: { id: true, businessName: true, contactPerson: true }
    });
    if (!seller) {
      throw new HttpError(404, "SELLER_NOT_FOUND", "Partner profile not found.");
    }

    const planId = await ensurePlanIdForTier(input.tier);
    const startsAt = input.startsAt ? new Date(input.startsAt) : new Date();
    const endsAt = new Date(input.endsAt);

    // Expire previous ACTIVE subscriptions for this seller before activating the new tier
    const created = await prisma.$transaction(async (tx) => {
      await tx.sellerSubscription.updateMany({
        where: { sellerProfileId: seller.id, status: "ACTIVE" },
        data: { status: "CANCELLED" }
      });
      return tx.sellerSubscription.create({
        data: {
          sellerProfileId: seller.id,
          planId,
          tier: input.tier,
          status: "ACTIVE",
          startsAt,
          endsAt,
          assignedByAdminId: req.user!.id,
          paymentReference: input.paymentReference ?? null,
          notes: input.notes ?? null
        }
      });
    });

    return sendCreated(res, created);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.patch("/ranking/subscriptions/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(["ACTIVE", "EXPIRED", "CANCELLED", "PENDING"]).optional(),
        endsAt: z.string().datetime().optional()
      })
      .parse(req.body);

    const updated = await prisma.sellerSubscription.update({
      where: { id: req.params.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.endsAt ? { endsAt: new Date(body.endsAt) } : {})
      }
    });
    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.get("/ranking/campaigns", async (_req, res, next) => {
  try {
    const now = new Date();
    const campaigns = await prisma.promotionCampaign.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        sellerProfile: { select: { id: true, businessName: true, contactPerson: true, verificationStatus: true, isSuspended: true, fraudFlagged: true } },
        store: { select: { id: true, name: true, isActive: true } },
        storeProduct: { select: { id: true, isActive: true, stockQuantity: true, priceMinor: true, deliveryRadiusKm: true, product: { select: { name: true } } } },
        subscription: { select: { tier: true, status: true, startsAt: true, endsAt: true } }
      }
    });

    const metricsMap = await loadSellerMetricsMap(campaigns.map((c) => c.storeId));

    const formatted = campaigns.map((c) => {
      const metrics = metricsMap.get(c.storeId) ?? {
        storeId: c.storeId,
        sellerProfileId: c.sellerProfileId,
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

      const gate = evaluatePromotionQualityGate(
        {
          verificationStatus: c.sellerProfile.verificationStatus,
          isSuspended: c.sellerProfile.isSuspended,
          fraudFlagged: c.sellerProfile.fraudFlagged,
          storeIsActive: c.store.isActive,
          listingIsActive: c.storeProduct?.isActive,
          stockQuantity: c.storeProduct?.stockQuantity,
          priceMinor: c.storeProduct?.priceMinor,
          deliveryRadiusKm: c.storeProduct?.deliveryRadiusKm,
          targetRadiusKm: c.targetRadiusKm,
          subscriptionStatus: c.subscription?.status ?? "EXPIRED",
          subscriptionStartsAt: c.subscription?.startsAt,
          subscriptionEndsAt: c.subscription?.endsAt,
          campaignStatus: c.status,
          campaignStartsAt: c.startsAt,
          campaignEndsAt: c.endsAt
        },
        metrics,
        now
      );

      return {
        id: c.id,
        sellerProfileId: c.sellerProfileId,
        businessName: c.sellerProfile.businessName || c.sellerProfile.contactPerson,
        storeId: c.storeId,
        storeName: c.store.name,
        storeProductId: c.storeProductId,
        productName: c.storeProduct?.product?.name ?? null,
        categorySlug: c.categorySlug,
        placement: c.placement,
        title: c.title,
        offerText: c.offerText,
        badgeLabel: c.badgeLabel,
        targetRadiusKm: c.targetRadiusKm,
        status: c.status,
        startsAt: c.startsAt.toISOString(),
        endsAt: c.endsAt.toISOString(),
        impressionsCount: c.impressionsCount,
        clicksCount: c.clicksCount,
        isCurrentlyLive: gate.eligible,
        qualityGate: gate
      };
    });

    return sendOk(res, formatted);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.post("/ranking/campaigns", async (req, res, next) => {
  try {
    const input = adminCreateCampaignSchema.parse(req.body);
    const now = new Date();
    const activeSub = await prisma.sellerSubscription.findFirst({
      where: {
        sellerProfileId: input.sellerProfileId,
        status: "ACTIVE",
        startsAt: { lte: now },
        endsAt: { gt: now }
      },
      orderBy: { endsAt: "desc" }
    });

    if (!activeSub) {
      throw new HttpError(
        400,
        "ACTIVE_SUBSCRIPTION_REQUIRED",
        "Assign an active Basic, Pro, or Pro Ultra subscription to this seller first."
      );
    }

    const planSpec = DEFAULT_SUBSCRIPTION_PLANS[activeSub.tier];
    if (!planSpec.allowedPlacements.includes(input.placement)) {
      throw new HttpError(
        400,
        "PLACEMENT_NOT_IN_TIER",
        `${planSpec.name} does not include '${input.placement}' placement.`
      );
    }

    const created = await prisma.promotionCampaign.create({
      data: {
        sellerProfileId: input.sellerProfileId,
        storeId: input.storeId,
        subscriptionId: activeSub.id,
        storeProductId: input.storeProductId ?? null,
        categorySlug: input.categorySlug ?? null,
        placement: input.placement,
        title: input.title ?? null,
        offerText: input.offerText ?? null,
        badgeLabel: input.badgeLabel,
        targetRadiusKm: Math.min(input.targetRadiusKm, planSpec.maxPromoRadiusKm),
        status: "ACTIVE",
        startsAt: input.startsAt ? new Date(input.startsAt) : now,
        endsAt: new Date(input.endsAt)
      }
    });

    return sendCreated(res, created);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.patch("/ranking/campaigns/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        status: z.enum(["ACTIVE", "PAUSED", "EXPIRED", "REJECTED"]).optional(),
        endsAt: z.string().datetime().optional()
      })
      .parse(req.body);

    const updated = await prisma.promotionCampaign.update({
      where: { id: req.params.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.endsAt ? { endsAt: new Date(body.endsAt) } : {})
      }
    });
    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.delete("/ranking/campaigns/:id", async (req, res, next) => {
  try {
    await prisma.promotionCampaign.delete({ where: { id: req.params.id } });
    return sendOk(res, { id: req.params.id, deleted: true });
  } catch (error) {
    next(error);
  }
});

// ─── Admin Cross-Sell Pairings ───────────────────────────────────────────────

adminRankingRouter.get("/ranking/cross-sell", async (_req, res, next) => {
  try {
    const rules = await prisma.categoryCrossSellRule.findMany({
      orderBy: [{ sourceCategorySlug: "asc" }, { priority: "asc" }]
    });
    return sendOk(
      res,
      rules.map((r) => ({
        id: r.id,
        sourceCategorySlug: r.sourceCategorySlug,
        targetCategorySlug: r.targetCategorySlug,
        priority: r.priority,
        reasonLabel: r.reasonLabel,
        isActive: r.isActive,
        updatedAt: r.updatedAt.toISOString()
      }))
    );
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.post("/ranking/cross-sell", async (req, res, next) => {
  try {
    const input = adminCrossSellRuleSchema.parse(req.body);
    const saved = await prisma.categoryCrossSellRule.upsert({
      where: {
        sourceCategorySlug_targetCategorySlug: {
          sourceCategorySlug: input.sourceCategorySlug.toLowerCase(),
          targetCategorySlug: input.targetCategorySlug.toLowerCase()
        }
      },
      create: {
        sourceCategorySlug: input.sourceCategorySlug.toLowerCase(),
        targetCategorySlug: input.targetCategorySlug.toLowerCase(),
        priority: input.priority,
        reasonLabel: input.reasonLabel,
        isActive: input.isActive
      },
      update: {
        priority: input.priority,
        reasonLabel: input.reasonLabel,
        isActive: input.isActive
      }
    });
    return sendCreated(res, saved);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.patch("/ranking/cross-sell/:id", async (req, res, next) => {
  try {
    const body = z
      .object({
        priority: z.coerce.number().int().min(1).max(20).optional(),
        reasonLabel: z.string().trim().min(3).max(160).optional(),
        isActive: z.boolean().optional()
      })
      .parse(req.body);

    const updated = await prisma.categoryCrossSellRule.update({
      where: { id: req.params.id },
      data: body
    });
    return sendOk(res, updated);
  } catch (error) {
    next(error);
  }
});

adminRankingRouter.delete("/ranking/cross-sell/:id", async (req, res, next) => {
  try {
    await prisma.categoryCrossSellRule.delete({ where: { id: req.params.id } });
    return sendOk(res, { id: req.params.id, deleted: true });
  } catch (error) {
    next(error);
  }
});
