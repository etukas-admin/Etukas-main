import {
  computeTechnicianBayesianRating,
  computeTechnicianRankScore,
  getTradeMeta,
  normalizeTradeSlug,
  TECHNICIAN_TRADES,
  type PublicTechnician,
  type TechnicianBookingDto,
  type TechnicianBookingStatus,
  type TechnicianPricingMode,
  type TechnicianReviewDto
} from "@etukas/shared";
import { SubscriptionStatus, SubscriptionTier, VerificationStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { calculateDistanceKm } from "../../utils/geo.js";

export function cleanPhone(phone?: string | null): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "").slice(-10);
}

export function maskPhone(phone?: string | null): string {
  const digits = cleanPhone(phone);
  if (digits.length < 4) return "";
  return `${digits.slice(0, 2)}•••••${digits.slice(-2)}`;
}

export const TECHNICIAN_PROFILE_INCLUDE = {
  sellerProfile: {
    include: {
      user: { select: { id: true, name: true, email: true, mobile: true, isActive: true } },
      stores: { take: 1 },
      subscriptions: {
        where: {
          status: SubscriptionStatus.ACTIVE
        },
        orderBy: { endsAt: "desc" as const },
        take: 1
      }
    }
  }
} as const;

export const TECHNICIAN_BOOKING_INCLUDE = {
  technicianProfile: {
    include: {
      sellerProfile: {
        include: {
          user: { select: { id: true, name: true, mobile: true, email: true } },
          stores: { take: 1 }
        }
      }
    }
  },
  review: {
    include: {
      customer: { select: { name: true } }
    }
  }
} as const;

export function mapReviewToDto(review: any): TechnicianReviewDto {
  return {
    id: review.id,
    bookingId: review.bookingId,
    customerName: review.customer?.name || "Verified Customer",
    rating: Number(review.rating),
    punctualityRating: review.punctualityRating != null ? Number(review.punctualityRating) : null,
    workQualityRating: review.workQualityRating != null ? Number(review.workQualityRating) : null,
    comment: review.comment ?? null,
    createdAt: review.createdAt instanceof Date ? review.createdAt.toISOString() : String(review.createdAt)
  };
}

export function isTechnicianFeaturedEligible(profile: any, now = new Date()): boolean {
  const seller = profile.sellerProfile;
  if (!seller) return false;
  if (seller.verificationStatus !== VerificationStatus.APPROVED) return false;
  if (seller.isSuspended || seller.fraudFlagged) return false;

  const avgRating = Number(profile.avgRating ?? 0);
  const reviewCount = Number(profile.reviewCount ?? 0);
  if (reviewCount >= 3 && avgRating < 3.8) return false;

  const totalRequests = Number(profile.totalRequests ?? 0);
  const cancelledJobs = Number(profile.cancelledJobs ?? 0);
  if (totalRequests >= 5 && cancelledJobs / totalRequests > 0.1) return false;

  const activeSub = (seller.subscriptions ?? []).find(
    (s: any) =>
      s.status === SubscriptionStatus.ACTIVE &&
      (s.tier === SubscriptionTier.PRO || s.tier === SubscriptionTier.PRO_ULTRA) &&
      new Date(s.startsAt) <= now &&
      new Date(s.endsAt) >= now
  );
  return Boolean(activeSub);
}

