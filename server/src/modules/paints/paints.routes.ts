import { Router } from "express";
import { randomUUID } from "node:crypto";
import {
  buyerConfirmShadeSchema,
  computeEffectivePaintPrice,
  createShadeConfirmationSchema,
  dealerQuoteShadeSchema,
  dealerShadeStatusSchema,
  partnerCustomPaintFamilySchema,
  partnerPaintRulesBatchSchema,
  partnerPaintSkuOverrideSchema,
  partnerPaintSkuOverridesBatchSchema,
  plumbingQuoteRequestSchema,
  plumbingQuoteResponseSchema,
  type PaintBaseType,
  type PaintFinishType,
  type PaintMode,
  type PaintSubCategory,
  type PaintTier
} from "@etukas/shared";
import { Role } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { calculateDistanceKm, parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import { mapQuoteRequest } from "../plumbing/plumbing.store.js";
import {
  getPaintFamilyDetail,
  getPaintsCatalog,
  getPartnerPaintSetup,
  mapPaintOverride,
  mapPaintRule,
  mapShadeConfirmation
} from "./paints.store.js";

export const paintsRouter = Router();
export const sellerPaintsRouter = Router();

// ─── Public Storefront Routes (/api/v1/paints) ───────────────────────────────

paintsRouter.get("/catalog", async (req, res, next) => {
  try {
    const modeRaw = typeof req.query.mode === "string" ? req.query.mode.trim() : "";
    const mode: PaintMode | undefined =
      modeRaw === "finishes" || modeRaw === "prep_waterproofing" ? modeRaw : undefined;
    const subCategory =
      typeof req.query.subCategory === "string" && req.query.subCategory !== "all"
        ? (req.query.subCategory.trim() as PaintSubCategory)
        : undefined;
    const tier =
      typeof req.query.tier === "string" && req.query.tier !== "all"
        ? (req.query.tier.trim() as PaintTier)
        : undefined;
    const finishType =
      typeof req.query.finishType === "string" && req.query.finishType !== "all"
        ? (req.query.finishType.trim() as PaintFinishType)
        : undefined;
    const baseType =
      typeof req.query.baseType === "string" && req.query.baseType !== "all"
        ? (req.query.baseType.trim() as PaintBaseType)
        : undefined;
    const sortRaw = typeof req.query.sort === "string" ? req.query.sort : "recommended";
    const sort =
      sortRaw === "nearest" || sortRaw === "price_asc" || sortRaw === "unit_price_asc"
        ? sortRaw
        : "recommended";

    const data = await getPaintsCatalog({
      mode,
      subCategory,
      brand: typeof req.query.brand === "string" ? req.query.brand.trim() : undefined,
      tier,
      finishType,
      baseType,
      waterproofingProblem:
        typeof req.query.waterproofingProblem === "string"
          ? req.query.waterproofingProblem.trim()
          : undefined,
      tintingOnly: req.query.tintingOnly === "true",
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

paintsRouter.get("/brands", async (_req, res, next) => {
  try {
    const [activeRules, customFamilies, overrides] = await Promise.all([
      prisma.partnerTradeRule.findMany({
        where: {
          domain: "paints",
          isActive: true,
          partner: { verificationStatus: "APPROVED", isSuspended: false }
        },
        select: { brandName: true, subCategory: true }
      }),
      prisma.tradeMasterFamily.findMany({
        where: {
          domain: "paints",
          isActive: true,
          partnerId: { not: null }
        },
        select: { brandName: true, mode: true, subCategory: true, partnerId: true }
      }),
      prisma.partnerTradeSkuOverride.findMany({
        where: {
          isInStock: true,
          customPrice: { not: null },
          partner: { verificationStatus: "APPROVED", isSuspended: false },
          masterSku: { family: { domain: "paints", isActive: true } }
        },
        select: {
          masterSku: {
            select: { family: { select: { brandName: true, mode: true, subCategory: true } } }
          }
        }
      })
    ]);

    const map = new Map<string, { brandName: string; modes: Set<string>; subCategories: Set<string> }>();
    const addEntry = (brandName: string, mode: string | null, subCategory: string) => {
      const entry = map.get(brandName) ?? {
        brandName,
        modes: new Set<string>(),
        subCategories: new Set<string>()
      };
      if (mode) entry.modes.add(mode);
      entry.subCategories.add(subCategory);
      map.set(brandName, entry);
    };

    for (const r of activeRules) {
      addEntry(r.brandName, null, r.subCategory);
    }
    for (const f of customFamilies) {
      addEntry(f.brandName, f.mode, f.subCategory);
    }
    for (const ov of overrides) {
      const fam = ov.masterSku?.family;
      if (fam) addEntry(fam.brandName, fam.mode, fam.subCategory);
    }

    return sendOk(
      res,
      Array.from(map.values())
        .sort((a, b) => a.brandName.localeCompare(b.brandName))
        .map((v) => ({
          brandName: v.brandName,
          modes: Array.from(v.modes),
          subCategories: Array.from(v.subCategories)
        }))
    );
  } catch (error) {
    next(error);
  }
});

paintsRouter.get("/families/:slug", async (req, res, next) => {
  try {
    const detail = await getPaintFamilyDetail(req.params.slug, {
      latitude: parseCoordinate(req.query.latitude) ?? undefined,
      longitude: parseCoordinate(req.query.longitude) ?? undefined
    });
    if (!detail) {
      throw new HttpError(404, "PAINT_FAMILY_NOT_FOUND", "Paint product family not found.");
    }
    return sendOk(res, detail);
  } catch (error) {
    next(error);
  }
});

// ─── Customer Custom Shade Confirmation Flow ─────────────────────────────────

paintsRouter.post("/shade-confirmations", requireAuth, async (req, res, next) => {
  try {
    const input = createShadeConfirmationSchema.parse(req.body);
    const sku = await prisma.tradeMasterSku.findUnique({
      where: { id: input.masterSkuId },
      include: { family: true }
    });
    if (!sku || sku.family.domain !== "paints") {
      throw new HttpError(404, "PAINT_SKU_NOT_FOUND", "Paint pack SKU not found.");
    }

    const rule = await prisma.partnerTradeRule.findUnique({
      where: {
        partnerId_domain_brandName_subCategory: {
          partnerId: input.partnerId,
          domain: "paints",
          brandName: sku.family.brandName,
          subCategory: sku.family.subCategory
        }
      },
      include: { partner: { select: { userId: true } } }
    });

    if (!rule || !rule.isActive || !rule.hasTintingMachine) {
      throw new HttpError(
        400,
        "TINTING_MACHINE_REQUIRED",
        "Selected dealer does not have an active tinting machine for this brand."
      );
    }

    const override = await prisma.partnerTradeSkuOverride.findUnique({
      where: {
        partnerId_masterSkuId: {
          partnerId: input.partnerId,
          masterSkuId: sku.id
        }
      }
    });

    const basePricing = computeEffectivePaintPrice(
      Number(sku.mrp),
      Number(sku.packSizeValue),
      Number(rule.defaultDiscountPct),
      override?.customPrice != null ? Number(override.customPrice) : null
    );

    const created = await prisma.paintShadeConfirmation.create({
      data: {
        customerId: req.user!.id,
        partnerId: input.partnerId,
        masterSkuId: sku.id,
        quantity: input.quantity,
        shadeCode: input.shadeCode.toUpperCase(),
        shadeName: input.shadeName ?? null,
        shadeTier: input.shadeTier,
        baseUnitPrice: basePricing.effectiveBasePrice,
        status: "pending_dealer",
        nonReturnableAck: false
      },
      include: {
        partner: {
          select: {
            businessName: true,
            stores: { select: { id: true, name: true, city: true }, take: 1 }
          }
        },
        masterSku: { include: { family: true } }
      }
    });

    if (rule.partner?.userId) {
      void prisma.notification
        .create({
          data: {
            userId: rule.partner.userId,
            title: "New Custom Paint Shade Request",
            body: `Quote tint charge for ${sku.family.brandName} shade ${input.shadeCode.toUpperCase()} (${sku.variantLabel} × ${input.quantity}).`
          }
        })
        .catch(() => {});
    }

    return sendCreated(res, mapShadeConfirmation(created));
  } catch (error) {
    next(error);
  }
});

paintsRouter.get("/shade-confirmations/my", requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.paintShadeConfirmation.findMany({
      where: { customerId: req.user!.id },
      orderBy: { createdAt: "desc" },
      include: {
        partner: {
          select: {
            businessName: true,
            stores: { select: { id: true, name: true, city: true }, take: 1 }
          }
        },
        masterSku: { include: { family: true } }
      }
    });
    return sendOk(res, rows.map(mapShadeConfirmation));
  } catch (error) {
    next(error);
  }
});

paintsRouter.patch("/shade-confirmations/:id/confirm", requireAuth, async (req, res, next) => {
  try {
    const input = buyerConfirmShadeSchema.parse(req.body);
    const existing = await prisma.paintShadeConfirmation.findUnique({
      where: { id: req.params.id },
      include: { partner: { select: { userId: true } } }
    });
    if (!existing) {
      throw new HttpError(404, "SHADE_CONFIRMATION_NOT_FOUND", "Shade request not found.");
    }
    if (existing.customerId !== req.user!.id) {
      throw new HttpError(403, "FORBIDDEN", "Only the requesting buyer can confirm this shade.");
    }
    if (existing.status !== "quoted_awaiting_buyer") {
      throw new HttpError(
        400,
        "SHADE_NOT_QUOTED",
        "Dealer must provide the tinting charge before confirmation."
      );
    }

    const updated = await prisma.paintShadeConfirmation.update({
      where: { id: existing.id },
      data: {
        status: "buyer_confirmed_locked",
        nonReturnableAck: input.nonReturnableAck
      },
      include: {
        partner: {
          select: {
            businessName: true,
            stores: { select: { id: true, name: true, city: true }, take: 1 }
          }
        },
        masterSku: { include: { family: true } }
      }
    });

    if (existing.partner?.userId) {
      void prisma.notification
        .create({
          data: {
            userId: existing.partner.userId,
            title: "Shade Confirmed & Locked for Mixing",
            body: `Buyer locked shade ${existing.shadeCode} (non-returnable acknowledged). Ready to tint & dispatch.`
          }
        })
        .catch(() => {});
    }

    return sendOk(res, mapShadeConfirmation(updated));
  } catch (error) {
    next(error);
  }
});

// ─── Painter's List Quote Workflow (shared table, domain = 'paints') ────────

paintsRouter.post("/quotes", requireAuth, async (req, res, next) => {
  try {
    const input = plumbingQuoteRequestSchema.parse(req.body);
    const created = await prisma.plumbingQuoteRequest.create({
      data: {
        domain: "paints",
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

    void prisma.partnerTradeRule
      .findMany({
        where: { isActive: true, domain: "paints", partner: { verificationStatus: "APPROVED" } },
        select: { partner: { select: { userId: true } } },
        distinct: ["partnerId"]
      })
      .then((partners) => {
        const userIds = Array.from(new Set(partners.map((p) => p.partner.userId)));
        if (userIds.length === 0) return;
        return prisma.notification.createMany({
          data: userIds.map((userId) => ({
            userId,
            title: "New Painter's List Quote Request",
            body: `A buyer in ${input.locationText} uploaded a paint & putty list requesting a quote.`
          }))
        });
      })
      .catch(() => {});

    return sendCreated(res, mapQuoteRequest(created));
  } catch (error) {
    next(error);
  }
});

paintsRouter.get("/quotes/my", requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.plumbingQuoteRequest.findMany({
      where: { customerId: req.user!.id, domain: "paints" },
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

paintsRouter.patch("/quotes/:id/accept", requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.plumbingQuoteRequest.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new HttpError(404, "QUOTE_NOT_FOUND", "Quote request not found.");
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

// ─── Partner Dashboard Paints Studio (/api/v1/seller/paints) ─────────────────

sellerPaintsRouter.use(requireAuth, requireRole(Role.SELLER, Role.MANUFACTURER, Role.ADMIN));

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

sellerPaintsRouter.get("/catalog-setup", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    return sendOk(res, await getPartnerPaintSetup(profile.id));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.put("/rules", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const body = partnerPaintRulesBatchSchema.parse(req.body);
    const saved = await Promise.all(
      body.rules.map((rule) =>
        prisma.partnerTradeRule.upsert({
          where: {
            partnerId_domain_brandName_subCategory: {
              partnerId: profile.id,
              domain: "paints",
              brandName: rule.brandName,
              subCategory: rule.subCategory
            }
          },
          create: {
            partnerId: profile.id,
            domain: "paints",
            brandName: rule.brandName,
            subCategory: rule.subCategory,
            defaultDiscountPct: rule.defaultDiscountPct,
            hasTintingMachine: rule.hasTintingMachine,
            isActive: rule.isActive
          },
          update: {
            defaultDiscountPct: rule.defaultDiscountPct,
            hasTintingMachine: rule.hasTintingMachine,
            isActive: rule.isActive
          }
        })
      )
    );
    return sendOk(res, saved.map(mapPaintRule));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.put("/sku-overrides", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const body = partnerPaintSkuOverridesBatchSchema.parse(req.body);
    const saved = await Promise.all(
      body.overrides.map((ov) =>
        prisma.partnerTradeSkuOverride.upsert({
          where: { partnerId_masterSkuId: { partnerId: profile.id, masterSkuId: ov.masterSkuId } },
          create: {
            partnerId: profile.id,
            masterSkuId: ov.masterSkuId,
            customPrice: ov.customPrice ?? null,
            isInStock: ov.isInStock,
            leadTimeHours: ov.leadTimeHours,
            deliveryAvailable: ov.deliveryAvailable,
            pickupAvailable: ov.pickupAvailable
          },
          update: {
            customPrice: ov.customPrice ?? null,
            isInStock: ov.isInStock,
            leadTimeHours: ov.leadTimeHours,
            deliveryAvailable: ov.deliveryAvailable,
            pickupAvailable: ov.pickupAvailable
          }
        })
      )
    );
    return sendOk(res, saved.map(mapPaintOverride));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.put("/sku-overrides/:masterSkuId", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = partnerPaintSkuOverrideSchema.parse(req.body);
    const sku = await prisma.tradeMasterSku.findUnique({ where: { id: req.params.masterSkuId } });
    if (!sku) throw new HttpError(404, "PAINT_SKU_NOT_FOUND", "Master paint SKU not found.");

    const saved = await prisma.partnerTradeSkuOverride.upsert({
      where: { partnerId_masterSkuId: { partnerId: profile.id, masterSkuId: sku.id } },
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
    return sendOk(res, mapPaintOverride(saved));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.post("/custom-families", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = partnerCustomPaintFamilySchema.parse(req.body);
    const slugBase = `${input.brandName}-${input.name}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);

    const created = await prisma.tradeMasterFamily.create({
      data: {
        domain: "paints",
        slug: `${slugBase}-${randomUUID().slice(0, 6)}`,
        mode: input.mode,
        subCategory: input.subCategory,
        brandName: input.brandName,
        seriesName: input.seriesName ?? null,
        tier: input.tier,
        finishType: input.finishType,
        baseType: input.baseType,
        coverageSqftPerUnit: input.coverageSqftPerUnit ?? null,
        recommendedCoats: input.recommendedCoats,
        warrantyYears: input.warrantyYears ?? null,
        shadePricingMode: input.shadePricingMode,
        isSealedFactoryPack: input.isSealedFactoryPack,
        name: input.name,
        imageUrl: input.imageUrl ?? null,
        specsJson: (input.specsJson ?? {}) as any,
        partnerId: profile.id,
        isActive: true,
        skus: {
          create: input.skus.map((sku, idx) => ({
            skuCode: `PCUS-${profile.id.slice(-4).toUpperCase()}-${randomUUID().slice(0, 6).toUpperCase()}`,
            variantLabel: sku.variantLabel,
            packSizeValue: sku.packSizeValue,
            packUnit: sku.packUnit,
            mrp: sku.mrp,
            weightKg: sku.weightKg ?? null,
            sortOrder: idx
          }))
        }
      },
      include: { skus: true }
    });

    // Save explicit per-SKU overrides so the partner's exact prices go live immediately
    // without activating unrelated seeded master catalog products for the same brand.
    for (let i = 0; i < input.skus.length; i++) {
      const inp = input.skus[i];
      const dbSku = created.skus[i];
      if (!dbSku) continue;
      await prisma.partnerTradeSkuOverride.create({
        data: {
          partnerId: profile.id,
          masterSkuId: dbSku.id,
          customPrice: inp.customPrice ?? inp.mrp,
          isInStock: true,
          leadTimeHours: inp.leadTimeHours,
          deliveryAvailable: true,
          pickupAvailable: true
        }
      });
    }

    return sendCreated(res, created);
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.get("/shade-confirmations", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const rows = await prisma.paintShadeConfirmation.findMany({
      where: { partnerId: profile.id },
      orderBy: { createdAt: "desc" },
      include: {
        customer: { select: { name: true } },
        partner: {
          select: {
            businessName: true,
            stores: { select: { id: true, name: true, city: true }, take: 1 }
          }
        },
        masterSku: { include: { family: true } }
      }
    });
    return sendOk(res, rows.map(mapShadeConfirmation));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.patch("/shade-confirmations/:id/quote", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = dealerQuoteShadeSchema.parse(req.body);
    const existing = await prisma.paintShadeConfirmation.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.partnerId !== profile.id) {
      throw new HttpError(404, "SHADE_CONFIRMATION_NOT_FOUND", "Shade request not found.");
    }

    const baseUnit = Number(existing.baseUnitPrice);
    const finalTotalAmount = Number(((baseUnit + input.tintChargePerUnit) * existing.quantity).toFixed(2));
    const updated = await prisma.paintShadeConfirmation.update({
      where: { id: existing.id },
      data: {
        tintChargePerUnit: input.tintChargePerUnit,
        finalTotalAmount,
        status: "quoted_awaiting_buyer"
      },
      include: {
        customer: { select: { name: true } },
        partner: {
          select: {
            businessName: true,
            stores: { select: { id: true, name: true, city: true }, take: 1 }
          }
        },
        masterSku: { include: { family: true } }
      }
    });

    void prisma.notification
      .create({
        data: {
          userId: existing.customerId,
          title: "Custom Shade Quote Ready",
          body: `Tinting quote for shade ${existing.shadeCode} is ₹${Math.round(finalTotalAmount).toLocaleString("en-IN")}. Confirm to lock & order.`
        }
      })
      .catch(() => {});

    return sendOk(res, mapShadeConfirmation(updated));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.patch("/shade-confirmations/:id/status", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = dealerShadeStatusSchema.parse(req.body);
    const existing = await prisma.paintShadeConfirmation.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.partnerId !== profile.id) {
      throw new HttpError(404, "SHADE_CONFIRMATION_NOT_FOUND", "Shade request not found.");
    }

    if (input.status === "mixed_dispatched" && existing.status !== "buyer_confirmed_locked") {
      throw new HttpError(
        400,
        "SHADE_NOT_LOCKED",
        "Buyer must confirm and acknowledge non-returnable policy before mixing."
      );
    }

    const updated = await prisma.paintShadeConfirmation.update({
      where: { id: existing.id },
      data: { status: input.status },
      include: {
        customer: { select: { name: true } },
        partner: {
          select: {
            businessName: true,
            stores: { select: { id: true, name: true, city: true }, take: 1 }
          }
        },
        masterSku: { include: { family: true } }
      }
    });
    return sendOk(res, mapShadeConfirmation(updated));
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.get("/quotes", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const store = profile.stores?.[0];
    const storeLat = parseCoordinate(store?.latitude);
    const storeLng = parseCoordinate(store?.longitude);

    const rows = await prisma.plumbingQuoteRequest.findMany({
      where: { domain: "paints", status: { in: ["open", "quoted", "accepted"] } },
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

    return sendOk(
      res,
      rows.map((r) => {
        const lat = parseCoordinate(r.lat);
        const lng = parseCoordinate(r.lng);
        const dist =
          storeLat !== null && storeLng !== null && lat !== null && lng !== null
            ? Number(calculateDistanceKm(storeLat, storeLng, lat, lng).toFixed(1))
            : null;
        return mapQuoteRequest(r, dist);
      })
    );
  } catch (error) {
    next(error);
  }
});

sellerPaintsRouter.post("/quotes/:requestId/respond", async (req, res, next) => {
  try {
    const profile = await resolveSellerProfile(req.user!.id);
    const input = plumbingQuoteResponseSchema.parse(req.body);
    const request = await prisma.plumbingQuoteRequest.findUnique({
      where: { id: req.params.requestId }
    });
    if (!request) throw new HttpError(404, "QUOTE_REQUEST_NOT_FOUND", "Quote request not found.");

    const response = await prisma.plumbingQuoteResponse.upsert({
      where: { requestId_partnerId: { requestId: request.id, partnerId: profile.id } },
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
          title: "New Paint Quote Received",
          body: `A verified paint dealer quoted ₹${Math.round(input.totalQuoteAmount).toLocaleString("en-IN")} (${input.deliveryEta}) for your Painter's List.`
        }
      })
      .catch(() => {});

    return sendCreated(res, response);
  } catch (error) {
    next(error);
  }
});
