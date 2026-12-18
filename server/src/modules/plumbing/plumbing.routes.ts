import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
  partnerCustomPlumbingFamilySchema,
  partnerPlumbingRulesBatchSchema,
  partnerSkuOverrideSchema,
  plumbingQuoteRequestSchema,
  plumbingQuoteResponseSchema,
  type PlumbingMode,
  type PlumbingSubCategory,
  type PlumbingSystemType
} from "@etukas/shared";
import { Role } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { calculateDistanceKm, parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import {
  getPartnerPlumbingSetup,
  getPlumbingCatalog,
  getPlumbingFamilyDetail,
  mapPlumbingOverride,
  mapPlumbingRule,
  mapQuoteRequest
} from "./plumbing.store.js";

export const plumbingRouter = Router();
export const sellerPlumbingRouter = Router();

// ─── Public Storefront Routes (/api/v1/plumbing) ─────────────────────────────

plumbingRouter.get("/catalog", async (req, res, next) => {
  try {
    const modeRaw = typeof req.query.mode === "string" ? req.query.mode.trim() : "";
    const mode: PlumbingMode | undefined =
      modeRaw === "rough_in" || modeRaw === "bathware" ? modeRaw : undefined;
    const subCategory =
      typeof req.query.subCategory === "string" && req.query.subCategory !== "all"
        ? (req.query.subCategory.trim() as PlumbingSubCategory)
        : undefined;
    const systemType =
      typeof req.query.systemType === "string" && req.query.systemType !== "all"
        ? (req.query.systemType.trim() as PlumbingSystemType)
        : undefined;
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "recommended";
    const sort =
      sortRaw === "nearest" || sortRaw === "price_asc" || sortRaw === "price_desc"
        ? sortRaw
        : "recommended";

    const data = await getPlumbingCatalog({
      mode,
      subCategory,
      brand: typeof req.query.brand === "string" ? req.query.brand.trim() : undefined,
      systemType,
      trapType: typeof req.query.trapType === "string" ? req.query.trapType.trim() : undefined,
      mountType: typeof req.query.mountType === "string" ? req.query.mountType.trim() : undefined,
      finish: typeof req.query.finish === "string" ? req.query.finish.trim() : undefined,
      q: typeof req.query.q === "string" ? req.query.q.trim() : undefined,
      city: typeof req.query.city === "string" ? req.query.city.trim() : undefined,
      latitude: parseCoordinate(req.query.latitude) ?? undefined,
      longitude: parseCoordinate(req.query.longitude) ?? undefined,
      sort
    });

    return sendOk(res, data);
  } catch (error) {
    next(error);
  }
});

plumbingRouter.get("/brands", async (_req, res, next) => {
  try {
    const families = await prisma.plumbingMasterFamily.findMany({
      where: { isActive: true, partnerId: null },
      select: { brandName: true, mode: true, subCategory: true },
      orderBy: { brandName: "asc" }
    });
    const map = new Map<string, { brandName: string; modes: Set<string>; subCategories: Set<string> }>();
    for (const f of families) {
      const entry = map.get(f.brandName) ?? {
        brandName: f.brandName,
        modes: new Set(),
        subCategories: new Set()
      };
      entry.modes.add(f.mode);
      entry.subCategories.add(f.subCategory);
      map.set(f.brandName, entry);
    }
    return sendOk(
      res,
      Array.from(map.values()).map((v) => ({
        brandName: v.brandName,
        modes: Array.from(v.modes),
        subCategories: Array.from(v.subCategories)
      }))
    );
  } catch (error) {
    next(error);
  }
});

plumbingRouter.get("/families/:slug", async (req, res, next) => {
  try {
    const detail = await getPlumbingFamilyDetail(req.params.slug, {
      latitude: parseCoordinate(req.query.latitude) ?? undefined,
      longitude: parseCoordinate(req.query.longitude) ?? undefined
    });
    if (!detail) {
      throw new HttpError(404, "PLUMBING_FAMILY_NOT_FOUND", "Plumbing product family not found.");
    }
    return sendOk(res, detail);
  } catch (error) {
    next(error);
  }
});

// ─── Customer "Plumber's Slip" Quote Workflow ─────────────────────────────────

plumbingRouter.post("/quotes", requireAuth, async (req, res, next) => {
  try {
    const input = plumbingQuoteRequestSchema.parse(req.body);
    const created = await prisma.plumbingQuoteRequest.create({
      data: {
        domain: "plumbing",
        customerId: req.user!.id,
        imageUrl: input.imageUrl,
        notes: input.notes ?? null,
        locationText: input.locationText,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        status: "open"
      },
      include: { responses: true }
    });

    // Notify approved plumbing partners non-blockingly
    void prisma.partnerPlumbingRule
      .findMany({
        where: { isActive: true, partner: { verificationStatus: "APPROVED" } },
        select: { partner: { select: { userId: true } } },
        distinct: ["partnerId"]
      })
      .then((partners) => {
        const userIds = Array.from(new Set(partners.map((p) => p.partner.userId)));
        if (userIds.length === 0) return;
        return prisma.notification.createMany({
          data: userIds.map((userId) => ({
            userId,
            title: "New Plumber's Slip Quote Request",
            body: `A buyer in ${input.locationText} uploaded a plumbing material list requesting a quote.`
          }))
        });
      })
      .catch(() => {});

    return sendCreated(res, mapQuoteRequest(created));
  } catch (error) {
    next(error);
  }
});

plumbingRouter.get("/quotes/my", requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.plumbingQuoteRequest.findMany({
      where: { customerId: req.user!.id, domain: "plumbing" },
      orderBy: { createdAt: "desc" },
      include: {
        responses: {
          orderBy: { totalQuoteAmount: "asc" },
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        }
      }
    });
    return sendOk(res, rows.map((r) => mapQuoteRequest(r)));
  } catch (error) {
    next(error);
  }
});

