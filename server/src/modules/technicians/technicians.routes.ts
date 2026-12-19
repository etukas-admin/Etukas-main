import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  computeTechnicianBookingEstimate,
  getTradeMeta,
  normalizeTradeSlug,
  plumbingQuoteRequestSchema,
  plumbingQuoteResponseSchema,
  technicianBookingSchema,
  technicianBookingStatusSchema,
  technicianProfileUpdateSchema,
  technicianRegistrationSchema,
  technicianReviewSchema,
  type PublicTechnician,
  type Technician,
  type TechnicianBookingInput,
  type TechnicianRegistrationInput
} from "@etukas/shared";
import { AdminNotificationType, Role, TechnicianBookingStatus, VerificationStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { optionalAuth, requireAuth, requireRole, verifyOnboardingToken } from "../../middleware/auth.js";
import { emailService } from "../../services/email.service.js";
import { calculateDistanceKm, parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import { mapQuoteRequest } from "../plumbing/plumbing.store.js";
import {
  cleanPhone,
  getTechnicianDetail,
  listApprovedTechnicians,
  mapBookingToDto,
  mapReviewToDto,
  mapTechnicianProfileToDto,
  recomputeTechnicianStats,
  TECHNICIAN_BOOKING_INCLUDE,
  TECHNICIAN_PROFILE_INCLUDE
} from "./technicians.store.js";

export { cleanPhone };
export const techniciansRouter = Router();

export function sanitizeTechnician(tech: Technician): PublicTechnician {
  return tech;
}

/**
 * Generates an automated Service Request ID:
 * ET<DistinctTradeCode><TechnicianInitial><6CryptoRandomDigits>
 */
export function generateServiceRequestId(category: string, technicianName: string): string {
  const trade = getTradeMeta(category || "others");
  const cleanName = (technicianName || "").replace(/^(Mr\.|Er\.|Dr\.|Sri|Smt)\s+/i, "").trim();
  const nameInitial = (cleanName[0] || "T").toUpperCase();
  const randomDigits = crypto.randomInt(100000, 1000000).toString();
  return `ET${trade.idCode}${nameInitial}${randomDigits}`;
}

function generatePartnerId(): string {
  return `TECH${crypto.randomInt(10000, 100000)}`;
}

function generateCompletionPin(): string {
  return crypto.randomInt(1000, 10000).toString();
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

const VALID_STATUS_TRANSITIONS: Record<TechnicianBookingStatus, TechnicianBookingStatus[]> = {
  REQUESTED: ["ACCEPTED", "DECLINED", "CANCELLED"],
  ACCEPTED: ["ON_THE_WAY", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
  ON_THE_WAY: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  DECLINED: [],
  CANCELLED: []
};

async function resolveSellerAndTechnician(userId: string) {
  const sellerProfile = await prisma.sellerProfile.findFirst({
    where: { userId },
    include: {
      stores: { take: 1 },
      technicianProfile: true
    }
  });
  return sellerProfile;
}

// ─── Public Discovery Routes ──────────────────────────────────────────────────

techniciansRouter.get("/", optionalAuth, async (req, res, next) => {
  try {
    const category = typeof req.query.category === "string" ? req.query.category.trim() : undefined;
    const group = typeof req.query.group === "string" ? req.query.group.trim() : undefined;
    const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
    const pricingMode = typeof req.query.pricingMode === "string" ? req.query.pricingMode.trim() : undefined;
    const availableToday = req.query.availableToday === "true";
    const maxDistance =
      typeof req.query.maxDistance === "string" && req.query.maxDistance.trim()
        ? Number(req.query.maxDistance)
        : undefined;
    const maxCharge =
      typeof req.query.maxCharge === "string" && req.query.maxCharge.trim()
        ? Number(req.query.maxCharge)
        : undefined;
    const sort = typeof req.query.sort === "string" ? req.query.sort : "recommended";
    const lat = parseCoordinate(req.query.lat);
    const lng = parseCoordinate(req.query.lng);

    const { items, total, outsideRadiusCount } = await listApprovedTechnicians({
      category,
      group,
      q,
      pricingMode,
      availableToday,
      maxDistance,
      maxCharge,
      lat,
      lng,
      sort,
      revealPhone: Boolean(req.user)
    });

    return sendOk(res, items, 200, {
      total,
      outsideRadiusCount,
      userLocation: lat != null && lng != null ? { latitude: lat, longitude: lng } : null
    });
  } catch (error) {
    next(error);
  }
});

// ─── Authenticated Technician Self-Service Routes ─────────────────────────────

techniciansRouter.patch("/me", requireAuth, requireRole(Role.SELLER), async (req, res, next) => {
  try {
    const input = technicianProfileUpdateSchema.parse(req.body);
    const seller = await resolveSellerAndTechnician(req.user!.id);
    if (!seller || !seller.technicianProfile) {
      throw new HttpError(404, "TECHNICIAN_NOT_FOUND", "Technician profile not found.");
    }

    const techId = seller.technicianProfile.id;
    const primaryCategory = input.categories?.length
      ? normalizeTradeSlug(input.categories[0])
      : seller.technicianProfile.primaryCategory;

    const updated = await prisma.$transaction(async (tx) => {
      if (input.name || input.businessName) {
        await tx.sellerProfile.update({
          where: { id: seller.id },
          data: {
            ...(input.name ? { contactPerson: input.name } : {}),
            ...(input.businessName ? { businessName: input.businessName } : {})
          }
        });
      }

      if (
        seller.stores[0] &&
        (input.businessName ||
          input.addressLine1 ||
          input.city ||
          input.state ||
          input.postalCode ||
          input.latitude !== undefined ||
          input.longitude !== undefined ||
          input.serviceRadiusKm !== undefined)
      ) {
        await tx.store.update({
          where: { id: seller.stores[0].id },
          data: {
            ...(input.businessName ? { name: input.businessName } : {}),
            ...(input.addressLine1 ? { addressLine1: input.addressLine1 } : {}),
            ...(input.city ? { city: input.city } : {}),
            ...(input.state ? { state: input.state } : {}),
            ...(input.postalCode ? { postalCode: input.postalCode } : {}),
            ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
            ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
            ...(input.serviceRadiusKm !== undefined ? { serviceRadiusKm: input.serviceRadiusKm } : {})
          }
        });
      }

      return tx.technicianProfile.update({
        where: { id: techId },
        data: {
          ...(input.categories ? { categories: input.categories, primaryCategory } : {}),
          ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
          ...(input.pricingMode !== undefined ? { pricingMode: input.pricingMode } : {}),
          ...(input.visitCharge !== undefined ? { visitCharge: input.visitCharge } : {}),
          ...(input.chargePerHour !== undefined ? { chargePerHour: input.chargePerHour } : {}),
          ...(input.chargePerDay !== undefined ? { chargePerDay: input.chargePerDay } : {}),
          ...(input.crewSize !== undefined ? { crewSize: input.crewSize } : {}),
          ...(input.serviceRadiusKm !== undefined ? { serviceRadiusKm: input.serviceRadiusKm } : {}),
          ...(input.workingHours !== undefined ? { workingHours: input.workingHours } : {}),
          ...(input.availableDays !== undefined ? { availableDays: input.availableDays } : {}),
          ...(input.isAvailableToday !== undefined ? { isAvailableToday: input.isAvailableToday } : {}),
          ...(input.experienceYears !== undefined ? { experienceYears: input.experienceYears } : {}),
          ...(input.bio !== undefined ? { bio: input.bio } : {}),
          ...(input.avatar !== undefined ? { avatarUrl: input.avatar } : {}),
          ...(input.kycBadges !== undefined ? { kycBadges: input.kycBadges } : {})
        },
        include: TECHNICIAN_PROFILE_INCLUDE
      });
    });

    return sendOk(res, mapTechnicianProfileToDto(updated, { revealPhone: true }));
  } catch (error) {
    next(error);
  }
});

techniciansRouter.get("/me/bookings", requireAuth, async (req, res, next) => {
  try {
    const seller = await resolveSellerAndTechnician(req.user!.id);
    if (!seller?.technicianProfile) {
      return sendOk(res, []);
    }

    const bookings = await prisma.technicianBooking.findMany({
      where: { technicianProfileId: seller.technicianProfile.id },
      include: TECHNICIAN_BOOKING_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 200
    });

    return sendOk(res, bookings.map((b) => mapBookingToDto(b, { includeCompletionPin: false })));
  } catch (error) {
    next(error);
  }
});

techniciansRouter.get("/customer/bookings", requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, mobile: true }
    });

    const orClauses: any[] = [{ customerId: req.user!.id }];
    if (user?.mobile) {
      orClauses.push({ customerId: null, customerPhone: user.mobile });
    }

    const bookings = await prisma.technicianBooking.findMany({
      where: { OR: orClauses },
      include: TECHNICIAN_BOOKING_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 200
    });

    return sendOk(res, bookings.map((b) => mapBookingToDto(b, { includeCompletionPin: true })));
  } catch (error) {
    next(error);
  }
});

