import { z } from "zod";

// ─── Single Source of Truth: Construction Trade Categories ────────────────────

export const TECHNICIAN_TRADE_GROUPS = [
  { id: "site_structure", label: "Site & Structure" },
  { id: "mep_finishes", label: "MEP & Finishes" }
] as const;

export type TechnicianTradeGroup = (typeof TECHNICIAN_TRADE_GROUPS)[number]["id"];

export const TECHNICIAN_PRICING_MODES = [
  "HOURLY",
  "DAILY",
  "VISIT_INSPECTION",
  "PROJECT_QUOTE"
] as const;

export type TechnicianPricingMode = (typeof TECHNICIAN_PRICING_MODES)[number];

export const TECHNICIAN_PRICING_MODE_META: Record<
  TechnicianPricingMode,
  { label: string; shortLabel: string; hint: string }
> = {
  HOURLY: { label: "Hourly Rate", shortLabel: "/ hr", hint: "Best for repairs & small fittings" },
  DAILY: { label: "Daily Crew Rate", shortLabel: "/ day", hint: "Best for masons, helpers & slab work" },
  VISIT_INSPECTION: {
    label: "Visit / Inspection Fee",
    shortLabel: "visit",
    hint: "Best for diagnosis, plans & per-point quotes"
  },
  PROJECT_QUOTE: {
    label: "Project / Sq.Ft Quote",
    shortLabel: "quote",
    hint: "Best for full painting, tiling & waterproofing"
  }
};

export const TECHNICIAN_BOOKING_STATUSES = [
  "REQUESTED",
  "ACCEPTED",
  "ON_THE_WAY",
  "IN_PROGRESS",
  "COMPLETED",
  "DECLINED",
  "CANCELLED"
] as const;

export type TechnicianBookingStatus = (typeof TECHNICIAN_BOOKING_STATUSES)[number];

export type TechnicianTradeMeta = {
  slug: string;
  name: string;
  group: TechnicianTradeGroup;
  tagline: string;
  avatar: string;
  avatarLabel: string;
  badge: string;
  bgColor: string;
  idCode: string;
  defaultPricingMode: TechnicianPricingMode;
  materialCategories: string[];
  featuredOnHome?: boolean;
};