plumbingRouter.patch("/quotes/:id/accept", requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.plumbingQuoteRequest.findUnique({
      where: { id: req.params.id }
    });
    if (!existing) {
      throw new HttpError(404, "QUOTE_NOT_FOUND", "Quote request not found.");
    }
    if (existing.customerId !== req.user!.id) {
      throw new HttpError(403, "FORBIDDEN", "Only the requesting buyer can accept this quote.");
    }
    const updated = await prisma.plumbingQuoteRequest.update({
      where: { id: existing.id },
      data: { status: "accepted" },
      include: {
        responses: {
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        }
      }
    });
    return sendOk(res, mapQuoteRequest(updated));
  } catch (error) {
    next(error);
  }
});

// ─── Partner Dashboard Plumbing Studio (/api/v1/seller/plumbing) ──────────────

sellerPlumbingRouter.use(requireAuth, requireRole(Role.SELLER, Role.MANUFACTURER, Role.ADMIN));

async function resolveSellerProfile(userId: string) {
  const profile = await prisma.sellerProfile.findFirst({
    where: { userId },
    include: { stores: { take: 1 } }
  });
  if (!profile) {
    throw new HttpError(404, "SELLER_PROFILE_NOT_FOUND", "Complete partner profile setup first.");
  }
  return profile;
}

sellerPlumbingRouter.get("/catalog-setup", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const setup = await getPartnerPlumbingSetup(profile.id);
    return sendOk(res, setup);
  } catch (error) {
    next(error);
  }
});

sellerPlumbingRouter.put("/rules", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const body = partnerPlumbingRulesBatchSchema.parse(req.body);

    const saved = await Promise.all(
      body.rules.map((rule) =>
        prisma.partnerPlumbingRule.upsert({
          where: {
            partnerId_brandName_subCategory_systemType: {
              partnerId: profile.id,
              brandName: rule.brandName,
              subCategory: rule.subCategory,
              systemType: rule.systemType
            }
          },
          create: {
            partnerId: profile.id,
            brandName: rule.brandName,
            subCategory: rule.subCategory,
            systemType: rule.systemType,
            defaultDiscountPct: rule.defaultDiscountPct,
            activeSizeTier: rule.activeSizeTier,
            isActive: rule.isActive
          },
          update: {
            defaultDiscountPct: rule.defaultDiscountPct,
            activeSizeTier: rule.activeSizeTier,
            isActive: rule.isActive
          }
        })
      )
    );

    return sendOk(res, saved.map(mapPlumbingRule));
  } catch (error) {
    next(error);
  }
});

sellerPlumbingRouter.put("/sku-overrides/:masterSkuId", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = partnerSkuOverrideSchema.parse(req.body);

    const sku = await prisma.plumbingMasterSku.findUnique({
      where: { id: req.params.masterSkuId }
    });
    if (!sku) {
      throw new HttpError(404, "PLUMBING_SKU_NOT_FOUND", "Master plumbing SKU not found.");
    }

    const saved = await prisma.partnerSkuOverride.upsert({
      where: {
        partnerId_masterSkuId: {
          partnerId: profile.id,
          masterSkuId: sku.id
        }
      },
      create: {
        partnerId: profile.id,
        masterSkuId: sku.id,
        customPrice: input.customPrice ?? null,
        isInStock: input.isInStock,
        leadTimeHours: input.leadTimeHours,
        deliveryAvailable: input.deliveryAvailable,
        pickupAvailable: input.pickupAvailable
      },
      update: {
        customPrice: input.customPrice ?? null,
        isInStock: input.isInStock,
        leadTimeHours: input.leadTimeHours,
        deliveryAvailable: input.deliveryAvailable,
        pickupAvailable: input.pickupAvailable
      }
    });

    return sendOk(res, mapPlumbingOverride(saved));
  } catch (error) {
    next(error);
  }
});