export function mapTechnicianProfileToDto(
  profile: any,
  opts?: {
    userLat?: number | null;
    userLng?: number | null;
    revealPhone?: boolean;
    recentReviews?: TechnicianReviewDto[];
  }
): PublicTechnician {
  const seller = profile.sellerProfile;
  const store = seller?.stores?.[0];
  const user = seller?.user;
  const tradeMeta = getTradeMeta(profile.primaryCategory || profile.categories?.[0] || "others");

  const techLat = store?.latitude != null ? Number(store.latitude) : null;
  const techLng = store?.longitude != null ? Number(store.longitude) : null;
  const hasBuyerCoords =
    typeof opts?.userLat === "number" &&
    Number.isFinite(opts.userLat) &&
    typeof opts?.userLng === "number" &&
    Number.isFinite(opts.userLng);
  const hasTechCoords =
    typeof techLat === "number" &&
    Number.isFinite(techLat) &&
    typeof techLng === "number" &&
    Number.isFinite(techLng);

  const distanceKm =
    hasBuyerCoords && hasTechCoords
      ? calculateDistanceKm(opts!.userLat!, opts!.userLng!, techLat!, techLng!)
      : null;

  const serviceRadiusKm = Number(profile.serviceRadiusKm ?? store?.serviceRadiusKm ?? 25);
  const withinServiceRadius = distanceKm == null ? true : distanceKm <= serviceRadiusKm;

  const avgRating = Number(profile.avgRating ?? 0);
  const reviewCount = Number(profile.reviewCount ?? 0);
  const completedJobs = Number(profile.completedJobs ?? 0);
  const acceptedJobs = Number(profile.acceptedJobs ?? 0);
  const cancelledJobs = Number(profile.cancelledJobs ?? 0);
  const totalRequests = Number(profile.totalRequests ?? 0);

  const daysSinceVerified = seller?.verifiedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(seller.verifiedAt).getTime()) / 86_400_000))
    : null;

  const organicScore = computeTechnicianRankScore({
    distanceKm,
    serviceRadiusKm,
    avgRating,
    reviewCount,
    completedJobs,
    acceptedJobs,
    cancelledJobs,
    totalRequests,
    isAvailableToday: Boolean(profile.isAvailableToday),
    daysSinceVerified
  });

  const bayesianRating = computeTechnicianBayesianRating(avgRating, reviewCount);
  const isFeatured = isTechnicianFeaturedEligible(profile);
  const rawMobile = user?.mobile || store?.phone || "";
  const revealPhone = Boolean(opts?.revealPhone);

  return {
    id: profile.id,
    sellerProfileId: seller?.id,
    partnerId: seller?.sellerId || profile.id,
    name: seller?.contactPerson || user?.name || "Technician Partner",
    mobile: revealPhone ? rawMobile : maskPhone(rawMobile),
    email: revealPhone ? user?.email || "" : "",
    businessName: seller?.businessName || store?.name || "Technical Services",
    categories: Array.isArray(profile.categories) && profile.categories.length > 0
      ? profile.categories
      : [tradeMeta.name],
    primaryCategory: profile.primaryCategory || tradeMeta.slug,
    tagline: profile.tagline || `${tradeMeta.name} Services`,
    pricingMode: (profile.pricingMode || "HOURLY") as TechnicianPricingMode,
    visitCharge: Number(profile.visitCharge ?? 199),
    chargePerHour: Number(profile.chargePerHour ?? 350),
    chargePerDay: Number(profile.chargePerDay ?? 1800),
    crewSize: Math.max(1, Number(profile.crewSize ?? 1)),
    addressLine1: store?.addressLine1 || "",
    city: store?.city || "",
    state: store?.state || "",
    postalCode: store?.postalCode || "",
    latitude: techLat,
    longitude: techLng,
    serviceRadiusKm,
    availableDays: Array.isArray(profile.availableDays) && profile.availableDays.length > 0
      ? profile.availableDays
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: profile.workingHours || "8:00 AM - 6:00 PM",
    isAvailableToday: Boolean(profile.isAvailableToday),
    avatar: profile.avatarUrl || tradeMeta.avatar,
    portfolioImages: Array.isArray(profile.portfolioImages) ? profile.portfolioImages : [],
    kycBadges: Array.isArray(profile.kycBadges) ? profile.kycBadges : [],
    experienceYears: Number(profile.experienceYears ?? 1),
    bio: profile.bio ?? undefined,
    rating: Number(avgRating.toFixed(1)),
    bayesianRating,
    reviewCount,
    completedJobs,
    cancelledJobs,
    acceptedJobs,
    totalRequests,
    organicScore,
    isAssured: seller?.verificationStatus === VerificationStatus.APPROVED,
    isFeatured,
    isPhoneMasked: !revealPhone,
    withinServiceRadius,
    badge: isFeatured
      ? "Featured Pro"
      : reviewCount === 0
      ? "New Verified Pro"
      : completedJobs >= 10 && avgRating >= 4.5
      ? "Top Rated Pro"
      : undefined,
    distanceKm,
    verificationStatus: seller?.verificationStatus,
    rejectionReason: seller?.rejectionReason ?? null,
    createdAt: profile.createdAt instanceof Date ? profile.createdAt.toISOString() : String(profile.createdAt),
    recentReviews: opts?.recentReviews
  };
}