export const TECHNICIAN_TRADES: readonly TechnicianTradeMeta[] = [
  {
    slug: "plumber",
    name: "Plumber",
    group: "mep_finishes",
    tagline: "Pipes & Taps",
    avatar: "/images/technicians/plumber.webp",
    avatarLabel: "Master Plumber",
    badge: "Plumbing Expert",
    bgColor: "from-blue-50 to-cyan-100",
    idCode: "P",
    defaultPricingMode: "VISIT_INSPECTION",
    materialCategories: ["plumbing"],
    featuredOnHome: true
  },
  {
    slug: "electrician",
    name: "Electrician",
    group: "mep_finishes",
    tagline: "Wiring & Power",
    avatar: "/images/technicians/electrician.webp",
    avatarLabel: "Pro Electrician",
    badge: "Wiring & Power",
    bgColor: "from-amber-50 to-yellow-100",
    idCode: "E",
    defaultPricingMode: "VISIT_INSPECTION",
    materialCategories: ["electrical-materials"],
    featuredOnHome: true
  },
  {
    slug: "mason-worker",
    name: "Mason Worker",
    group: "site_structure",
    tagline: "Civil & Bricks",
    avatar: "/images/technicians/mason-worker.webp",
    avatarLabel: "Senior Mason",
    badge: "Civil & Masonry",
    bgColor: "from-stone-100 to-orange-100",
    idCode: "M",
    defaultPricingMode: "DAILY",
    materialCategories: ["cement", "bricks-blocks", "steel-iron-bars", "sand-aggregates"],
    featuredOnHome: true
  },
  {
    slug: "painter",
    name: "Painter",
    group: "mep_finishes",
    tagline: "Home Painting",
    avatar: "/images/technicians/painter.webp",
    avatarLabel: "Finish Painter",
    badge: "Home Painting",
    bgColor: "from-pink-50 to-rose-100",
    idCode: "N",
    defaultPricingMode: "PROJECT_QUOTE",
    materialCategories: ["paints"],
    featuredOnHome: true
  },
  {
    slug: "welder",
    name: "Welder",
    group: "site_structure",
    tagline: "Grills & Gates",
    avatar: "/images/technicians/welder.webp",
    avatarLabel: "Fabricator & Welder",
    badge: "Grills & Steel",
    bgColor: "from-slate-100 to-orange-100",
    idCode: "W",
    defaultPricingMode: "PROJECT_QUOTE",
    materialCategories: ["steel-iron-bars"],
    featuredOnHome: true
  },
  {
    slug: "carpenter",
    name: "Carpenter",
    group: "mep_finishes",
    tagline: "Wood & Modular",
    avatar: "/images/technicians/carpenter.webp",
    avatarLabel: "Woodcraft Carpenter",
    badge: "Modular & Wood",
    bgColor: "from-amber-50 to-amber-100",
    idCode: "C",
    defaultPricingMode: "DAILY",
    materialCategories: [],
    featuredOnHome: true
  },
  {
    slug: "civil-engineer",
    name: "Civil Engineer",
    group: "site_structure",
    tagline: "Site Plans & Audits",
    avatar: "/images/technicians/civil-engineer.webp",
    avatarLabel: "Civil Engineer",
    badge: "Site Plans & Design",
    bgColor: "from-indigo-50 to-blue-100",
    idCode: "A",
    defaultPricingMode: "VISIT_INSPECTION",
    materialCategories: ["cement", "steel-iron-bars", "bricks-blocks"],
    featuredOnHome: true
  },
  {
    slug: "tile-flooring",
    name: "Tile & Flooring Specialist",
    group: "mep_finishes",
    tagline: "Tiles & Granite",
    avatar: "/images/technicians/mason-worker.webp",
    avatarLabel: "Tile & Flooring Pro",
    badge: "Tiles & Marble",
    bgColor: "from-stone-50 to-amber-100",
    idCode: "T",
    defaultPricingMode: "PROJECT_QUOTE",
    materialCategories: ["tiles-flooring"]
  },
  {
    slug: "waterproofing",
    name: "Waterproofing Expert",
    group: "mep_finishes",
    tagline: "Roof & Damp Proof",
    avatar: "/images/technicians/painter.webp",
    avatarLabel: "Waterproofing Expert",
    badge: "Seepage Specialist",
    bgColor: "from-cyan-50 to-blue-100",
    idCode: "R",
    defaultPricingMode: "PROJECT_QUOTE",
    materialCategories: ["paints", "cement"]
  },
  {
    slug: "false-ceiling-pop",
    name: "False Ceiling & POP",
    group: "mep_finishes",
    tagline: "Gypsum & POP",
    avatar: "/images/technicians/carpenter.webp",
    avatarLabel: "Ceiling & POP Pro",
    badge: "Interior Ceiling",
    bgColor: "from-violet-50 to-purple-100",
    idCode: "F",
    defaultPricingMode: "PROJECT_QUOTE",
    materialCategories: ["electrical-materials", "paints"]
  },
  {
    slug: "borewell-motor",
    name: "Borewell & Motor Specialist",
    group: "site_structure",
    tagline: "Pumps & Motors",
    avatar: "/images/technicians/plumber.webp",
    avatarLabel: "Borewell & Motor Pro",
    badge: "Pump Specialist",
    bgColor: "from-sky-50 to-indigo-100",
    idCode: "B",
    defaultPricingMode: "VISIT_INSPECTION",
    materialCategories: ["plumbing"]
  },
  {
    slug: "others",
    name: "Others",
    group: "site_structure",
    tagline: "Demolition & Heavy",
    avatar: "/images/technicians/others.webp",
    avatarLabel: "Site Specialist",
    badge: "Site & Heavy Work",
    bgColor: "from-red-50 to-orange-100",
    idCode: "S",
    defaultPricingMode: "DAILY",
    materialCategories: [],
    featuredOnHome: true
  }
];

