import {
  DEFAULT_CROSS_SELL_RULES,
  type ComplementarySuggestionItem,
  type ComplementarySuggestionsResponse
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { evaluateProductDeliveryRange, isMissingColumnError } from "../../utils/geo.js";
import { rankProductListings } from "./ranking.service.js";

function resolveImageUrl(item: {
  product: { id: string; images?: Array<{ id: string; productId: string; url: string }> };
}): string | null {
  const first = item.product?.images?.[0];
  if (!first) return null;
  if (first.url && first.url.trim() !== "") return first.url;
  return `/api/v1/products/${first.productId}/images/${first.id}`;
}

export async function getComplementarySuggestions(params: {
  sourceCategories: string[];
  excludeProductIds?: string[];
  cartStoreIds?: string[];
  latitude?: number;
  longitude?: number;
  city?: string;
  limit?: number;
}): Promise<ComplementarySuggestionsResponse> {
  const normalizedSources = Array.from(
    new Set(params.sourceCategories.map((c) => c.trim().toLowerCase()).filter(Boolean))
  );
  if (normalizedSources.length === 0) {
    return { sourceCategories: [], items: [] };
  }

  let rules: Array<{ targetCategorySlug: string; priority: number; reasonLabel: string }> = [];
  try {
    const dbRules = await prisma.categoryCrossSellRule.findMany({
      where: {
        sourceCategorySlug: { in: normalizedSources },
        isActive: true
      },
      orderBy: [{ priority: "asc" }, { updatedAt: "desc" }]
    });
    rules = dbRules.map((r) => ({
      targetCategorySlug: r.targetCategorySlug,
      priority: r.priority,
      reasonLabel: r.reasonLabel
    }));
  } catch {
    // Fallback to static defaults when table is unmigrated or offline
  }

  if (rules.length === 0) {
    rules = DEFAULT_CROSS_SELL_RULES.filter((r) =>
      normalizedSources.includes(r.sourceCategorySlug.toLowerCase())
    ).map((r) => ({
      targetCategorySlug: r.targetCategorySlug,
      priority: r.priority,
      reasonLabel: r.reasonLabel
    }));
  }

  // Exclude categories already present in cart when multiple sources are passed from cart
  const sourceSet = new Set(normalizedSources);
  const targetRules: Array<{ targetCategorySlug: string; reasonLabel: string }> = [];
  const seenTargets = new Set<string>();
  for (const r of rules) {
    const slug = r.targetCategorySlug.toLowerCase();
    if (sourceSet.has(slug) || seenTargets.has(slug)) continue;
    seenTargets.add(slug);
    targetRules.push({ targetCategorySlug: slug, reasonLabel: r.reasonLabel });
  }

  if (targetRules.length === 0) {
    return { sourceCategories: normalizedSources, items: [] };
  }

  const excludeIds = new Set(params.excludeProductIds ?? []);
  const cartStoreSet = new Set(params.cartStoreIds ?? []);
  const targetSlugs = targetRules.map((r) => r.targetCategorySlug);

  let rawCandidates: any[] = [];
  try {
    rawCandidates = await prisma.storeProduct.findMany({
      where: {
        isActive: true,
        stockQuantity: { gt: 0 },
        priceMinor: { gt: 0 },
        store: {
          isActive: true,
          sellerProfile: { verificationStatus: "APPROVED" }
        },
        product: {
          category: { slug: { in: targetSlugs } }
        }
      },
      include: {
        product: {
          include: {
            category: true,
            images: {
              select: { id: true, productId: true, url: true, altText: true, sortOrder: true },
              orderBy: { sortOrder: "asc" },
              take: 1
            }
          }
        },
        store: {
          include: {
            sellerProfile: {
              select: {
                id: true,
                verificationStatus: true
              }
            }
          }
        }
      },
      take: 80
    });
  } catch (err) {
    if (!isMissingColumnError(err, "deliveryRadiusKm")) {
      return { sourceCategories: normalizedSources, items: [] };
    }
    return { sourceCategories: normalizedSources, items: [] };
  }

  const deliverable = rawCandidates
    .filter((item) => !excludeIds.has(item.id))
    .map((item) => {
      const range = evaluateProductDeliveryRange({
        customerLat: params.latitude,
        customerLng: params.longitude,
        customerCity: params.city,
        storeLat: item.store.latitude,
        storeLng: item.store.longitude,
        storeCity: item.store.city,
        productRadiusKm: item.deliveryRadiusKm,
        storeRadiusKm: item.store.serviceRadiusKm
      });
      return {
        ...item,
        deliveryRadiusKm: range.deliveryRadiusKm,
        distanceKm: range.distanceKm,
        isDeliverable: range.isDeliverable
      };
    })
    .filter((item) => item.isDeliverable);

  const suggestions: ComplementarySuggestionItem[] = [];
  const limit = Math.max(1, Math.min(12, params.limit ?? 6));

  for (const rule of targetRules) {
    if (suggestions.length >= limit) break;
    const catCandidates = deliverable.filter(
      (c) => (c.product?.category?.slug ?? "").toLowerCase() === rule.targetCategorySlug
    );
    if (catCandidates.length === 0) continue;

    const ranked = await rankProductListings(catCandidates, {
      sort: "recommended",
      categorySlug: rule.targetCategorySlug,
      page: 1,
      pageSize: 6,
      skipPromotions: true
    });

    // Small same-yard delivery-saving boost when buyer already has an item from that store in cart
    const sortedForCart = [...ranked].sort((a, b) => {
      const aSame = cartStoreSet.has(a.storeId) ? 1 : 0;
      const bSame = cartStoreSet.has(b.storeId) ? 1 : 0;
      if (aSame !== bSame) return bSame - aSame;
      return 0;
    });

    for (const picked of sortedForCart.slice(0, 2)) {
      if (suggestions.length >= limit) break;
      suggestions.push({
        storeProductId: picked.id,
        productId: picked.product.id,
        productName: picked.product.name,
        unit: picked.product.unit,
        priceMinor: picked.priceMinor,
        discountMinor: picked.discountMinor ?? 0,
        estimatedLandedPriceMinor:
          picked.ranking.estimatedLandedPriceMinor ?? picked.priceMinor,
        imageUrl: resolveImageUrl(picked),
        categorySlug: picked.product.category?.slug ?? rule.targetCategorySlug,
        categoryName: picked.product.category?.name ?? rule.targetCategorySlug,
        reasonLabel: rule.reasonLabel,
        sameYardBonusApplied: cartStoreSet.has(picked.storeId),
        storeId: picked.storeId,
        storeName: picked.store.name,
        distanceKm: picked.distanceKm,
        deliveryRadiusKm: picked.deliveryRadiusKm,
        verifiedRating: picked.ranking.verifiedRating ?? null,
        reviewsCount: picked.ranking.reviewsCount
      });
    }
  }

  return {
    sourceCategories: normalizedSources,
    items: suggestions
  };
}