export function mapBookingToDto(
  booking: any,
  opts?: { includeCompletionPin?: boolean }
): TechnicianBookingDto {
  const seller = booking.technicianProfile?.sellerProfile;
  const techUser = seller?.user;
  const store = seller?.stores?.[0];
  return {
    id: booking.id,
    bookingId: booking.serviceRequestId,
    serviceRequestId: booking.serviceRequestId,
    technicianProfileId: booking.technicianProfileId,
    technicianId: booking.technicianProfileId,
    partnerId: seller?.sellerId || booking.technicianProfileId,
    technicianName: seller?.contactPerson || techUser?.name || "Verified Technician",
    technicianPhone: techUser?.mobile || store?.phone || "",
    technicianBusinessName: seller?.businessName || store?.name || undefined,
    customerId: booking.customerId ?? null,
    customerName: booking.customerName,
    customerPhone: booking.customerPhone,
    customerEmail: booking.customerEmail ?? null,
    serviceCategory: booking.serviceCategory,
    bookingDate: booking.bookingDate,
    timeSlot: booking.timeSlot,
    bookingType: (booking.bookingType || "HOURLY") as TechnicianPricingMode,
    estimatedHours: Number(booking.estimatedHours ?? 2),
    estimatedTotal: Number(booking.estimatedTotalInr ?? 0),
    estimatedTotalInr: Number(booking.estimatedTotalInr ?? 0),
    address: booking.siteAddress,
    customerAddress: booking.siteAddress,
    siteLat: booking.siteLat != null ? Number(booking.siteLat) : null,
    siteLng: booking.siteLng != null ? Number(booking.siteLng) : null,
    issuePhotoUrl: booking.issuePhotoUrl ?? null,
    notes: booking.notes ?? null,
    status: booking.status as TechnicianBookingStatus,
    ...(opts?.includeCompletionPin ? { completionPin: booking.completionPin } : {}),
    arrivalEta: booking.arrivalEta ?? null,
    cancellationReason: booking.cancellationReason ?? null,
    hasReview: Boolean(booking.review),
    review: booking.review ? mapReviewToDto(booking.review) : null,
    acceptedAt: booking.acceptedAt instanceof Date ? booking.acceptedAt.toISOString() : booking.acceptedAt ?? null,
    completedAt: booking.completedAt instanceof Date ? booking.completedAt.toISOString() : booking.completedAt ?? null,
    cancelledAt: booking.cancelledAt instanceof Date ? booking.cancelledAt.toISOString() : booking.cancelledAt ?? null,
    createdAt: booking.createdAt instanceof Date ? booking.createdAt.toISOString() : String(booking.createdAt),
    updatedAt: booking.updatedAt instanceof Date ? booking.updatedAt.toISOString() : String(booking.updatedAt)
  };
}