export const TECHNICIAN_KYC_BADGE_OPTIONS = [
  "ID Verified",
  "ITI Certified",
  "Wireman License",
  "Licensed Engineer",
  "Crew Lead",
  "Safety Trained"
] as const;

export const TECHNICIAN_RATE_BRACKETS = [
  { value: "under-350", label: "Under ₹350 / hr", kind: "hourly" as const },
  { value: "350-500", label: "₹350 - ₹500 / hr", kind: "hourly" as const },
  { value: "above-500", label: "Above ₹500 / hr", kind: "hourly" as const },
  { value: "daily-under-2000", label: "Daily: Up to ₹2,000 / day", kind: "daily" as const }
] as const;

export type TechnicianRateBracketValue = (typeof TECHNICIAN_RATE_BRACKETS)[number]["value"];

export function matchesTechnicianRateBracket(
  tech: { chargePerHour: number; chargePerDay: number },
  bracket: TechnicianRateBracketValue
): boolean {
  switch (bracket) {
    case "under-350":
      return tech.chargePerHour < 350;
    case "350-500":
      return tech.chargePerHour >= 350 && tech.chargePerHour <= 500;
    case "above-500":
      return tech.chargePerHour > 500;
    case "daily-under-2000":
      return tech.chargePerDay <= 2000;
  }
}

export function normalizeTradeSlug(categoryOrSlug: string): string {
  const clean = categoryOrSlug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const exact = TECHNICIAN_TRADES.find((t) => t.slug === clean || t.name.toLowerCase() === categoryOrSlug.trim().toLowerCase());
  if (exact) return exact.slug;
  if (clean.includes("plumb")) return "plumber";
  if (clean.includes("electr")) return "electrician";
  if (clean.includes("mason")) return "mason-worker";
  if (clean.includes("waterproof")) return "waterproofing";
  if (clean.includes("paint")) return "painter";
  if (clean.includes("weld") || clean.includes("fabricat")) return "welder";
  if (clean.includes("ceiling") || clean.includes("pop")) return "false-ceiling-pop";
  if (clean.includes("tile") || clean.includes("floor") || clean.includes("marble")) return "tile-flooring";
  if (clean.includes("carpent")) return "carpenter";
  if (clean.includes("civil") || clean.includes("engin") || clean.includes("architect")) return "civil-engineer";
  if (clean.includes("borewell") || clean.includes("motor") || clean.includes("pump")) return "borewell-motor";
  return clean || "others";
}

export function getTradeMeta(slugOrName: string): TechnicianTradeMeta {
  const slug = normalizeTradeSlug(slugOrName);
  return TECHNICIAN_TRADES.find((t) => t.slug === slug) ?? TECHNICIAN_TRADES[TECHNICIAN_TRADES.length - 1];
}

// ─── Pure Ranking, Pricing & Slot Helpers ─────────────────────────────────────

export function computeTechnicianBayesianRating(
  avgRating: number,
  reviewCount: number,
  priorMean = 4.1,
  confidenceC = 5
): number {
  const v = Math.max(0, Number(reviewCount) || 0);
  const r = Math.max(0, Math.min(5, Number(avgRating) || 0));
  return Number(((v * r + confidenceC * priorMean) / (v + confidenceC)).toFixed(2));
}