sellerPlumbingRouter.post("/custom-families", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = partnerCustomPlumbingFamilySchema.parse(req.body);

    const slugBase = `${input.brandName}-${input.name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);
    const slug = `${slugBase}-${randomUUID().slice(0, 6)}`;

    const created = await prisma.plumbingMasterFamily.create({
      data: {
        slug,
        mode: input.mode,
        subCategory: input.subCategory,
        brandName: input.brandName,
        systemType: input.systemType,
        name: input.name,
        collectionSeries: input.collectionSeries ?? null,
        standardCode: input.standardCode ?? null,
        imageUrl: input.imageUrl ?? null,
        specsJson: (input.specsJson ?? {}) as any,
        partnerId: profile.id,
        isActive: true,
        skus: {
          create: input.skus.map((sku, idx) => ({
            skuCode: `CUS-${profile.id.slice(-4).toUpperCase()}-${randomUUID().slice(0, 6).toUpperCase()}`,
            variantLabel: sku.variantLabel,
            sizeInch: sku.sizeInch ?? null,
            sizeMm: sku.sizeMm ?? null,
            pressureClass: sku.pressureClass ?? "NA",
            unitLabel: sku.unitLabel,
            mrp: sku.mrp,
            weightKg: sku.weightKg ?? null,
            isResidentialStandard: sku.isResidentialStandard,
            sortOrder: idx
          }))
        }
      },
      include: { skus: true }
    });

    // Auto-enable a 0% baseline rule for this partner's custom family brand/subcategory combo
    await prisma.partnerPlumbingRule.upsert({
      where: {
        partnerId_brandName_subCategory_systemType: {
          partnerId: profile.id,
          brandName: input.brandName,
          subCategory: input.subCategory,
          systemType: input.systemType
        }
      },
      create: {
        partnerId: profile.id,
        brandName: input.brandName,
        subCategory: input.subCategory,
        systemType: input.systemType,
        defaultDiscountPct: 0,
        activeSizeTier: "all",
        isActive: true
      },
      update: { isActive: true }
    });

    // Persist any per-SKU custom price / lead-time overrides
    for (let i = 0; i < input.skus.length; i++) {
      const inp = input.skus[i];
      const dbSku = created.skus[i];
      if (!dbSku) continue;
      if (inp.customPrice !== undefined && inp.customPrice !== null || inp.leadTimeHours > 0) {
        await prisma.partnerSkuOverride.create({
          data: {
            partnerId: profile.id,
            masterSkuId: dbSku.id,
            customPrice: inp.customPrice ?? null,
            isInStock: true,
            leadTimeHours: inp.leadTimeHours,
            deliveryAvailable: true,
            pickupAvailable: true
          }
        });
      }
    }

    return sendCreated(res, created);
  } catch (error) {
    next(error);
  }
});

sellerPlumbingRouter.get("/quotes", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const store = profile.stores?.[0];
    const storeLat = parseCoordinate(store?.latitude);
    const storeLng = parseCoordinate(store?.longitude);

    const rows = await prisma.plumbingQuoteRequest.findMany({
      where: { domain: "plumbing", status: { in: ["open", "quoted", "accepted"] } },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        customer: { select: { name: true } },
        responses: {
          where: { partnerId: profile.id },
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        }
      }
    });

    const mapped = rows.map((r) => {
      const lat = parseCoordinate(r.lat);
      const lng = parseCoordinate(r.lng);
      const dist =
        storeLat !== null && storeLng !== null && lat !== null && lng !== null
          ? Number(calculateDistanceKm(storeLat, storeLng, lat, lng).toFixed(1))
          : null;
      return mapQuoteRequest(r, dist);
    });

    return sendOk(res, mapped);
  } catch (error) {
    next(error);
  }
});

sellerPlumbingRouter.post("/quotes/:requestId/respond", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = plumbingQuoteResponseSchema.parse(req.body);

    const request = await prisma.plumbingQuoteRequest.findUnique({
      where: { id: req.params.requestId }
    });
    if (!request) {
      throw new HttpError(404, "QUOTE_REQUEST_NOT_FOUND", "Quote request not found.");
    }

    const response = await prisma.plumbingQuoteResponse.upsert({
      where: {
        requestId_partnerId: {
          requestId: request.id,
          partnerId: profile.id
        }
      },
      create: {
        requestId: request.id,
        partnerId: profile.id,
        totalQuoteAmount: input.totalQuoteAmount,
        estimateImageUrl: input.estimateImageUrl ?? null,
        partnerNotes: input.partnerNotes ?? null,
        deliveryEta: input.deliveryEta
      },
      update: {
        totalQuoteAmount: input.totalQuoteAmount,
        estimateImageUrl: input.estimateImageUrl ?? null,
        partnerNotes: input.partnerNotes ?? null,
        deliveryEta: input.deliveryEta
      }
    });

    if (request.status === "open") {
      await prisma.plumbingQuoteRequest.update({
        where: { id: request.id },
        data: { status: "quoted" }
      });
    }

    void prisma.notification
      .create({
        data: {
          userId: request.customerId,
          title: "New Plumbing Quote Received",
          body: `A verified dealer quoted ₹${Math.round(input.totalQuoteAmount).toLocaleString("en-IN")} (${input.deliveryEta}) for your Plumber's Slip.`
        }
      })
      .catch(() => {});

    return sendCreated(res, response);
  } catch (error) {
    next(error);
  }
});