// ─── Site Job Quotes ("Get 3 Quotes", shared table domain = 'technicians') ───

techniciansRouter.post("/quotes", requireAuth, async (req, res, next) => {
  try {
    const input = plumbingQuoteRequestSchema.parse(req.body);
    const created = await prisma.plumbingQuoteRequest.create({
      data: {
        domain: "technicians",
        customerId: req.user!.id,
        imageUrl: input.imageUrl,
        notes: input.notes ?? null,
        locationText: input.locationText,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        status: "open"
      },
      include: {
        responses: {
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { id: true, name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        }
      }
    });

    // Notify nearby verified technicians (non-blocking)
    void (async () => {
      try {
        const pros = await prisma.technicianProfile.findMany({
          where: { sellerProfile: { verificationStatus: VerificationStatus.APPROVED } },
          select: { sellerProfile: { select: { userId: true } } },
          take: 25
        });
        if (pros.length > 0) {
          await prisma.notification.createMany({
            data: pros.map((p) => ({
              userId: p.sellerProfile.userId,
              title: "New Site Job Quote Request",
              body: `Customer in ${input.locationText} requested quotes for a site job.`
            }))
          });
        }
      } catch {}
    })();

    return sendCreated(res, mapQuoteRequest(created));
  } catch (error) {
    next(error);
  }
});

techniciansRouter.get("/quotes/my", requireAuth, async (req, res, next) => {
  try {
    const rows = await prisma.plumbingQuoteRequest.findMany({
      where: { domain: "technicians", customerId: req.user!.id },
      orderBy: { createdAt: "desc" },
      include: {
        responses: {
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { id: true, name: true, city: true, phone: true }, take: 1 }
              }
            }
          },
          orderBy: { totalQuoteAmount: "asc" }
        }
      }
    });
    return sendOk(res, rows.map(mapQuoteRequest));
  } catch (error) {
    next(error);
  }
});