export function computeTechnicianRankScore(input: {
  distanceKm: number | null | undefined;
  serviceRadiusKm: number;
  avgRating: number;
  reviewCount: number;
  completedJobs: number;
  acceptedJobs: number;
  cancelledJobs: number;
  totalRequests: number;
  isAvailableToday: boolean;
  daysSinceVerified?: number | null;
}): number {
  // Distance decay (neutral 0.5 when buyer GPS is unknown)
  const distanceScore =
    typeof input.distanceKm === "number" && Number.isFinite(input.distanceKm)
      ? 1 / (1 + Math.max(0, input.distanceKm) / Math.max(5, input.serviceRadiusKm * 0.4))
      : 0.5;

  // Bayesian smoothed rating normalized to 0..1
  const bayes = computeTechnicianBayesianRating(input.avgRating, input.reviewCount);
  const ratingScore = bayes / 5;

  // Reliability (acceptance + low cancellation penalty)
  const reqCount = Math.max(0, input.totalRequests);
  const acceptanceRate = reqCount >= 3 ? Math.min(1, input.acceptedJobs / reqCount) : 0.85;
  const cancellationRate = reqCount >= 3 ? Math.min(1, input.cancelledJobs / reqCount) : 0;
  const cancelPenaltyScore = Math.max(0, 1 - cancellationRate * 5);
  const reliabilityScore = acceptanceRate * 0.5 + cancelPenaltyScore * 0.5;

  // Experience/volume velocity (log-scaled)
  const velocityScore = Math.min(1, Math.log1p(Math.max(0, input.completedJobs)) / Math.log1p(50));

  // Availability today
  const availabilityScore = input.isAvailableToday ? 1 : 0.35;

  const base =
    distanceScore * 35 +
    reliabilityScore * 25 +
    ratingScore * 20 +
    velocityScore * 10 +
    availabilityScore * 10;

  // Cold-start boost (+6) for newly verified pros in their first 14 days
  const coldStart =
    typeof input.daysSinceVerified === "number" && input.daysSinceVerified >= 0 && input.daysSinceVerified <= 14
      ? 6
      : 0;

  return Number(Math.min(100, base + coldStart).toFixed(2));
}

export function computeTechnicianBookingEstimate(params: {
  bookingType: TechnicianPricingMode;
  chargePerHour: number;
  chargePerDay: number;
  visitCharge: number;
  estimatedHours?: number;
}): number {
  const hours = Math.max(1, Math.min(24, Number(params.estimatedHours) || 2));
  switch (params.bookingType) {
    case "DAILY":
      return Math.max(0, Math.round(params.chargePerDay));
    case "VISIT_INSPECTION":
    case "PROJECT_QUOTE":
      return Math.max(0, Math.round(params.visitCharge));
    case "HOURLY":
    default:
      return Math.max(0, Math.round(params.chargePerHour * hours));
  }
}

export function deriveTimeSlotsForWorkingHours(workingHours?: string | null): string[] {
  const raw = (workingHours || "").toLowerCase();
  if (raw.includes("24/7") || raw.includes("emergency")) {
    return [
      "Morning (8:00 AM - 12:00 PM)",
      "Afternoon (12:00 PM - 4:00 PM)",
      "Evening (4:00 PM - 8:00 PM)",
      "Night / Emergency (Within 1 Hour)"
    ];
  }
  if (raw.includes("early") || raw.includes("7:00 am - 4:00 pm")) {
    return [
      "Early Morning (7:00 AM - 10:00 AM)",
      "Late Morning (10:00 AM - 1:00 PM)",
      "Afternoon (1:00 PM - 4:00 PM)"
    ];
  }
  if (raw.includes("9:00 am - 8:00 pm") || raw.includes("8:30 pm")) {
    return [
      "Morning (9:00 AM - 12:00 PM)",
      "Afternoon (12:00 PM - 4:00 PM)",
      "Evening (4:00 PM - 8:00 PM)",
      "Urgent (Within 2 Hours)"
    ];
  }
  return [
    "Morning (8:30 AM - 12:00 PM)",
    "Afternoon (12:00 PM - 4:00 PM)",
    "Evening (4:00 PM - 6:30 PM)",
    "Urgent (Same Day)"
  ];
}

// ─── Zod Validation Schemas ───────────────────────────────────────────────────

const MAX_INLINE_IMAGE_CHARS = 750_000; // ~550KB binary after base64 encoding