export async function listApprovedTechnicians(params: {
  category?: string;
  group?: string;
  q?: string;
  maxDistance?: number;
  maxCharge?: number;
  pricingMode?: string;
  availableToday?: boolean;
  lat?: number | null;
  lng?: number | null;
  sort?: string;
  revealPhone?: boolean;
}) {
  const rows = await prisma.technicianProfile.findMany({
    where: {
      sellerProfile: {
        verificationStatus: VerificationStatus.APPROVED,
        isSuspended: false,
        fraudFlagged: false
      }
    },
    include: TECHNICIAN_PROFILE_INCLUDE
  });

  let items = rows.map((row) =>
    mapTechnicianProfileToDto(row, {
      userLat: params.lat,
      userLng: params.lng,
      revealPhone: params.revealPhone
    })
  );

  // Category filter
  if (params.category && params.category !== "all" && params.category !== "professionals") {
    const normalized = normalizeTradeSlug(params.category);
    items = items.filter((t) => {
      if (normalizeTradeSlug(t.primaryCategory) === normalized) return true;
      return t.categories.some((c) => normalizeTradeSlug(c) === normalized);
    });
  }

  // Trade group filter
  if (params.group === "site_structure" || params.group === "mep_finishes") {
    const allowedSlugs = new Set(TECHNICIAN_TRADES.filter((tr) => tr.group === params.group).map((tr) => tr.slug));
    items = items.filter(
      (t) =>
        allowedSlugs.has(normalizeTradeSlug(t.primaryCategory)) ||
        t.categories.some((c) => allowedSlugs.has(normalizeTradeSlug(c)))
    );
  }

  // Text search
  if (params.q) {
    const q = params.q.toLowerCase();
    items = items.filter((t) =>
      `${t.name} ${t.businessName} ${t.tagline} ${t.city} ${t.categories.join(" ")}`.toLowerCase().includes(q)
    );
  }

  if (params.pricingMode && params.pricingMode !== "all") {
    items = items.filter((t) => t.pricingMode === params.pricingMode);
  }

  if (params.availableToday) {
    items = items.filter((t) => t.isAvailableToday);
  }

  if (typeof params.maxCharge === "number" && Number.isFinite(params.maxCharge) && params.maxCharge > 0) {
    items = items.filter((t) => t.chargePerHour <= params.maxCharge!);
  }

  // Compute transparent radius count before optional maxDistance filter
  const outsideRadiusCount =
    typeof params.lat === "number" && typeof params.lng === "number"
      ? items.filter((t) => t.withinServiceRadius === false).length
      : 0;

  if (typeof params.maxDistance === "number" && Number.isFinite(params.maxDistance) && params.maxDistance > 0) {
    items = items.filter((t) => t.distanceKm != null && t.distanceKm <= params.maxDistance!);
  }

  const sort = params.sort || "recommended";
  if (sort === "nearest") {
    items.sort((a, b) => (a.distanceKm ?? 999_999) - (b.distanceKm ?? 999_999));
  } else if (sort === "price_asc") {
    items.sort((a, b) => a.chargePerHour - b.chargePerHour);
  } else if (sort === "price_desc") {
    items.sort((a, b) => b.chargePerHour - a.chargePerHour);
  } else if (sort === "rating") {
    items.sort((a, b) => (b.bayesianRating ?? 0) - (a.bayesianRating ?? 0));
  } else if (sort === "newest") {
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else {
    // Organic composite ranking + quality-gated Featured interleaving at slots 1 & 5
    items.sort((a, b) => {
      const diff = (b.organicScore ?? 0) - (a.organicScore ?? 0);
      if (Math.abs(diff) > 0.001) return diff;
      return (a.distanceKm ?? 999_999) - (b.distanceKm ?? 999_999);
    });

    const featured = items.filter((t) => t.isFeatured && t.withinServiceRadius !== false).slice(0, 2);
    if (featured.length > 0) {
      const featuredIds = new Set(featured.map((f) => f.id));
      const organic = items.filter((t) => !featuredIds.has(t.id));
      const result: PublicTechnician[] = [];
      let orgIdx = 0;
      const slotPositions = new Set([0, 4]);
      let featIdx = 0;
      const targetLen = organic.length + featured.length;
      for (let i = 0; i < targetLen; i++) {
        if (slotPositions.has(i) && featIdx < featured.length) {
          result.push(featured[featIdx++]);
        } else if (orgIdx < organic.length) {
          result.push(organic[orgIdx++]);
        } else if (featIdx < featured.length) {
          result.push(featured[featIdx++]);
        }
      }
      items = result;
    }
  }

  return { items, total: items.length, outsideRadiusCount };
}

export async function getTechnicianDetail(
  idOrPartnerId: string,
  opts?: { userLat?: number | null; userLng?: number | null; revealPhone?: boolean }
) {
  const row = await prisma.technicianProfile.findFirst({
    where: {
      OR: [
        { id: idOrPartnerId },
        { sellerProfileId: idOrPartnerId },
        { sellerProfile: { sellerId: { equals: idOrPartnerId, mode: "insensitive" } } }
      ]
    },
    include: TECHNICIAN_PROFILE_INCLUDE
  });

  if (!row) return null;

  const reviews = await prisma.technicianReview.findMany({
    where: { technicianProfileId: row.id },
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 20
  });

  return mapTechnicianProfileToDto(row, {
    userLat: opts?.userLat,
    userLng: opts?.userLng,
    revealPhone: opts?.revealPhone,
    recentReviews: reviews.map(mapReviewToDto)
  });
}

export async function recomputeTechnicianStats(technicianProfileId: string): Promise<void> {
  const [reviewAgg, bookings] = await Promise.all([
    prisma.technicianReview.aggregate({
      where: { technicianProfileId },
      _avg: { rating: true },
      _count: { rating: true }
    }),
    prisma.technicianBooking.groupBy({
      by: ["status"],
      where: { technicianProfileId },
      _count: { status: true }
    })
  ]);

  let totalRequests = 0;
  let acceptedJobs = 0;
  let completedJobs = 0;
  let cancelledJobs = 0;

  for (const row of bookings) {
    const count = Number(row._count.status || 0);
    totalRequests += count;
    if (["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS", "COMPLETED"].includes(row.status)) {
      acceptedJobs += count;
    }
    if (row.status === "COMPLETED") completedJobs += count;
    if (row.status === "CANCELLED" || row.status === "DECLINED") cancelledJobs += count;
  }

  await prisma.technicianProfile.update({
    where: { id: technicianProfileId },
    data: {
      avgRating: Number((reviewAgg._avg.rating ?? 0).toFixed(2)),
      reviewCount: reviewAgg._count.rating ?? 0,
      totalRequests,
      acceptedJobs,
      completedJobs,
      cancelledJobs
    }
  });
}