techniciansRouter.patch("/quotes/:id/accept", requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.plumbingQuoteRequest.findFirst({
      where: { id: req.params.id, domain: "technicians", customerId: req.user!.id }
    });
    if (!existing) {
      throw new HttpError(404, "QUOTE_REQUEST_NOT_FOUND", "Site job request not found.");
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
                stores: { select: { id: true, name: true, city: true, phone: true }, take: 1 }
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

techniciansRouter.get("/me/quotes", requireAuth, requireRole(Role.SELLER), async (req, res, next) => {
  try {
    const seller = await resolveSellerAndTechnician(req.user!.id);
    if (!seller?.technicianProfile) {
      return sendOk(res, []);
    }
    const store = seller.stores[0];
    const storeLat = store?.latitude != null ? Number(store.latitude) : null;
    const storeLng = store?.longitude != null ? Number(store.longitude) : null;

    const rows = await prisma.plumbingQuoteRequest.findMany({
      where: { domain: "technicians", status: { in: ["open", "quoted"] } },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        customer: { select: { name: true } },
        responses: {
          where: { partnerId: seller.id },
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { id: true, name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        }
      }
    });

    return sendOk(
      res,
      rows.map((r) => {
        const dto = mapQuoteRequest(r);
        const distanceKm =
          storeLat != null && storeLng != null && dto.lat != null && dto.lng != null
            ? calculateDistanceKm(storeLat, storeLng, dto.lat, dto.lng)
            : null;
        return { ...dto, distanceKm };
      })
    );
  } catch (error) {
    next(error);
  }
});

techniciansRouter.post("/quotes/:requestId/respond", requireAuth, requireRole(Role.SELLER), async (req, res, next) => {
  try {
    const seller = await resolveSellerAndTechnician(req.user!.id);
    if (!seller?.technicianProfile) {
      throw new HttpError(403, "TECHNICIAN_PROFILE_REQUIRED", "Only registered technicians can quote site jobs.");
    }
    const input = plumbingQuoteResponseSchema.parse(req.body);
    const quoteReq = await prisma.plumbingQuoteRequest.findFirst({
      where: { id: req.params.requestId, domain: "technicians" }
    });
    if (!quoteReq) {
      throw new HttpError(404, "QUOTE_REQUEST_NOT_FOUND", "Site job request not found.");
    }

    const existingResp = await prisma.plumbingQuoteResponse.findFirst({
      where: { requestId: quoteReq.id, partnerId: seller.id }
    });

    const resp = existingResp
      ? await prisma.plumbingQuoteResponse.update({
          where: { id: existingResp.id },
          data: {
            totalQuoteAmount: input.totalQuoteAmount,
            estimateImageUrl: input.estimateImageUrl ?? null,
            partnerNotes: input.partnerNotes ?? null,
            deliveryEta: input.deliveryEta
          },
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { id: true, name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        })
      : await prisma.plumbingQuoteResponse.create({
          data: {
            requestId: quoteReq.id,
            partnerId: seller.id,
            totalQuoteAmount: input.totalQuoteAmount,
            estimateImageUrl: input.estimateImageUrl ?? null,
            partnerNotes: input.partnerNotes ?? null,
            deliveryEta: input.deliveryEta
          },
          include: {
            partner: {
              select: {
                businessName: true,
                stores: { select: { id: true, name: true, city: true, phone: true }, take: 1 }
              }
            }
          }
        });

    if (quoteReq.status === "open") {
      await prisma.plumbingQuoteRequest.update({
        where: { id: quoteReq.id },
        data: { status: "quoted" }
      });
    }

    void prisma.notification
      .create({
        data: {
          userId: quoteReq.customerId,
          title: "New Site Job Quote Received",
          body: `${seller.businessName} quoted ₹${Math.round(input.totalQuoteAmount).toLocaleString("en-IN")} (${input.deliveryEta}).`
        }
      })
      .catch(() => {});

    return sendCreated(res, {
      id: resp.id,
      requestId: resp.requestId,
      partnerId: resp.partnerId,
      storeId: resp.partner.stores[0]?.id ?? "",
      storeName: resp.partner.stores[0]?.name ?? resp.partner.businessName,
      storeCity: resp.partner.stores[0]?.city ?? "",
      storePhone: resp.partner.stores[0]?.phone ?? null,
      totalQuoteAmount: Number(resp.totalQuoteAmount),
      estimateImageUrl: resp.estimateImageUrl ?? null,
      partnerNotes: resp.partnerNotes ?? null,
      deliveryEta: resp.deliveryEta,
      createdAt: resp.createdAt.toISOString()
    });
  } catch (error) {
    next(error);
  }
});

// ─── Registration (Transactional PostgreSQL) ──────────────────────────────────

techniciansRouter.post("/register", optionalAuth, async (req, res, next) => {
  try {
    const input: TechnicianRegistrationInput = technicianRegistrationSchema.parse(req.body);
    const normalizedEmail = input.email.trim().toLowerCase();
    const cleanMobile = input.mobile.trim();

    // Only accept verified identity from signed onboarding token or authenticated session
    const verifiedUserId =
      typeof input.registrationToken === "string" && input.registrationToken.trim()
        ? verifyOnboardingToken(input.registrationToken.trim())
        : req.user?.id;

    // Duplicate email/mobile check strictly in PostgreSQL
    const existingUsers = await prisma.user.findMany({
      where: {
        OR: [
          { email: { equals: normalizedEmail, mode: "insensitive" } },
          { mobile: cleanMobile }
        ]
      },
      select: { id: true, roles: true }
    });

    for (const existing of existingUsers) {
      if (existing.roles.includes(Role.ADMIN) || existing.id !== verifiedUserId) {
        throw new HttpError(
          409,
          "ACCOUNT_ALREADY_EXISTS",
          "An account with this email or mobile number already exists. Please sign in first."
        );
      }
    }

    const partnerId = generatePartnerId();
    const primaryCategory = normalizeTradeSlug(input.categories[0] || "others");
    const tradeMeta = getTradeMeta(primaryCategory);

    if (!verifiedUserId && !input.tempPassword) {
      throw new HttpError(
        400,
        "PASSWORD_REQUIRED",
        "A password (min 6 characters) is required to create your technician partner account."
      );
    }

    const passwordHash = input.tempPassword ? await bcrypt.hash(input.tempPassword, 12) : undefined;

    const createdTechProfile = await prisma.$transaction(async (tx) => {
      let sellerProfileId: string;

      if (verifiedUserId) {
        const existingSeller = await tx.sellerProfile.findFirst({
          where: { userId: verifiedUserId },
          include: { stores: { take: 1 }, technicianProfile: true }
        });

        if (existingSeller?.technicianProfile) {
          throw new HttpError(
            409,
            "TECHNICIAN_ALREADY_EXISTS",
            "A technician profile is already registered for this account."
          );
        }

        if (existingSeller) {
          const updatedSeller = await tx.sellerProfile.update({
            where: { id: existingSeller.id },
            data: {
              sellerId: existingSeller.sellerId || partnerId,
              contactPerson: input.contactPerson,
              businessName: input.businessName,
              registrationStep: 2,
              verificationStatus:
                existingSeller.verificationStatus === VerificationStatus.APPROVED
                  ? VerificationStatus.APPROVED
                  : VerificationStatus.PENDING
            }
          });
          sellerProfileId = updatedSeller.id;
        } else {
          const createdSeller = await tx.sellerProfile.create({
            data: {
              sellerId: partnerId,
              userId: verifiedUserId,
              contactPerson: input.contactPerson,
              businessName: input.businessName,
              registrationStep: 2,
              verificationStatus: VerificationStatus.PENDING
            }
          });
          sellerProfileId = createdSeller.id;
        }

        if (!existingSeller?.stores?.[0]) {
          await tx.store.create({
            data: {
              sellerProfileId,
              name: input.businessName,
              slug: `tech-${partnerId.toLowerCase()}`,
              phone: cleanMobile,
              addressLine1: input.addressLine1,
              city: input.city,
              state: input.state,
              postalCode: input.postalCode,
              latitude: input.latitude ?? null,
              longitude: input.longitude ?? null,
              serviceRadiusKm: input.serviceRadiusKm,
              isActive: false
            }
          });
        }
      } else {
        const createdUser = await tx.user.create({
          data: {
            name: input.contactPerson,
            email: normalizedEmail,
            mobile: cleanMobile,
            passwordHash: passwordHash!,
            roles: [Role.SELLER]
          }
        });
        const createdSeller = await tx.sellerProfile.create({
          data: {
            sellerId: partnerId,
            userId: createdUser.id,
            contactPerson: input.contactPerson,
            businessName: input.businessName,
            registrationStep: 2,
            verificationStatus: VerificationStatus.PENDING
          }
        });
        sellerProfileId = createdSeller.id;

        await tx.store.create({
          data: {
            sellerProfileId,
            name: input.businessName,
            slug: `tech-${partnerId.toLowerCase()}`,
            phone: cleanMobile,
            addressLine1: input.addressLine1,
            city: input.city,
            state: input.state,
            postalCode: input.postalCode,
            latitude: input.latitude ?? null,
            longitude: input.longitude ?? null,
            serviceRadiusKm: input.serviceRadiusKm,
            isActive: false
          }
        });
      }

      return tx.technicianProfile.create({
        data: {
          sellerProfileId,
          categories: input.categories,
          primaryCategory,
          tagline: `${input.categories.slice(0, 2).join(", ")} Specialist`,
          pricingMode: input.pricingMode,
          visitCharge: input.visitCharge,
          chargePerHour: input.chargePerHour,
          chargePerDay: input.chargePerDay,
          crewSize: input.crewSize,
          availableDays: input.availableDays,
          workingHours: input.workingHours,
          isAvailableToday: true,
          serviceRadiusKm: input.serviceRadiusKm,
          experienceYears: input.experienceYears,
          bio: input.bio ?? null,
          avatarUrl: input.avatar || tradeMeta.avatar,
          portfolioImages: input.portfolioImages ?? [],
          kycBadges: input.kycBadges ?? [],
          avgRating: 0,
          reviewCount: 0
        },
        include: TECHNICIAN_PROFILE_INCLUDE
      });
    });

    const mapped = mapTechnicianProfileToDto(createdTechProfile, { revealPhone: true });

    // Non-blocking admin alert
    void prisma.adminNotification
      .create({
        data: {
          type: AdminNotificationType.NEW_PARTNER,
          title: "New Technician Registered",
          body: `${mapped.name} (${mapped.categories.join(", ")}) registered from ${mapped.city}`,
          metadata: {
            partnerId: mapped.partnerId,
            technicianId: mapped.id,
            categories: mapped.categories
          }
        }
      })
      .catch(() => {});

    let welcomeEmailSent = false;
    if (mapped.email && mapped.partnerId) {
      try {
        await emailService.sendPartnerWelcomeEmail({
          to: mapped.email,
          partnerName: mapped.name || "Partner",
          partnerId: mapped.partnerId,
          businessName: mapped.businessName,
          storeName: mapped.businessName,
          city: mapped.city,
          partnerType: "technician"
        });
        welcomeEmailSent = true;
      } catch (mailErr) {
        console.warn("[PartnerWelcomeEmail] Failed to send technician welcome email:", mailErr);
      }
    }

    return sendCreated(res, {
      technician: mapped,
      partnerId: mapped.partnerId,
      sellerId: mapped.partnerId,
      businessName: mapped.businessName,
      registrationStep: 2,
      welcomeEmailSent,
      message: "Congratulations! Your technician profile has been submitted for verification."
    });
  } catch (error) {
    next(error);
  }
});

// ─── Single Technician Detail & Bookings ──────────────────────────────────────

techniciansRouter.get("/:id", optionalAuth, async (req, res, next) => {
  try {
    const lat = parseCoordinate(req.query.lat);
    const lng = parseCoordinate(req.query.lng);
    const detail = await getTechnicianDetail(req.params.id, {
      userLat: lat,
      userLng: lng,
      revealPhone: Boolean(req.user)
    });
    if (!detail) {
      throw new HttpError(404, "NOT_FOUND", "Technician not found.");
    }
    return sendOk(res, detail);
  } catch (error) {
    next(error);
  }
});

techniciansRouter.get("/:id/bookings", requireAuth, async (req, res, next) => {
  try {
    const target = await prisma.technicianProfile.findFirst({
      where: {
        OR: [
          { id: req.params.id },
          { sellerProfileId: req.params.id },
          { sellerProfile: { sellerId: { equals: req.params.id, mode: "insensitive" } } }
        ]
      },
      include: { sellerProfile: { select: { userId: true } } }
    });

    if (!target) {
      throw new HttpError(404, "NOT_FOUND", "Technician not found.");
    }

    const isAdmin = req.user!.roles.includes(Role.ADMIN);
    const isOwner = target.sellerProfile.userId === req.user!.id;
    if (!isAdmin && !isOwner) {
      throw new HttpError(403, "FORBIDDEN", "Not authorized to view these bookings.");
    }

    const bookings = await prisma.technicianBooking.findMany({
      where: { technicianProfileId: target.id },
      include: TECHNICIAN_BOOKING_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 200
    });

    return sendOk(res, bookings.map((b) => mapBookingToDto(b, { includeCompletionPin: false })));
  } catch (error) {
    next(error);
  }
});

techniciansRouter.post("/:id/book", optionalAuth, async (req, res, next) => {
  try {
    const input: TechnicianBookingInput = technicianBookingSchema.parse(req.body);
    if (input.bookingDate < todayIsoDate()) {
      throw new HttpError(400, "INVALID_BOOKING_DATE", "Booking date cannot be in the past.");
    }

    const tech = await prisma.technicianProfile.findFirst({
      where: {
        OR: [
          { id: req.params.id },
          { sellerProfileId: req.params.id },
          { sellerProfile: { sellerId: { equals: req.params.id, mode: "insensitive" } } }
        ]
      },
      include: {
        sellerProfile: {
          include: {
            user: { select: { id: true, name: true, mobile: true, email: true } },
            stores: { take: 1 }
          }
        }
      }
    });

    if (!tech) {
      throw new HttpError(404, "NOT_FOUND", "Technician not found.");
    }

    if (tech.sellerProfile.verificationStatus !== VerificationStatus.APPROVED) {
      throw new HttpError(
        400,
        "TECHNICIAN_NOT_AVAILABLE",
        "This technician is pending verification and cannot accept bookings yet."
      );
    }

    const estimatedTotalInr = computeTechnicianBookingEstimate({
      bookingType: input.bookingType,
      chargePerHour: tech.chargePerHour,
      chargePerDay: tech.chargePerDay,
      visitCharge: tech.visitCharge,
      estimatedHours: input.estimatedHours
    });

    const serviceRequestId = generateServiceRequestId(
      input.serviceCategory || tech.primaryCategory,
      tech.sellerProfile.contactPerson || tech.sellerProfile.user?.name || "T"
    );
    const completionPin = generateCompletionPin();

    const created = await prisma.technicianBooking.create({
      data: {
        serviceRequestId,
        technicianProfileId: tech.id,
        customerId: req.user?.id ?? null,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: req.user?.email ?? null,
        serviceCategory: input.serviceCategory,
        bookingDate: input.bookingDate,
        timeSlot: input.timeSlot,
        bookingType: input.bookingType,
        estimatedHours: input.estimatedHours ?? 2,
        estimatedTotalInr,
        siteAddress: input.address,
        siteLat: input.siteLat ?? null,
        siteLng: input.siteLng ?? null,
        issuePhotoUrl: input.issuePhotoUrl ?? null,
        notes: input.notes || null,
        status: "REQUESTED",
        completionPin
      },
      include: TECHNICIAN_BOOKING_INCLUDE
    });

    void recomputeTechnicianStats(tech.id).catch(() => {});

    if (tech.sellerProfile.user?.id) {
      void prisma.notification
        .create({
          data: {
            userId: tech.sellerProfile.user.id,
            title: "New Service Booking Request",
            body: `${input.customerName} requested ${input.serviceCategory} on ${input.bookingDate} (${input.timeSlot}).`
          }
        })
        .catch(() => {});
    }

    return sendCreated(res, {
      booking: mapBookingToDto(created, { includeCompletionPin: true }),
      message: `Booking request sent to ${tech.sellerProfile.contactPerson || "the technician"} for ${input.bookingDate} (${input.timeSlot}).`
    });
  } catch (error) {
    next(error);
  }
});

// ─── Booking Status Transitions & Completion PIN ──────────────────────────────

techniciansRouter.patch("/bookings/:id/status", requireAuth, async (req, res, next) => {
  try {
    const input = technicianBookingStatusSchema.parse(req.body);
    const bookingId = req.params.id.trim();

    const existing = await prisma.technicianBooking.findFirst({
      where: {
        OR: [{ id: bookingId }, { serviceRequestId: bookingId }]
      },
      include: {
        technicianProfile: {
          include: { sellerProfile: { select: { userId: true, contactPerson: true } } }
        }
      }
    });

    if (!existing) {
      throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found.");
    }

    const user = req.user!;
    const isAdmin = user.roles.includes(Role.ADMIN);
    const isAssignedTech = existing.technicianProfile.sellerProfile.userId === user.id;
    const isCustomer = Boolean(existing.customerId && existing.customerId === user.id);

    if (!isAdmin && !isAssignedTech) {
      if (!(isCustomer && input.status === "CANCELLED")) {
        throw new HttpError(403, "FORBIDDEN", "You do not have permission to update this booking.");
      }
    }

    if (isCustomer && !isAdmin && !isAssignedTech && ["IN_PROGRESS", "COMPLETED"].includes(existing.status)) {
      throw new HttpError(400, "CANNOT_CANCEL_STARTED", "Cannot cancel a job that has already started or completed.");
    }

    const allowed = VALID_STATUS_TRANSITIONS[existing.status];
    if (!allowed.includes(input.status)) {
      throw new HttpError(
        400,
        "INVALID_STATUS_TRANSITION",
        `Cannot move booking from ${existing.status} to ${input.status}.`
      );
    }

    if (input.status === "COMPLETED" && input.completionPin && input.completionPin !== existing.completionPin) {
      throw new HttpError(400, "INVALID_COMPLETION_PIN", "Incorrect 4-digit completion PIN.");
    }

    const updated = await prisma.technicianBooking.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...(input.arrivalEta !== undefined ? { arrivalEta: input.arrivalEta } : {}),
        ...(input.cancellationReason !== undefined ? { cancellationReason: input.cancellationReason } : {}),
        ...(input.status === "ACCEPTED" ? { acceptedAt: new Date() } : {}),
        ...(input.status === "COMPLETED" ? { completedAt: new Date() } : {}),
        ...(input.status === "CANCELLED" || input.status === "DECLINED" ? { cancelledAt: new Date() } : {})
      },
      include: TECHNICIAN_BOOKING_INCLUDE
    });

    void recomputeTechnicianStats(existing.technicianProfileId).catch(() => {});

    const notifyUserId = isAssignedTech ? existing.customerId : existing.technicianProfile.sellerProfile.userId;
    if (notifyUserId) {
      void prisma.notification
        .create({
          data: {
            userId: notifyUserId,
            title: `Booking #${existing.serviceRequestId} — ${input.status.replace(/_/g, " ")}`,
            body: input.arrivalEta
              ? `ETA: ${input.arrivalEta}`
              : input.cancellationReason || `Status updated to ${input.status}.`
          }
        })
        .catch(() => {});
    }

    return sendOk(res, mapBookingToDto(updated, { includeCompletionPin: isCustomer }));
  } catch (error) {
    next(error);
  }
});