export const technicianRegistrationSchema = z.object({
  registrationToken: z.string().optional(),
  tempPassword: z.string().min(6).max(128).optional(),
  contactPerson: z.string().trim().min(2, "Name is required").max(120),
  mobile: z.string().trim().min(10, "Enter a valid 10-digit mobile number").max(15),
  email: z.string().trim().email("Enter a valid email").max(180),
  businessName: z.string().trim().min(2, "Service or Business name is required").max(160),
  categories: z.array(z.string().trim().min(1).max(60)).min(1, "Select at least one skill or category").max(10),
  pricingMode: z.enum(TECHNICIAN_PRICING_MODES).default("HOURLY"),
  visitCharge: z.coerce.number().int().min(0).max(50_000).default(199),
  chargePerHour: z.coerce.number().int().min(0).max(50_000).default(350),
  chargePerDay: z.coerce.number().int().min(0).max(500_000).default(1800),
  crewSize: z.coerce.number().int().min(1).max(50).default(1),
  addressLine1: z.string().trim().min(4, "Address is required").max(240),
  city: z.string().trim().min(2, "City is required").max(120),
  state: z.string().trim().min(2, "State is required").max(120),
  postalCode: z.string().trim().min(4, "Postal code is required").max(20),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  serviceRadiusKm: z.coerce.number().int().min(5).max(150).default(25),
  availableDays: z
    .array(z.string().trim().min(2).max(12))
    .min(1, "Select at least one available day")
    .max(7)
    .default(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]),
  workingHours: z.string().trim().min(3).max(80).default("8:00 AM - 6:00 PM"),
  avatar: z
    .string()
    .max(MAX_INLINE_IMAGE_CHARS, "Profile photo is too large. Please upload an image under 500KB.")
    .default("/images/technicians/plumber.webp"),
  portfolioImages: z.array(z.string().max(MAX_INLINE_IMAGE_CHARS)).max(6).optional().default([]),
  kycBadges: z.array(z.string().trim().min(2).max(40)).max(6).optional().default([]),
  experienceYears: z.coerce.number().int().min(0).max(60).default(1),
  bio: z.string().trim().max(1000).optional()
});

export type TechnicianRegistrationInput = z.infer<typeof technicianRegistrationSchema>;

export const technicianProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  businessName: z.string().trim().min(2).max(160).optional(),
  categories: z.array(z.string().trim().min(1).max(60)).min(1).max(10).optional(),
  tagline: z.string().trim().max(160).optional(),
  pricingMode: z.enum(TECHNICIAN_PRICING_MODES).optional(),
  visitCharge: z.coerce.number().int().min(0).max(50_000).optional(),
  chargePerHour: z.coerce.number().int().min(0).max(50_000).optional(),
  chargePerDay: z.coerce.number().int().min(0).max(500_000).optional(),
  crewSize: z.coerce.number().int().min(1).max(50).optional(),
  serviceRadiusKm: z.coerce.number().int().min(5).max(150).optional(),
  workingHours: z.string().trim().min(3).max(80).optional(),
  availableDays: z.array(z.string().trim().min(2).max(12)).min(1).max(7).optional(),
  isAvailableToday: z.boolean().optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  bio: z.string().trim().max(1000).nullable().optional(),
  avatar: z.string().max(MAX_INLINE_IMAGE_CHARS).nullable().optional(),
  kycBadges: z.array(z.string().trim().min(2).max(40)).max(6).optional(),
  addressLine1: z.string().trim().min(3).max(240).optional(),
  city: z.string().trim().min(2).max(120).optional(),
  state: z.string().trim().min(2).max(120).optional(),
  postalCode: z.string().trim().min(4).max(20).optional(),
  latitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  longitude: z.coerce.number().min(-180).max(180).nullable().optional()
});

export type TechnicianProfileUpdateInput = z.infer<typeof technicianProfileUpdateSchema>;

