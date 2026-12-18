import { Router } from "express";
import type { StoreSortOption } from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { calculateDistanceKm, isMissingColumnError, parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendOk } from "../../utils/http.js";
import { rankNearbyStores } from "../ranking/ranking.service.js";

export const storesRouter = Router();

function parseStoreSort(raw: unknown): StoreSortOption {
  if (raw === "nearest" || raw === "top_rated" || raw === "recommended") return raw;
  return "recommended";
}

storesRouter.get("/", async (_req, res, next) => {
  try {
    const stores = await prisma.store.findMany({
      where: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" } },
      include: {
        sellerProfile: { select: { businessName: true, verificationStatus: true } },
        storeProducts: { where: { isActive: true }, take: 3, include: { product: true } }
      },
      orderBy: { createdAt: "desc" }
    });
    return sendOk(res, stores);
  } catch (error) {
    next(error);
  }
});

storesRouter.get("/nearby", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" && req.query.city.trim() !== "" ? req.query.city.trim() : undefined;
    const customerLat = parseCoordinate(req.query.latitude);
    const customerLng = parseCoordinate(req.query.longitude);
    const sort = parseStoreSort(req.query.sort);

    const sellerSelect = {
      businessName: true,
      verificationStatus: true,
      verifiedAt: true,
      isSuspended: true,
      fraudFlagged: true
    };
    const legacySellerSelect = {
      businessName: true,
      verificationStatus: true
    };

    if (customerLat !== null && customerLng !== null) {
      let allStores: any[];
      try {
        allStores = await prisma.store.findMany({
          where: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" } },
          include: {
            sellerProfile: { select: sellerSelect },
            storeProducts: { where: { isActive: true, stockQuantity: { gt: 0 } }, select: { deliveryRadiusKm: true } }
          }
        });
      } catch (err) {
        if (
          !isMissingColumnError(err, "deliveryRadiusKm") &&
          !isMissingColumnError(err, "verified_at") &&
          !isMissingColumnError(err, "is_suspended") &&
          !isMissingColumnError(err, "fraud_flagged")
        ) {
          throw err;
        }
        allStores = await prisma.store.findMany({
          where: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" } },
          include: {
            sellerProfile: { select: legacySellerSelect }
          }
        });
      }

      const nearbyCandidates = allStores
        .map(({ storeProducts, ...store }) => {
          if (store.sellerProfile?.isSuspended) return null;
          const sLat = parseCoordinate(store.latitude);
          const sLng = parseCoordinate(store.longitude);
          // Effective store reach is the max of its serviceRadiusKm and any active product's deliveryRadiusKm
          const maxProductRadius = Array.isArray(storeProducts)
            ? storeProducts.reduce((max: number, sp: { deliveryRadiusKm?: number | null }) => Math.max(max, sp.deliveryRadiusKm ?? 0), 0)
            : 0;
          const effectiveRadiusKm = Math.max(store.serviceRadiusKm ?? 25, maxProductRadius);

          if (sLat !== null && sLng !== null) {
            const distanceKm = calculateDistanceKm(customerLat, customerLng, sLat, sLng);
            return {
              ...store,
              serviceRadiusKm: effectiveRadiusKm,
              distanceKm,
              inRange: distanceKm <= effectiveRadiusKm
            };
          }

          const cityMatches = Boolean(
            city && store.city.toLowerCase().includes(city.toLowerCase())
          );
          return {
            ...store,
            serviceRadiusKm: effectiveRadiusKm,
            distanceKm: null as number | null,
            inRange: cityMatches
          };
        })
        .filter((s): s is NonNullable<typeof s> => Boolean(s && s.inRange))
        .map(({ inRange: _inRange, ...rest }) => rest);

      const rankedNearby = await rankNearbyStores(nearbyCandidates, { sort });
      return sendOk(res, rankedNearby.slice(0, 12), 200, { provider: "geo", city: city || "Nearby", sort });
    }

    let stores: any[] = [];
    try {
      stores = city
        ? await prisma.store.findMany({
            where: { isActive: true, city: { contains: city, mode: "insensitive" }, sellerProfile: { verificationStatus: "APPROVED" } },
            include: { sellerProfile: { select: sellerSelect } },
            take: 24
          })
        : [];

      if (stores.length === 0) {
        stores = await prisma.store.findMany({
          where: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" } },
          include: { sellerProfile: { select: sellerSelect } },
          take: 24
        });
      }
    } catch {
      stores = city
        ? await prisma.store.findMany({
            where: { isActive: true, city: { contains: city, mode: "insensitive" }, sellerProfile: { verificationStatus: "APPROVED" } },
            include: { sellerProfile: { select: legacySellerSelect } },
            take: 24
          })
        : [];

      if (stores.length === 0) {
        stores = await prisma.store.findMany({
          where: { isActive: true, sellerProfile: { verificationStatus: "APPROVED" } },
          include: { sellerProfile: { select: legacySellerSelect } },
          take: 24
        });
      }
    }

    const rankedStores = await rankNearbyStores(
      stores
        .filter((s) => !s.sellerProfile?.isSuspended)
        .map((s) => ({ ...s, distanceKm: null as number | null })),
      { sort }
    );
    return sendOk(res, rankedStores.slice(0, 12), 200, { provider: "manual", city: city || "All", sort });
  } catch (error) {
    next(error);
  }
});

storesRouter.get("/:id", async (req, res, next) => {
  try {
    const store = await prisma.store.findUnique({
      where: { id: req.params.id },
      include: {
        sellerProfile: { select: { businessName: true, verificationStatus: true } },
        storeProducts: {
          where: { isActive: true },
          include: { product: { include: { images: true } } }
        }
      }
    });
    if (!store) throw new HttpError(404, "STORE_NOT_FOUND", "Store not found");
    return sendOk(res, store);
  } catch (error) {
    next(error);
  }
});