// ─── Verified Booking Reviews ─────────────────────────────────────────────────

techniciansRouter.post("/bookings/:id/review", requireAuth, async (req, res, next) => {
  try {
    const input = technicianReviewSchema.parse(req.body);
    const bookingId = req.params.id.trim();

    const booking = await prisma.technicianBooking.findFirst({
      where: { OR: [{ id: bookingId }, { serviceRequestId: bookingId }] },
      include: { review: true }
    });

    if (!booking) {
      throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found.");
    }
    if (booking.customerId !== req.user!.id) {
      throw new HttpError(403, "FORBIDDEN", "Only the customer who booked this service can review it.");
    }
    if (booking.status !== "COMPLETED") {
      throw new HttpError(400, "BOOKING_NOT_COMPLETED", "You can review a technician only after the job is completed.");
    }
    if (booking.review) {
      throw new HttpError(409, "REVIEW_ALREADY_EXISTS", "You have already submitted a review for this booking.");
    }

    const review = await prisma.technicianReview.create({
      data: {
        bookingId: booking.id,
        technicianProfileId: booking.technicianProfileId,
        customerId: req.user!.id,
        rating: input.rating,
        punctualityRating: input.punctualityRating ?? null,
        workQualityRating: input.workQualityRating ?? null,
        comment: input.comment ?? null
      },
      include: { customer: { select: { name: true } } }
    });

    await recomputeTechnicianStats(booking.technicianProfileId);

    return sendCreated(res, mapReviewToDto(review));
  } catch (error) {
    next(error);
  }
});