export const technicianBookingSchema = z.object({
  technicianId: z.string().min(1, "Technician ID is required").optional(),
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  customerPhone: z.string().trim().min(10, "Valid phone number is required").max(15),
  serviceCategory: z.string().trim().min(1, "Service category is required").max(80),
  bookingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Preferred date must be YYYY-MM-DD"),
  timeSlot: z.string().trim().min(1, "Preferred time slot is required").max(80),
  bookingType: z.enum(TECHNICIAN_PRICING_MODES).default("HOURLY"),
  estimatedHours: z.coerce.number().int().min(1).max(24).optional().default(2),
  address: z.string().trim().min(4, "Service address is required").max(400),
  siteLat: z.coerce.number().min(-90).max(90).optional().nullable(),
  siteLng: z.coerce.number().min(-180).max(180).optional().nullable(),
  issuePhotoUrl: z.string().max(MAX_INLINE_IMAGE_CHARS).optional().nullable(),
  notes: z.string().trim().max(1000).optional()
});

export type TechnicianBookingInput = z.infer<typeof technicianBookingSchema>;

export const technicianBookingStatusSchema = z.object({
  status: z.enum(TECHNICIAN_BOOKING_STATUSES),
  arrivalEta: z.string().trim().max(80).optional().nullable(),
  cancellationReason: z.string().trim().max(300).optional().nullable(),
  completionPin: z.string().trim().regex(/^\d{4}$/).optional().nullable()
});

export const technicianReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  punctualityRating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  workQualityRating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  comment: z.string().trim().max(800).optional().nullable()
});

export type TechnicianReviewInput = z.infer<typeof technicianReviewSchema>;

// ─── DTO Types ────────────────────────────────────────────────────────────────

export type TechnicianReviewDto = {
  id: string;
  bookingId: string;
  customerName: string;
  rating: number;
  punctualityRating: number | null;
  workQualityRating: number | null;
  comment: string | null;
  createdAt: string;
};

export type Technician = {
  id: string;
  sellerProfileId?: string;
  name: string;
  mobile: string;
  email: string;
  businessName: string;
  partnerId: string;
  categories: string[];
  primaryCategory: string;
  tagline: string;
  pricingMode: TechnicianPricingMode;
  visitCharge: number;
  chargePerHour: number;
  chargePerDay: number;
  crewSize: number;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
  serviceRadiusKm: number;
  availableDays: string[];
  workingHours: string;
  isAvailableToday: boolean;
  avatar: string;
  portfolioImages?: string[];
  kycBadges?: string[];
  experienceYears: number;
  bio?: string;
  rating: number;
  bayesianRating?: number;
  reviewCount: number;
  completedJobs?: number;
  cancelledJobs?: number;
  acceptedJobs?: number;
  totalRequests?: number;
  organicScore?: number;
  isAssured: boolean;
  isFeatured?: boolean;
  isPhoneMasked?: boolean;
  withinServiceRadius?: boolean;
  badge?: string;
  createdAt: string;
  distanceKm?: number | null;
  verificationStatus?: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason?: string | null;
  recentReviews?: TechnicianReviewDto[];
};

export type PublicTechnician = Technician;

export type TechnicianBookingDto = {
  id: string;
  bookingId: string;
  serviceRequestId: string;
  technicianProfileId: string;
  technicianId: string;
  partnerId: string;
  technicianName: string;
  technicianPhone: string;
  technicianBusinessName?: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  serviceCategory: string;
  bookingDate: string;
  timeSlot: string;
  bookingType: TechnicianPricingMode;
  estimatedHours: number;
  estimatedTotal: number;
  estimatedTotalInr: number;
  address: string;
  customerAddress: string;
  siteLat: number | null;
  siteLng: number | null;
  issuePhotoUrl: string | null;
  notes: string | null;
  status: TechnicianBookingStatus;
  completionPin?: string;
  arrivalEta: string | null;
  cancellationReason: string | null;
  hasReview?: boolean;
  review?: TechnicianReviewDto | null;
  acceptedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
};
