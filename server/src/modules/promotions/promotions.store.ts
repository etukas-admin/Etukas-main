import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { PartnerPromotion } from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { calculateDistanceKm, parseCoordinate } from "../../utils/geo.js";
import { loadTechnicians } from "../technicians/technicians.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROMOTIONS_AUDIT_ACTION = "PARTNER_STORE_PROMOTION";
const PROMOTIONS_FILE = path.resolve(__dirname, "../../../data/promotions.json");

export interface StoredPartnerPromotion extends PartnerPromotion {
  verificationStatus?: "PENDING" | "APPROVED" | "REJECTED";
}

const promotionsMemoryStore = new Map<string, StoredPartnerPromotion>();
let initializedFromDisk = false;

function initPromotionsFromDisk(): void {
  if (initializedFromDisk) return;
  initializedFromDisk = true;
  try {
    if (fs.existsSync(PROMOTIONS_FILE)) {
      const raw = fs.readFileSync(PROMOTIONS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item?.id) {
            promotionsMemoryStore.set(String(item.id), item as StoredPartnerPromotion);
          }
        }
      }
    }
  } catch {
    // Ignore read errors in serverless environments
  }
}

function persistPromotionsToDisk(): void {
  if (process.env.VITEST) return;
  try {
    const dir = path.dirname(PROMOTIONS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const all = Array.from(promotionsMemoryStore.values());
    fs.writeFileSync(PROMOTIONS_FILE, JSON.stringify(all, null, 2), "utf8");
  } catch {
    // Non-fatal on read-only serverless filesystems; PostgreSQL is primary store
  }
}

export function resetPromotionsMemoryForTests(): void {
  promotionsMemoryStore.clear();
  initializedFromDisk = true;
}

/**
 * Evaluates whether a partner promotion is visible to a customer based strictly
 * on the partner's selected promotion radius (in km).
 */
export function evaluatePromotionRadius(
  promo: Pick<PartnerPromotion, "latitude" | "longitude" | "storeCity" | "radiusKm">,
  customer: { latitude?: number | null; longitude?: number | null; city?: string | null }
): { inRange: boolean; distanceKm: number | null } {
  const radiusKm = Math.max(1, Math.min(500, Math.round(Number(promo.radiusKm) || 25)));
  const cLat = parseCoordinate(customer.latitude);
  const cLng = parseCoordinate(customer.longitude);
  const pLat = parseCoordinate(promo.latitude);
  const pLng = parseCoordinate(promo.longitude);

  if (cLat !== null && cLng !== null) {
    if (pLat !== null && pLng !== null) {
      const distanceKm = calculateDistanceKm(cLat, cLng, pLat, pLng);
      return {
        inRange: distanceKm <= radiusKm,
        distanceKm
      };
    }

    const customerCity = (customer.city ?? "").trim().toLowerCase();
    const promoCity = (promo.storeCity ?? "").trim().toLowerCase();
    if (customerCity && promoCity) {
      const matches = promoCity.includes(customerCity) || customerCity.includes(promoCity);
      return { inRange: matches, distanceKm: null };
    }
    return { inRange: false, distanceKm: null };
  }

  const customerCity = (customer.city ?? "").trim().toLowerCase();
  const promoCity = (promo.storeCity ?? "").trim().toLowerCase();
  if (customerCity && promoCity) {
    const matches = promoCity.includes(customerCity) || customerCity.includes(promoCity);
    return { inRange: matches, distanceKm: null };
  }

  return { inRange: true, distanceKm: null };
}

export async function loadAllPromotions(): Promise<StoredPartnerPromotion[]> {
  initPromotionsFromDisk();
  const merged = new Map<string, StoredPartnerPromotion>();

  // 1. Primary durable store: PostgreSQL AuditLog entries with action = PARTNER_STORE_PROMOTION
  try {
    const rows = await prisma.auditLog.findMany({
      where: { action: PROMOTIONS_AUDIT_ACTION },
      orderBy: { createdAt: "desc" },
      take: 250
    });
    for (const row of rows) {
      if (row.metadata && typeof row.metadata === "object") {
        const meta = row.metadata as unknown as StoredPartnerPromotion;
        const id = meta.id || row.id;
        if (id && !merged.has(id)) {
          const normalized = { ...meta, id };
          merged.set(id, normalized);
          promotionsMemoryStore.set(id, normalized);
        }
      }
    }
  } catch {
    // Fallback to memory/disk when DB is offline in local/test mode
  }

  // 2. Include in-memory records (and overlay newer updates in memory)
  for (const [id, memPromo] of promotionsMemoryStore.entries()) {
    const existing = merged.get(id);
    if (!existing || new Date(memPromo.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      merged.set(id, memPromo);
    }
  }

  return Array.from(merged.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function savePromotion(
  promo: StoredPartnerPromotion,
  actorUserId?: string | null
): Promise<StoredPartnerPromotion> {
  initPromotionsFromDisk();
  promotionsMemoryStore.set(promo.id, promo);
  persistPromotionsToDisk();

  const safeActorId = actorUserId && !actorUserId.startsWith("tech-") ? actorUserId : null;

  try {
    const existing = await prisma.auditLog.findUnique({ where: { id: promo.id }, select: { id: true } });
    if (existing) {
      await prisma.auditLog.update({
        where: { id: promo.id },
        data: {
          target: promo.storeId,
          metadata: promo as any
        }
      });
    } else {
      await prisma.auditLog.create({
        data: {
          id: promo.id,
          actorId: safeActorId,
          action: PROMOTIONS_AUDIT_ACTION,
          target: promo.storeId,
          metadata: promo as any
        }
      });
    }
  } catch {
    // Non-fatal when DB is offline in local/test environments
  }

  return promo;
}

export async function deletePromotionById(promoId: string): Promise<boolean> {
  initPromotionsFromDisk();
  const existedInMem = promotionsMemoryStore.delete(promoId);
  persistPromotionsToDisk();

  let deletedInDb = false;
  try {
    const res = await prisma.auditLog.deleteMany({
      where: {
        action: PROMOTIONS_AUDIT_ACTION,
        OR: [{ id: promoId }, { target: promoId }]
      }
    });
    deletedInDb = res.count > 0;
  } catch {
    // Non-fatal when DB is offline
  }

  return existedInMem || deletedInDb;
}

export async function getSpotlightPromotions(params: {
  latitude?: number;
  longitude?: number;
  city?: string;
  limit?: number;
}): Promise<PartnerPromotion[]> {
  const all = await loadAllPromotions();
  const activePromos = all.filter((p) => p.isActive);
  if (activePromos.length === 0) return [];

  // Enrich with live Store & SellerProfile coordinates/verification from PostgreSQL when available
  const storeIds = Array.from(
    new Set(activePromos.map((p) => p.storeId).filter((id) => Boolean(id) && !id.startsWith("store-tech-")))
  );
  const liveStoreMap = new Map<
    string,
    {
      name: string;
      city: string;
      state: string;
      latitude: number | null;
      longitude: number | null;
      storeImageUrl: string | null;
      isActive: boolean;
      verificationStatus: string;
      sampleProductImageUrl: string | null;
    }
  >();

  let dbConnected = false;
  if (storeIds.length > 0) {
    try {
      const stores = await prisma.store.findMany({
        where: { id: { in: storeIds } },
        include: {
          sellerProfile: { select: { verificationStatus: true } },
          storeProducts: {
            where: { isActive: true },
            take: 1,
            orderBy: { updatedAt: "desc" },
            include: {
              product: {
                include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } }
              }
            }
          }
        }
      });
      dbConnected = true;
      for (const st of stores) {
        const firstImg = st.storeProducts?.[0]?.product?.images?.[0];
        const sampleProductImageUrl = firstImg
          ? firstImg.url && firstImg.url.trim() !== ""
            ? firstImg.url
            : `/api/v1/products/${firstImg.productId}/images/${firstImg.id}`
          : null;

        liveStoreMap.set(st.id, {
          name: st.name,
          city: st.city,
          state: st.state,
          latitude: parseCoordinate(st.latitude),
          longitude: parseCoordinate(st.longitude),
          storeImageUrl: st.storeImageUrl ?? null,
          isActive: st.isActive,
          verificationStatus: st.sellerProfile?.verificationStatus ?? "PENDING",
          sampleProductImageUrl
        });
      }
    } catch {
      dbConnected = false;
    }
  }

  const technicians = loadTechnicians();
  const matched: PartnerPromotion[] = [];

  for (const promo of activePromos) {
    let resolvedLat = parseCoordinate(promo.latitude);
    let resolvedLng = parseCoordinate(promo.longitude);
    let resolvedCity = promo.storeCity;
    let resolvedState = promo.storeState;
    let resolvedStoreName = promo.storeName;
    let resolvedLogoUrl = promo.storeLogoUrl ?? null;
    let resolvedImageUrl = promo.imageUrl ?? null;
    let isVerifiedAndActive = (promo.verificationStatus ?? "APPROVED") === "APPROVED";

    const liveStore = liveStoreMap.get(promo.storeId);
    if (liveStore) {
      resolvedStoreName = liveStore.name || resolvedStoreName;
      resolvedCity = liveStore.city || resolvedCity;
      resolvedState = liveStore.state || resolvedState;
      if (liveStore.latitude !== null && liveStore.longitude !== null) {
        resolvedLat = liveStore.latitude;
        resolvedLng = liveStore.longitude;
      }
      resolvedLogoUrl = liveStore.storeImageUrl || resolvedLogoUrl;
      resolvedImageUrl = resolvedImageUrl || liveStore.sampleProductImageUrl || liveStore.storeImageUrl;
      isVerifiedAndActive = liveStore.isActive && liveStore.verificationStatus === "APPROVED";
    } else if (promo.isTechnician) {
      const tech = technicians.find(
        (t) =>
          t.id === promo.sellerProfileId ||
          (promo.sellerId && t.partnerId.toLowerCase() === promo.sellerId.toLowerCase())
      );
      if (tech) {
        resolvedLat = parseCoordinate(tech.latitude) ?? resolvedLat;
        resolvedLng = parseCoordinate(tech.longitude) ?? resolvedLng;
        resolvedCity = tech.city || resolvedCity;
        resolvedState = tech.state || resolvedState;
        resolvedLogoUrl = tech.avatar || resolvedLogoUrl;
        resolvedImageUrl = resolvedImageUrl || tech.avatar;
        isVerifiedAndActive = (tech.verificationStatus ?? "APPROVED") === "APPROVED";
      }
    } else if (dbConnected && !promo.storeId.startsWith("demo-")) {
      // Store was deleted or missing in connected DB
      isVerifiedAndActive = (promo.verificationStatus ?? "PENDING") === "APPROVED";
    }

    if (!isVerifiedAndActive) continue;

    const { inRange, distanceKm } = evaluatePromotionRadius(
      {
        latitude: resolvedLat,
        longitude: resolvedLng,
        storeCity: resolvedCity,
        radiusKm: promo.radiusKm
      },
      {
        latitude: params.latitude,
        longitude: params.longitude,
        city: params.city
      }
    );

    if (!inRange) continue;

    const { verificationStatus: _vs, ...publicPromo } = promo;
    matched.push({
      ...publicPromo,
      storeName: resolvedStoreName,
      storeCity: resolvedCity,
      storeState: resolvedState,
      latitude: resolvedLat,
      longitude: resolvedLng,
      storeLogoUrl: resolvedLogoUrl,
      imageUrl: resolvedImageUrl || "/images/pngimages/cement.webp",
      distanceKm
    });
  }

  matched.sort((a, b) => {
    const distA = typeof a.distanceKm === "number" ? a.distanceKm : Number.POSITIVE_INFINITY;
    const distB = typeof b.distanceKm === "number" ? b.distanceKm : Number.POSITIVE_INFINITY;
    if (distA !== distB) return distA - distB;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  return matched.slice(0, params.limit ?? 12);
}
