import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { z } from "zod";
import {
  technicianBookingSchema,
  technicianRegistrationSchema,
  type PublicTechnician,
  type Technician,
  type TechnicianBookingInput,
  type TechnicianRegistrationInput
} from "@etukas/shared";
import { AdminNotificationType } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { optionalAuth, requireAuth, requireRole, verifyOnboardingToken } from "../../middleware/auth.js";
import { emailService } from "../../services/email.service.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const techniciansRouter = Router();

techniciansRouter.patch("/me", requireAuth, requireRole("SELLER"), async (req, res, next) => {
  try {
    const input = z.object({
      name: z.string().trim().min(2).max(120),
      workingHours: z.string().trim().min(3).max(80),
      availableDays: z.array(z.string().trim().min(2).max(12)).min(1).max(7),
      isAvailableToday: z.boolean(),
      chargePerHour: z.number().min(0).max(100000),
      chargePerDay: z.number().min(0).max(1000000),
      addressLine1: z.string().trim().min(3).max(200),
      city: z.string().trim().min(2).max(100),
      state: z.string().trim().min(2).max(100),
      postalCode: z.string().trim().min(4).max(12),
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180)
    }).parse(req.body);
    const list = loadTechnicians();
    const index = list.findIndex((tech) => tech.id === req.user!.id || tech.email.toLowerCase() === req.user!.email.toLowerCase());
    if (index < 0) throw new HttpError(404, "TECHNICIAN_NOT_FOUND", "Technician profile not found");
    list[index] = { ...list[index], ...input };
    saveTechnicians(list);
    return sendOk(res, sanitizeTechnician(list[index]));
  } catch (error) { next(error); }
});

export function sanitizeTechnician(tech: Technician): PublicTechnician {
  const { passwordHash: _ph, refreshTokenHash: _rt, tempPassword: _tp, ...safe } = tech;
  return safe;
}

// ---------- Helpers & Math ----------

/**
 * Generates an automated Service Request ID following the pattern:
 * ET<CategoryCode><TechnicianInitial><6RandomDigits>
 * e.g. "ETPS123456"
 *   E = Etukas
 *   T = Technician
 *   P = Plumber (E = Electrician, M = Mason, P = Painter, W = Welder, C = Carpenter, A = Architect/Civil, S = Service)
 *   S = Sanjay (first letter of technician name)
 *   123456 = 6 random digits
 */
export function generateServiceRequestId(category: string, technicianName: string): string {
  const catUpper = (category || "").toUpperCase();
  let catCode = "S"; // default Service
  if (catUpper.includes("PLUMB")) catCode = "P";
  else if (catUpper.includes("ELECTR")) catCode = "E";
  else if (catUpper.includes("MASON")) catCode = "M";
  else if (catUpper.includes("PAINT")) catCode = "P";
  else if (catUpper.includes("WELD")) catCode = "W";
  else if (catUpper.includes("CARPENT")) catCode = "C";
  else if (catUpper.includes("CIVIL") || catUpper.includes("ARCHITECT") || catUpper.includes("ENGIN")) catCode = "A";
  else if (category.trim()) catCode = category.trim()[0].toUpperCase();

  // Strip common honorifics/titles (Mr., Er., Dr., Sri, Smt.) to get the actual first name letter
  const cleanName = (technicianName || "").replace(/^(Mr\.|Er\.|Dr\.|Sri|Smt)\s+/i, "").trim();
  const nameInitial = (cleanName[0] || "T").toUpperCase();

  // 6 random digits between 100000 and 999999
  const randomDigits = Math.floor(100000 + Math.random() * 900000).toString();

  return `ET${catCode}${nameInitial}${randomDigits}`;
}

export function deduceCategoriesAndAvatar(businessName?: string | null, contactPerson?: string | null, storeName?: string | null): { categories: string[]; primaryCategory: string; avatar: string } {
  const text = `${businessName || ""} ${contactPerson || ""} ${storeName || ""}`.toLowerCase();
  if (text.includes("plumb")) {
    return { categories: ["Plumber"], primaryCategory: "plumber", avatar: "/images/technicians/plumber.webp" };
  }
  if (text.includes("electr")) {
    return { categories: ["Electrician"], primaryCategory: "electrician", avatar: "/images/technicians/electrician.webp" };
  }
  if (text.includes("mason")) {
    return { categories: ["Mason Worker"], primaryCategory: "mason-worker", avatar: "/images/technicians/mason-worker.webp" };
  }
  if (text.includes("paint")) {
    return { categories: ["Painter"], primaryCategory: "painter", avatar: "/images/technicians/painter.webp" };
  }
  if (text.includes("weld")) {
    return { categories: ["Welder"], primaryCategory: "welder", avatar: "/images/technicians/welder.webp" };
  }
  if (text.includes("carpent")) {
    return { categories: ["Carpenter"], primaryCategory: "carpenter", avatar: "/images/technicians/carpenter.webp" };
  }
  if (text.includes("civil") || text.includes("engin") || text.includes("architect")) {
    return { categories: ["Civil Engineer"], primaryCategory: "civil-engineer", avatar: "/images/technicians/civil-engineer.webp" };
  }
  return { categories: ["Plumber", "General Technician"], primaryCategory: "plumber", avatar: "/images/technicians/plumber.webp" };
}

function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function generatePartnerId(): string {
  const num = crypto.randomInt(10000, 99999);
  return `TECH${num}`;
}

export function cleanPhone(phone?: string | null): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "").slice(-10);
}

// ---------- Data Store with File Persistence ----------

// Resolves consistently to <project-root>/server/data
const DATA_DIR = path.resolve(__dirname, "../../../data");
const TECHNICIANS_FILE = path.join(DATA_DIR, "technicians.json");
const BOOKINGS_FILE = path.join(DATA_DIR, "technician-bookings.json");

// Default starter technicians with realistic AP & Telangana locations centered near Kakinada (default lat: 16.9891, lng: 82.2475)
const SEED_TECHNICIANS: Technician[] = [
  {
    id: "tech-plumber-1",
    partnerId: "TECH10245",
    name: "Ramesh Kumar Varma",
    mobile: "9848022334",
    email: "ramesh.plumber@etukas.partner",
    businessName: "Sri Sai Plumbing & Sanitary Works",
    categories: ["Plumber", "Mason Worker"],
    primaryCategory: "plumber",
    tagline: "Leakage Repair, Pipe Fitting & Water Tank Setup",
    addressLine1: "Door No. 3-45, Main Road, Karapa",
    city: "Kakinada Rural",
    state: "Andhra Pradesh",
    postalCode: "533462",
    latitude: 16.9925,
    longitude: 82.2498,
    serviceRadiusKm: 25,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 7:00 PM",
    isAvailableToday: true,
    chargePerHour: 350,
    chargePerDay: 1800,
    originalPerHour: 450,
    discountPercent: 22,
    avatar: "/images/technicians/plumber.webp",
    experienceYears: 9,
    bio: "Certified plumber with 9+ years experience in domestic and commercial pipe fittings, CPVC/UPVC installations, bathroom fixtures, and emergency leakage fixes.",
    rating: 4.9,
    reviewCount: 142,
    isAssured: true,
    isAd: true,
    badge: "Top Discount of the Sale",
    createdAt: new Date(Date.now() - 30 * 86400000).toISOString()
  },
  {
    id: "tech-electrician-1",
    partnerId: "TECH10246",
    name: "M. Venkateswara Rao",
    mobile: "9848133445",
    email: "venkat.electric@etukas.partner",
    businessName: "Venkateswara Electrical Services",
    categories: ["Electrician"],
    primaryCategory: "electrician",
    tagline: "House Wiring, Inverter & MCB Panel Works",
    addressLine1: "Cinema Road, Near RTC Complex",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533001",
    latitude: 16.9742,
    longitude: 82.2384,
    serviceRadiusKm: 30,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    workingHours: "7:30 AM - 8:30 PM",
    isAvailableToday: true,
    chargePerHour: 380,
    chargePerDay: 2000,
    originalPerHour: 500,
    discountPercent: 24,
    avatar: "/images/technicians/electrician.webp",
    experienceYears: 11,
    bio: "Specialized in 3-phase wiring, smart home setup, earthing pit construction, inverter/UPS installation, and fault finding.",
    rating: 4.8,
    reviewCount: 189,
    isAssured: true,
    isAd: false,
    badge: "Quick 30m Arrival",
    createdAt: new Date(Date.now() - 28 * 86400000).toISOString()
  },
  {
    id: "tech-mason-1",
    partnerId: "TECH10247",
    name: "K. Appa Rao & Team",
    mobile: "9848244556",
    email: "apparao.mason@etukas.partner",
    businessName: "Sri Lakshmi Civil & Mason Works",
    categories: ["Mason Worker", "Tile & Flooring Specialist"],
    primaryCategory: "mason-worker",
    tagline: "Brick Work, Plastering & Concrete Casting",
    addressLine1: "Bhanugudi Junction, Cinema Road",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533003",
    latitude: 16.968,
    longitude: 82.235,
    serviceRadiusKm: 40,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 6:00 PM",
    isAvailableToday: true,
    chargePerHour: 320,
    chargePerDay: 1600,
    originalPerHour: 400,
    discountPercent: 20,
    avatar: "/images/technicians/mason-worker.webp",
    experienceYears: 14,
    bio: "Head mason leading skilled teams for brick laying, RCC slab casting, boundary walls, plastering, and stone masonry.",
    rating: 4.7,
    reviewCount: 96,
    isAssured: true,
    isAd: true,
    badge: "Most Booked This Month",
    createdAt: new Date(Date.now() - 25 * 86400000).toISOString()
  },
  {
    id: "tech-painter-1",
    partnerId: "TECH10248",
    name: "Srinivas Royal Paints",
    mobile: "9848355667",
    email: "srinivas.paints@etukas.partner",
    businessName: "Royal Paint & Texture Finishes",
    categories: ["Painter", "Waterproofing Expert"],
    primaryCategory: "painter",
    tagline: "Interior, Exterior & Waterproof Texture Painting",
    addressLine1: "Near Railway Station Road",
    city: "Samalkot",
    state: "Andhra Pradesh",
    postalCode: "533440",
    latitude: 17.0543,
    longitude: 82.1672,
    serviceRadiusKm: 35,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 6:30 PM",
    isAvailableToday: true,
    chargePerHour: 280,
    chargePerDay: 1500,
    originalPerHour: 380,
    discountPercent: 26,
    avatar: "/images/technicians/painter.webp",
    experienceYears: 8,
    bio: "Professional painter trained in Asian Paints and Berger Royale finishes, exterior weather-proof coatings, putty work, and damping treatments.",
    rating: 4.9,
    reviewCount: 112,
    isAssured: true,
    isAd: false,
    badge: "Top Discount of the Sale",
    createdAt: new Date(Date.now() - 20 * 86400000).toISOString()
  },
  {
    id: "tech-welder-1",
    partnerId: "TECH10249",
    name: "G. Satyanarayana Fabrications",
    mobile: "9848466778",
    email: "satya.welder@etukas.partner",
    businessName: "Satya Iron & Steel Fabricators",
    categories: ["Welder"],
    primaryCategory: "welder",
    tagline: "Grills, Rolling Shutters, Gates & Roofing Truss",
    addressLine1: "Industrial Estate, ADB Road",
    city: "Peddapuram",
    state: "Andhra Pradesh",
    postalCode: "533437",
    latitude: 17.0782,
    longitude: 82.1384,
    serviceRadiusKm: 45,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:30 AM - 7:00 PM",
    isAvailableToday: true,
    chargePerHour: 400,
    chargePerDay: 2200,
    originalPerHour: 520,
    discountPercent: 23,
    avatar: "/images/technicians/welder.webp",
    experienceYears: 12,
    bio: "Arc, MIG, and TIG welding for iron gates, balcony safety grills, steel staircases, warehouse structural sheds, and sheet metal repairs.",
    rating: 4.8,
    reviewCount: 78,
    isAssured: true,
    isAd: false,
    badge: "Heavy Work Specialist",
    createdAt: new Date(Date.now() - 18 * 86400000).toISOString()
  },
  {
    id: "tech-carpenter-1",
    partnerId: "TECH10250",
    name: "Chinna Woodcraft",
    mobile: "9848577889",
    email: "chinna.carpenter@etukas.partner",
    businessName: "Sri Devi Woodcraft & Modular Works",
    categories: ["Carpenter", "False Ceiling & POP"],
    primaryCategory: "carpenter",
    tagline: "Modular Kitchen, Doors, Windows & Wardrobes",
    addressLine1: "Jawahar Street, Jagannaickpur",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533002",
    latitude: 16.9531,
    longitude: 82.234,
    serviceRadiusKm: 30,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "9:00 AM - 7:00 PM",
    isAvailableToday: true,
    chargePerHour: 360,
    chargePerDay: 1900,
    originalPerHour: 480,
    discountPercent: 25,
    avatar: "/images/technicians/carpenter.webp",
    experienceYears: 10,
    bio: "Expert carpenter for teakwood doors, frames, modular plywood wardrobes, kitchen cabinets, hinge repairs, and lock installations.",
    rating: 4.9,
    reviewCount: 134,
    isAssured: true,
    isAd: false,
    badge: "Top Rated Expert",
    createdAt: new Date(Date.now() - 15 * 86400000).toISOString()
  },
  {
    id: "tech-engineer-1",
    partnerId: "TECH10251",
    name: "Er. P. Ramachandra Murthy, B.Tech",
    mobile: "9848688990",
    email: "murthy.civil@etukas.partner",
    businessName: "Murthy Civil & Structural Consultants",
    categories: ["Civil Engineer", "Construction Supervisor"],
    primaryCategory: "civil-engineer",
    tagline: "Municipal Plan Approvals, Structural Design & Site Audits",
    addressLine1: "Suryaraopeta, Near Collector Office",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533001",
    latitude: 16.982,
    longitude: 82.242,
    serviceRadiusKm: 60,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "9:00 AM - 6:00 PM",
    isAvailableToday: true,
    chargePerHour: 750,
    chargePerDay: 4500,
    originalPerHour: 1000,
    discountPercent: 25,
    avatar: "/images/technicians/civil-engineer.webp",
    experienceYears: 16,
    bio: "Licensed Civil & Structural Engineer. 2D/3D building plans, municipal panchayat approvals, soil test review, slab supervision, and structural stability certifications.",
    rating: 5.0,
    reviewCount: 88,
    isAssured: true,
    isAd: true,
    badge: "Etukas Verified Professional",
    createdAt: new Date(Date.now() - 12 * 86400000).toISOString()
  },
  {
    id: "tech-others-1",
    partnerId: "TECH10252",
    name: "Babu Demolition & Core Cutting",
    mobile: "9848799001",
    email: "babu.demolition@etukas.partner",
    businessName: "Babu Site Excavation & Heavy Cutters",
    categories: ["Others", "Demolition & Core Cutting"],
    primaryCategory: "others",
    tagline: "Concrete Core Cutting, Wall Chipping & Site Clearing",
    addressLine1: "Subhash Road, Danavaipeta",
    city: "Rajahmundry",
    state: "Andhra Pradesh",
    postalCode: "533103",
    latitude: 17.0005,
    longitude: 81.78,
    serviceRadiusKm: 50,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    workingHours: "7:00 AM - 8:00 PM",
    isAvailableToday: true,
    chargePerHour: 450,
    chargePerDay: 2500,
    originalPerHour: 600,
    discountPercent: 25,
    avatar: "/images/technicians/others.webp",
    experienceYears: 13,
    bio: "Specialized machines for RCC core cutting for AC/plumbing pipes, wall dismantling, rubble clearance, and site levelling work.",
    rating: 4.7,
    reviewCount: 64,
    isAssured: true,
    isAd: false,
    badge: "Fast On-Demand Crew",
    createdAt: new Date(Date.now() - 10 * 86400000).toISOString()
  }
];

let techniciansMemoryCache: Technician[] | null = null;
const bookingsMemoryStore = new Map<string, Record<string, unknown>>();
let bookingsInitialized = false;

function normalizeLoadedTechnician(t: Technician): Technician {
  const { tempPassword: _tp, ...rest } = t;
  return {
    ...rest,
    verificationStatus: t.verificationStatus || "APPROVED"
  };
}

export function loadTechnicians(): Technician[] {
  if (techniciansMemoryCache) {
    return techniciansMemoryCache.map((t) => ({ ...t }));
  }

  try {
    const candidateFiles = [
      TECHNICIANS_FILE,
      path.resolve(process.cwd(), "server", "data", "technicians.json"),
      path.resolve(process.cwd(), "data", "technicians.json")
    ];
    for (const candidate of candidateFiles) {
      if (fs.existsSync(candidate)) {
        const data = fs.readFileSync(candidate, "utf8");
        const list = JSON.parse(data) as Technician[];
        if (Array.isArray(list) && list.length > 0) {
          techniciansMemoryCache = list.map(normalizeLoadedTechnician);
          return techniciansMemoryCache.map((t) => ({ ...t }));
        }
      }
    }

    techniciansMemoryCache = SEED_TECHNICIANS.map(normalizeLoadedTechnician);
    if (!process.env.VITEST) {
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        fs.writeFileSync(TECHNICIANS_FILE, JSON.stringify(techniciansMemoryCache, null, 2), "utf8");
      } catch {
        // Expected on read-only serverless filesystems (e.g., Vercel)
      }
    }
    return techniciansMemoryCache.map((t) => ({ ...t }));
  } catch (err) {
    console.error("Failed to load technicians file, using seed:", err);
    techniciansMemoryCache = SEED_TECHNICIANS.map(normalizeLoadedTechnician);
    return techniciansMemoryCache.map((t) => ({ ...t }));
  }
}

export function saveTechnicians(list: Technician[]): void {
  const sanitizedForStorage = list.map((t) => {
    const { tempPassword: _tp, ...rest } = t;
    return rest;
  });
  techniciansMemoryCache = sanitizedForStorage.map((t) => ({ ...t }));

  if (process.env.VITEST) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(TECHNICIANS_FILE, JSON.stringify(sanitizedForStorage, null, 2), "utf8");
  } catch {
    // Non-fatal on read-only serverless filesystems
  }
}

export type TechnicianIdentifier =
  | string
  | {
      id?: string | null;
      partnerId?: string | null;
      sellerId?: string | null;
      userId?: string | null;
      email?: string | null;
      mobile?: string | null;
      businessName?: string | null;
    };

export function updateTechnicianStatus(
  identifier: TechnicianIdentifier,
  status: "PENDING" | "APPROVED" | "REJECTED",
  rejectionReason?: string | null
): Technician | null {
  const list = loadTechnicians();

  let targetId = "";
  let targetPartnerId = "";
  let targetEmail = "";
  let targetMobile = "";
  let targetBusinessName = "";

  if (typeof identifier === "string") {
    const trimmed = identifier.trim();
    targetId = trimmed.toLowerCase();
    targetPartnerId = trimmed.toLowerCase();
    targetEmail = trimmed.toLowerCase();
    targetMobile = cleanPhone(trimmed);
    targetBusinessName = trimmed.toLowerCase();
  } else if (identifier && typeof identifier === "object") {
    targetId = (identifier.id || identifier.userId || "").trim().toLowerCase();
    targetPartnerId = (identifier.partnerId || identifier.sellerId || "").trim().toLowerCase();
    targetEmail = (identifier.email || "").trim().toLowerCase();
    targetMobile = cleanPhone(identifier.mobile);
    targetBusinessName = (identifier.businessName || "").trim().toLowerCase();
  }

  const index = list.findIndex((t) => {
    const tId = t.id.toLowerCase().trim();
    const tPartnerId = t.partnerId.toLowerCase().trim();
    const tEmail = t.email.toLowerCase().trim();
    const tMobile = cleanPhone(t.mobile);
    const tBiz = t.businessName.toLowerCase().trim();

    // Check matches
    if (targetId && (tId === targetId || tPartnerId === targetId)) return true;
    if (targetPartnerId && (tPartnerId === targetPartnerId || tId === targetPartnerId)) return true;
    if (targetEmail && tEmail === targetEmail) return true;
    if (targetMobile && tMobile && tMobile === targetMobile) return true;
    if (targetBusinessName && tBiz === targetBusinessName) return true;

    return false;
  });

  if (index < 0) return null;

  list[index] = {
    ...list[index],
    verificationStatus: status,
    rejectionReason: status === "REJECTED" ? (rejectionReason ?? null) : null
  };
  saveTechnicians(list);
  return list[index];
}

function getBookingsFilePaths(): string[] {
  return [
    BOOKINGS_FILE,
    path.resolve(process.cwd(), "server", "data", "technician-bookings.json"),
    path.resolve(process.cwd(), "data", "technician-bookings.json")
  ];
}

export async function findTechnicianForUser(user: { id: string; email?: string; roles?: string[] }): Promise<Technician | null> {
  const list = loadTechnicians();
  const userId = user.id.toLowerCase().trim();
  const userEmail = (user.email || "").toLowerCase().trim();

  // 1. Direct match on id, partnerId, or email in loaded technicians
  let tech = list.find((t) => {
    const tId = t.id.toLowerCase().trim();
    const tPartnerId = t.partnerId.toLowerCase().trim();
    const tEmail = (t.email || "").toLowerCase().trim();
    return tId === userId || tPartnerId === userId || (userEmail && tEmail === userEmail);
  });
  if (tech) return tech;

  // 2. Query Prisma User to check phone / sellerProfile
  try {
    const dbUser = await prisma.user.findFirst({
      where: {
        OR: [
          { id: user.id },
          ...(user.email ? [{ email: { equals: user.email, mode: "insensitive" as const } }] : [])
        ]
      },
      include: {
        sellerProfile: {
          include: { stores: true }
        }
      }
    });

    if (dbUser) {
      const cleanDbMobile = cleanPhone(dbUser.mobile);
      const sellerId = dbUser.sellerProfile?.sellerId?.toLowerCase().trim();
      const profileId = dbUser.sellerProfile?.id?.toLowerCase().trim();

      tech = list.find((t) => {
        if (cleanDbMobile && cleanPhone(t.mobile) === cleanDbMobile) return true;
        if (sellerId && (t.partnerId.toLowerCase().trim() === sellerId || t.id.toLowerCase().trim() === sellerId)) return true;
        if (profileId && (t.id.toLowerCase().trim() === profileId || t.partnerId.toLowerCase().trim() === profileId)) return true;
        if (dbUser.email && t.email.toLowerCase().trim() === dbUser.email.toLowerCase().trim()) return true;
        return false;
      });

      if (tech) return tech;

      if (dbUser.sellerProfile) {
        const p = dbUser.sellerProfile;
        const store = p.stores?.[0];
        return {
          id: p.id,
          partnerId: p.sellerId || p.id,
          name: p.contactPerson || dbUser.name || "Technician Partner",
          mobile: dbUser.mobile || store?.phone || "",
          email: dbUser.email || "",
          businessName: p.businessName || store?.name || "Professional Services",
          categories: ["Technician"],
          primaryCategory: "others",
          tagline: `${p.businessName || "Professional"} Services`,
          addressLine1: store?.addressLine1 || "",
          city: store?.city || "Kakinada",
          state: store?.state || "Andhra Pradesh",
          postalCode: store?.postalCode || "533001",
          latitude: Number(store?.latitude) || 16.9891,
          longitude: Number(store?.longitude) || 82.2475,
          serviceRadiusKm: store?.serviceRadiusKm || 25,
          availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
          workingHours: "8:00 AM - 7:00 PM",
          isAvailableToday: true,
          chargePerHour: 350,
          chargePerDay: 1800,
          originalPerHour: 450,
          discountPercent: 22,
          avatar: "/images/technicians/plumber.webp",
          experienceYears: 5,
          bio: "Verified technician partner.",
          rating: 5.0,
          reviewCount: 1,
          isAssured: true,
          isAd: false,
          badge: "Verified Partner",
          verificationStatus: p.verificationStatus as any,
          createdAt: p.createdAt.toISOString()
        };
      }
    }
  } catch {
    // DB offline fallback
  }

  return null;
}

function initBookingsStore(): void {
  if (bookingsInitialized) return;
  bookingsInitialized = true;
  const filePaths = getBookingsFilePaths();
  for (const filePath of filePaths) {
    if (fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          for (const b of parsed) {
            const key = String(b.bookingId || b.id || "");
            if (key) bookingsMemoryStore.set(key, b);
          }
          break;
        }
      } catch {}
    }
  }
}

function persistBookingsToDisk(): void {
  if (process.env.VITEST) return;
  try {
    const all = Array.from(bookingsMemoryStore.values());
    const dir = path.dirname(BOOKINGS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(all, null, 2), "utf8");
  } catch {
    // Non-fatal on read-only serverless filesystems
  }
}

export async function loadBookings(
  filter?: string | string[] | { id?: string; partnerId?: string; mobile?: string; email?: string; name?: string }
): Promise<Record<string, unknown>[]> {
  initBookingsStore();
  const memoryBookings = Array.from(bookingsMemoryStore.values());

  let dbBookings: Record<string, unknown>[] = [];
  try {
    const notifications = await prisma.adminNotification.findMany({
      where: { type: AdminNotificationType.PARTNER_ENQUIRY },
      orderBy: { createdAt: "desc" },
      take: 200
    });
    for (const n of notifications) {
      if (n.metadata && typeof n.metadata === "object") {
        const meta = n.metadata as Record<string, unknown>;
        if (meta.bookingId || meta.technicianId || meta.serviceCategory) {
          dbBookings.push({
            ...meta,
            id: meta.id || meta.bookingId || n.id,
            bookingId: meta.bookingId || meta.id || n.id,
            createdAt: meta.createdAt || n.createdAt.toISOString()
          });
        }
      }
    }
  } catch {
    // Non-blocking DB fallback
  }

  // Merge in-memory bookings (most recent runtime updates) + PostgreSQL persistent bookings
  const map = new Map<string, Record<string, unknown>>();
  for (const b of [...memoryBookings, ...dbBookings]) {
    const key = String(b.bookingId || b.id || "");
    if (key && !map.has(key)) {
      map.set(key, b);
    }
  }
  let allBookings = Array.from(map.values());

  // Auto-enrich legacy bookings
  const techList = loadTechnicians();
  allBookings = allBookings.map((b) => {
    const match = techList.find(
      (t) =>
        t.id === b.technicianId ||
        t.partnerId === b.technicianId ||
        t.partnerId === b.partnerId ||
        (b.technicianName && t.name.toLowerCase() === String(b.technicianName).toLowerCase())
    );
    const bAddress = String(b.address || b.customerAddress || "");
    const sId = String(b.serviceRequestId || b.bookingId || b.id || "");
    return {
      ...b,
      id: b.id || b.bookingId || sId,
      bookingId: b.bookingId || b.id || sId,
      serviceRequestId: sId,
      orderId: sId,
      partnerId: b.partnerId || match?.partnerId || "",
      technicianId: b.technicianId || match?.id || "",
      technicianName: b.technicianName || match?.name || "Technician Partner",
      technicianPhone: b.technicianPhone || match?.mobile || "",
      technicianEmail: b.technicianEmail || match?.email || "",
      address: bAddress || "Location provided upon confirmation",
      customerAddress: b.customerAddress || bAddress || "Location provided upon confirmation",
      customerName: b.customerName || "Valued Customer",
      customerPhone: b.customerPhone || "",
      status: b.status || "CONFIRMED"
    };
  });

  if (!filter) return allBookings;

  const targets = new Set<string>();
  const phoneTargets = new Set<string>();
  const nameTargets = new Set<string>();

  const addTarget = (val?: unknown) => {
    if (typeof val === "string" && val.trim()) {
      const lower = val.toLowerCase().trim();
      targets.add(lower);
      nameTargets.add(lower);
      const digits = val.replace(/\D/g, "");
      if (digits.length >= 10) phoneTargets.add(digits.slice(-10));
    }
  };

  if (typeof filter === "string") {
    addTarget(filter);
  } else if (Array.isArray(filter)) {
    for (const item of filter) addTarget(item);
  } else if (typeof filter === "object") {
    addTarget(filter.id);
    addTarget(filter.partnerId);
    addTarget(filter.email);
    addTarget(filter.mobile);
    addTarget(filter.name);
  }

  return allBookings.filter((b) => {
    const bTechId = String(b.technicianId || "").toLowerCase().trim();
    const bPartnerId = String(b.partnerId || "").toLowerCase().trim();
    const bTechEmail = String(b.technicianEmail || "").toLowerCase().trim();
    const bTechName = String(b.technicianName || "").toLowerCase().trim();
    const bPhone = String(b.technicianPhone || "").replace(/\D/g, "").slice(-10);

    if (bTechId && targets.has(bTechId)) return true;
    if (bPartnerId && targets.has(bPartnerId)) return true;
    if (bTechEmail && targets.has(bTechEmail)) return true;
    if (bTechName && nameTargets.has(bTechName)) return true;
    if (bPhone && phoneTargets.has(bPhone)) return true;

    return false;
  });
}

export async function loadCustomerBookings(
  customerIdentifiers: string[]
): Promise<Record<string, unknown>[]> {
  const all = await loadBookings();
  const targets = new Set(customerIdentifiers.map((i) => i.toLowerCase().trim()).filter(Boolean));
  const phoneTargets = new Set(
    customerIdentifiers
      .map((i) => i.replace(/\D/g, ""))
      .filter((p) => p.length >= 10)
      .map((p) => p.slice(-10))
  );

  return all.filter((b) => {
    const bCustomerId = String(b.customerId || "").toLowerCase().trim();
    const bPhone = String(b.customerPhone || "").replace(/\D/g, "").slice(-10);
    const bEmail = String(b.customerEmail || "").toLowerCase().trim();

    if (bCustomerId && targets.has(bCustomerId)) return true;
    if (bPhone && phoneTargets.has(bPhone)) return true;
    if (bEmail && targets.has(bEmail)) return true;

    return false;
  });
}

export async function saveBooking(booking: Record<string, unknown>): Promise<void> {
  initBookingsStore();
  const bId = String(booking.bookingId || booking.id || "");
  if (bId) {
    bookingsMemoryStore.set(bId, booking);
  }
  persistBookingsToDisk();

  try {
    await prisma.adminNotification.create({
      data: {
        type: AdminNotificationType.PARTNER_ENQUIRY,
        title: "New Service Booking Request",
        body: `${booking.customerName || "Customer"} booked ${booking.technicianName || "Technician"} for ${booking.serviceCategory || "Service"} on ${booking.bookingDate || "scheduled date"}`,
        metadata: booking as any
      }
    });
  } catch (err) {
    console.warn("Non-blocking DB booking sync error:", err);
  }
}

// ---------- Routes ----------

/**
 * GET /api/v1/technicians
 * Supports filtering by category, search query, distance, working hours, charge,
 * and sorts by NEAREST first relative to customer location (lat & lng).
 */
techniciansRouter.get("/", async (req, res, next) => {
  try {
    const categoryQuery = typeof req.query.category === "string" ? req.query.category.trim().toLowerCase() : undefined;
    const searchQuery = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : undefined;
    const maxDistQuery = typeof req.query.maxDistance === "string" ? Number(req.query.maxDistance) : undefined;
    const maxChargeQuery = typeof req.query.maxCharge === "string" ? Number(req.query.maxCharge) : undefined;
    const sort = typeof req.query.sort === "string" ? req.query.sort : "nearest";

    // Customer location (defaults to Kakinada construction site if none provided)
    const userLat = typeof req.query.lat === "string" && !isNaN(Number(req.query.lat)) ? Number(req.query.lat) : 16.9891;
    const userLng = typeof req.query.lng === "string" && !isNaN(Number(req.query.lng)) ? Number(req.query.lng) : 82.2475;

    let list = loadTechnicians();

    // 1. Sync with Prisma DB: check if any technicians in Prisma are approved
    try {
      const approvedProfiles = await prisma.sellerProfile.findMany({
        where: {
          verificationStatus: "APPROVED",
          OR: [
            { sellerId: { startsWith: "TECH", mode: "insensitive" } },
            { stores: { some: { slug: { startsWith: "tech-" } } } }
          ]
        },
        include: { user: true, stores: true }
      });

      let changed = false;
      for (const tech of list) {
        if (tech.verificationStatus !== "APPROVED") {
          const isDbApproved = approvedProfiles.some(
            (p) =>
              (p.sellerId && p.sellerId.toLowerCase() === tech.partnerId.toLowerCase()) ||
              p.id === tech.id ||
              (p.user?.email && p.user.email.toLowerCase() === tech.email.toLowerCase()) ||
              (p.user?.mobile && cleanPhone(p.user.mobile) === cleanPhone(tech.mobile))
          );
          if (isDbApproved) {
            tech.verificationStatus = "APPROVED";
            changed = true;
          }
        }
      }
      if (changed) {
        saveTechnicians(list);
      }

      // If any approved technician profile in Prisma is missing from file store, convert and include them
      for (const p of approvedProfiles) {
        const isTechProfile =
          (p.businessType as string) === "TECHNICIAN" ||
          (p.sellerId && p.sellerId.toUpperCase().startsWith("TECH")) ||
          p.stores.some((s) => s.slug.startsWith("tech-"));

        if (isTechProfile) {
          const alreadyInList = list.some(
            (t) =>
              (p.sellerId && t.partnerId.toLowerCase() === p.sellerId.toLowerCase()) ||
              t.id === p.id ||
              (p.user?.email && t.email.toLowerCase() === p.user.email.toLowerCase()) ||
              (p.user?.mobile && cleanPhone(t.mobile) === cleanPhone(p.user.mobile))
          );
          if (!alreadyInList) {
            const store = p.stores[0];
            const catInfo = deduceCategoriesAndAvatar(p.businessName, p.contactPerson || p.user?.name, store?.name);
            const techFromDb: Technician = {
              id: p.id,
              partnerId: p.sellerId || generatePartnerId(),
              name: p.contactPerson || p.user?.name || "Technician Partner",
              mobile: p.user?.mobile || store?.phone || "",
              email: p.user?.email || "",
              businessName: p.businessName || store?.name || "Verified Technical Services",
              categories: catInfo.categories,
              primaryCategory: catInfo.primaryCategory,
              tagline: `${p.businessName || catInfo.categories[0]} Services`,
              addressLine1: store?.addressLine1 || "",
              city: store?.city || "Kakinada",
              state: store?.state || "Andhra Pradesh",
              postalCode: store?.postalCode || "533001",
              latitude: Number(store?.latitude) || 16.9891,
              longitude: Number(store?.longitude) || 82.2475,
              serviceRadiusKm: store?.serviceRadiusKm || 25,
              availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
              workingHours: "8:00 AM - 7:00 PM",
              isAvailableToday: true,
              chargePerHour: 350,
              chargePerDay: 1800,
              originalPerHour: 450,
              discountPercent: 22,
              avatar: catInfo.avatar,
              experienceYears: 5,
              bio: `Verified professional technician providing quality ${catInfo.categories.join(", ")} services in ${store?.city || "your area"}.`,
              rating: 5.0,
              reviewCount: 1,
              isAssured: true,
              isAd: false,
              badge: "Verified Partner",
              verificationStatus: "APPROVED",
              createdAt: p.createdAt.toISOString()
            };
            list.unshift(techFromDb);
          }
        }
      }
    } catch {
      // Prisma offline or schema check skipped; continue with file store
    }

    // 2. Compute exact distance from user's current GPS / address location for each technician
    list = list.map((tech) => {
      const techLat = typeof tech.latitude === "number" && !isNaN(tech.latitude) ? tech.latitude : 16.9891;
      const techLng = typeof tech.longitude === "number" && !isNaN(tech.longitude) ? tech.longitude : 82.2475;
      const distanceKm = calculateDistanceKm(userLat, userLng, techLat, techLng);
      return {
        ...tech,
        distanceKm
      };
    });

    // 3. Public marketplace only shows approved technicians
    list = list.filter((tech) => (tech.verificationStatus ?? "APPROVED") === "APPROVED");

    // 4. Filter by Category
    if (categoryQuery && categoryQuery !== "all" && categoryQuery !== "professionals") {
      const normalizedCat = categoryQuery.replace(/-/g, " ");
      list = list.filter((tech) => {
        const matchesPrimary = tech.primaryCategory.toLowerCase().replace(/-/g, " ") === normalizedCat;
        const matchesAny = tech.categories.some((c) =>
          c.toLowerCase().replace(/-/g, " ").includes(normalizedCat)
        );
        return matchesPrimary || matchesAny;
      });
    }

    // 5. Filter by Search text
    if (searchQuery) {
      list = list.filter((tech) => {
        const text = `${tech.name} ${tech.businessName} ${tech.tagline} ${tech.city} ${tech.categories.join(" ")}`.toLowerCase();
        return text.includes(searchQuery);
      });
    }

    // 6. Filter by max distance (e.g. 25km, 40km)
    if (maxDistQuery && !isNaN(maxDistQuery) && maxDistQuery > 0) {
      list = list.filter((tech) => (tech.distanceKm ?? 0) <= maxDistQuery);
    }

    // 7. Filter by max charge
    if (maxChargeQuery && !isNaN(maxChargeQuery) && maxChargeQuery > 0) {
      list = list.filter((tech) => tech.chargePerHour <= maxChargeQuery);
    }

    // 8. Sorting: Nearest first by default so nearest customers get the nearest technicians
    if (sort === "nearest" || !sort) {
      list.sort((a, b) => {
        const distA = typeof a.distanceKm === "number" && !isNaN(a.distanceKm) ? a.distanceKm : 999999;
        const distB = typeof b.distanceKm === "number" && !isNaN(b.distanceKm) ? b.distanceKm : 999999;
        return distA - distB;
      });
    } else if (sort === "price_asc") {
      list.sort((a, b) => a.chargePerHour - b.chargePerHour);
    } else if (sort === "price_desc") {
      list.sort((a, b) => b.chargePerHour - a.chargePerHour);
    } else if (sort === "rating") {
      list.sort((a, b) => b.rating - a.rating);
    } else if (sort === "newest") {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    const safeList = list.map(sanitizeTechnician);
    return sendOk(res, safeList, 200, {
      total: safeList.length,
      userLocation: { latitude: userLat, longitude: userLng }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/technicians/:id
 */
techniciansRouter.get("/:id", async (req, res, next) => {
  try {
    const list = loadTechnicians();
    let tech = list.find((t) => t.id === req.params.id || t.partnerId === req.params.id);

    if (!tech) {
      try {
        const profile = await prisma.sellerProfile.findFirst({
          where: {
            OR: [
              { id: req.params.id },
              { sellerId: req.params.id }
            ]
          },
          include: { user: true, stores: true }
        });
        if (profile) {
          const store = profile.stores[0];
          tech = {
            id: profile.id,
            partnerId: profile.sellerId || req.params.id,
            name: profile.contactPerson || profile.user?.name || "Technician Partner",
            mobile: profile.user?.mobile || store?.phone || "",
            email: profile.user?.email || "",
            businessName: profile.businessName || store?.name || "Technical Services",
            categories: ["Technician"],
            primaryCategory: "others",
            tagline: `${profile.businessName || "Professional"} Services`,
            addressLine1: store?.addressLine1 || "",
            city: store?.city || "Kakinada",
            state: store?.state || "Andhra Pradesh",
            postalCode: store?.postalCode || "533001",
            latitude: Number(store?.latitude) || 16.9891,
            longitude: Number(store?.longitude) || 82.2475,
            serviceRadiusKm: store?.serviceRadiusKm || 25,
            availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
            workingHours: "8:00 AM - 7:00 PM",
            isAvailableToday: true,
            chargePerHour: 350,
            chargePerDay: 1800,
            originalPerHour: 450,
            discountPercent: 22,
            avatar: "/images/technicians/plumber.webp",
            experienceYears: 5,
            bio: "Verified technician partner.",
            rating: 5.0,
            reviewCount: 1,
            isAssured: true,
            isAd: false,
            badge: "Verified Partner",
            verificationStatus: profile.verificationStatus as any,
            createdAt: profile.createdAt.toISOString()
          };
        }
      } catch {
        // DB offline fallback
      }
    }

    if (!tech) {
      throw new HttpError(404, "NOT_FOUND", "Technician not found");
    }

    const userLat = typeof req.query.lat === "string" ? Number(req.query.lat) : 16.9891;
    const userLng = typeof req.query.lng === "string" ? Number(req.query.lng) : 82.2475;
    const techLat = typeof tech.latitude === "number" && !isNaN(tech.latitude) ? tech.latitude : 16.9891;
    const techLng = typeof tech.longitude === "number" && !isNaN(tech.longitude) ? tech.longitude : 82.2475;
    const distanceKm = calculateDistanceKm(userLat, userLng, techLat, techLng);

    return sendOk(res, sanitizeTechnician({ ...tech, distanceKm }));
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/technicians/register
 * Registers a new Technician & Professional Partner
 */
techniciansRouter.post("/register", optionalAuth, async (req, res, next) => {
  try {
    const input: TechnicianRegistrationInput = technicianRegistrationSchema.parse(req.body);
    const normalizedEmail = input.email.trim().toLowerCase();
    const normalizedMobile = cleanPhone(input.mobile);

    // Resolve verified user identity only from signed onboarding token or authenticated session (never req.body.userId)
    const verifiedUserId =
      typeof input.registrationToken === "string" && input.registrationToken.trim()
        ? verifyOnboardingToken(input.registrationToken.trim())
        : req.user?.id;

    // 1. Reject duplicate email or mobile in technician store
    const currentList = loadTechnicians();
    const duplicateTech = currentList.find(
      (t) =>
        t.email.trim().toLowerCase() === normalizedEmail ||
        (normalizedMobile.length >= 10 && cleanPhone(t.mobile) === normalizedMobile)
    );
    if (duplicateTech) {
      throw new HttpError(
        409,
        "TECHNICIAN_ALREADY_EXISTS",
        "A technician with this email or mobile number is already registered."
      );
    }

    // 2. Reject duplicate email or mobile against database users (including admins) unless owned by verifiedUserId
    try {
      const existingUsers = await prisma.user.findMany({
        where: {
          OR: [
            { email: { equals: normalizedEmail, mode: "insensitive" } },
            { mobile: input.mobile.trim() }
          ]
        },
        select: { id: true, roles: true }
      });

      for (const existing of existingUsers) {
        if (existing.roles.includes("ADMIN") || existing.id !== verifiedUserId) {
          throw new HttpError(
            409,
            "ACCOUNT_ALREADY_EXISTS",
            "An account with this email or mobile number already exists. Please sign in first."
          );
        }
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      // Continue when DB is offline in local/test environments
    }

    const partnerId = generatePartnerId();
    const techId = `tech-${crypto.randomUUID()}`;

    // Normalize category slug
    const firstCat = input.categories[0] || "others";
    const primaryCategory = firstCat.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const originalPerHour = Math.round(input.chargePerHour * 1.25);
    const discountPercent = Math.round(((originalPerHour - input.chargePerHour) / originalPerHour) * 100);

    let passwordHash: string | undefined;
    if (input.tempPassword) {
      passwordHash = await bcrypt.hash(input.tempPassword, 12);
    }

    const newTechnician: Technician = {
      id: techId,
      partnerId,
      name: input.contactPerson,
      mobile: input.mobile,
      email: normalizedEmail,
      businessName: input.businessName,
      categories: input.categories,
      primaryCategory,
      tagline: `${input.categories.join(", ")} Professional`,
      addressLine1: input.addressLine1,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      latitude: input.latitude ?? 16.9891,
      longitude: input.longitude ?? 82.2475,
      serviceRadiusKm: input.serviceRadiusKm ?? 25,
      availableDays: input.availableDays && input.availableDays.length > 0 ? input.availableDays : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      workingHours: input.workingHours || "8:00 AM - 6:00 PM",
      isAvailableToday: true,
      chargePerHour: input.chargePerHour,
      chargePerDay: input.chargePerDay,
      originalPerHour,
      discountPercent: discountPercent > 0 ? discountPercent : 20,
      avatar: input.avatar || "/images/technicians/plumber.webp",
      experienceYears: input.experienceYears || 3,
      bio: input.bio || `Experienced professional providing quality ${input.categories.join(", ")} services in ${input.city} and nearby areas.`,
      rating: 5.0,
      reviewCount: 1,
      isAssured: true,
      isAd: false,
      badge: "New Partner",
      verificationStatus: "PENDING",
      createdAt: new Date().toISOString(),
      passwordHash
    };

    // Add new technician at beginning of list (without plain-text password)
    currentList.unshift(newTechnician);
    saveTechnicians(currentList);

    // Sync with database only for verified onboarding/authenticated user (never arbitrary userId)
    try {
      if (verifiedUserId) {
        const profile = await prisma.sellerProfile.findFirst({
          where: { userId: verifiedUserId }
        });
        if (profile && profile.verificationStatus !== "APPROVED" && profile.registrationStep < 2) {
          await prisma.sellerProfile.update({
            where: { id: profile.id },
            data: {
              sellerId: partnerId,
              businessName: input.businessName,
              registrationStep: 2,
              verificationStatus: "PENDING"
            }
          });

          const slug = `tech-${partnerId.toLowerCase()}`;
          const existingStore = await prisma.store.findUnique({ where: { slug } });
          if (!existingStore) {
            await prisma.store.create({
              data: {
                sellerProfileId: profile.id,
                name: input.businessName,
                slug,
                phone: input.mobile,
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
        }
      } else if (passwordHash) {
        // Persist standalone technician registration into PostgreSQL so it survives serverless restarts
        await prisma.$transaction(async (tx) => {
          const createdUser = await tx.user.create({
            data: {
              name: input.contactPerson,
              email: normalizedEmail,
              mobile: input.mobile.trim(),
              passwordHash,
              roles: ["SELLER"]
            }
          });
          const createdProfile = await tx.sellerProfile.create({
            data: {
              sellerId: partnerId,
              userId: createdUser.id,
              contactPerson: input.contactPerson,
              businessName: input.businessName,
              registrationStep: 2,
              verificationStatus: "PENDING"
            }
          });
          await tx.store.create({
            data: {
              sellerProfileId: createdProfile.id,
              name: input.businessName,
              slug: `tech-${partnerId.toLowerCase()}`,
              phone: input.mobile,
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
        });
      }
    } catch (dbSyncErr) {
      console.warn("Prisma DB sync skipped for technician:", dbSyncErr);
    }

    // Also notify admin
    try {
      await prisma.adminNotification.create({
        data: {
          type: AdminNotificationType.NEW_PARTNER,
          title: "New Technician Registered",
          body: `${newTechnician.name} (${newTechnician.categories.join(", ")}) registered from ${newTechnician.city}`,
          metadata: { partnerId: newTechnician.partnerId, technicianId: newTechnician.id, categories: newTechnician.categories }
        }
      });
    } catch {
      // Non-blocking notification if database offline
    }

    let welcomeEmailSent = false;
    if (newTechnician.email && newTechnician.partnerId) {
      try {
        await emailService.sendPartnerWelcomeEmail({
          to: newTechnician.email,
          partnerName: newTechnician.name || "Partner",
          partnerId: newTechnician.partnerId,
          businessName: newTechnician.businessName,
          storeName: newTechnician.businessName,
          city: newTechnician.city,
          partnerType: "technician"
        });
        welcomeEmailSent = true;
      } catch (mailErr) {
        console.warn("[PartnerWelcomeEmail] Failed to send technician welcome email:", mailErr);
      }
    }

    return sendCreated(res, {
      technician: sanitizeTechnician(newTechnician),
      partnerId: newTechnician.partnerId,
      sellerId: newTechnician.partnerId,
      businessName: newTechnician.businessName,
      registrationStep: 2,
      welcomeEmailSent,
      message: "Congratulations! You are now registered as an Etukas Technician Partner."
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/technicians/:id/book
 * Book service or submit enquiry for technician
 */

techniciansRouter.get("/me/bookings", requireAuth, async (req, res, next) => {
  try {
    const tech = await findTechnicianForUser(req.user!);
    const identifiers = [
      tech?.id,
      tech?.partnerId,
      tech?.mobile,
      tech?.email,
      tech?.name,
      req.user!.id,
      req.user!.email
    ].filter(Boolean) as string[];

    const bookings = await loadBookings(identifiers.length > 0 ? identifiers : undefined);
    return sendOk(res, bookings);
  } catch (error) {
    next(error);
  }
});

techniciansRouter.get("/customer/bookings", requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;
    let mobile = "";
    try {
      const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
      if (dbUser?.mobile) mobile = dbUser.mobile;
    } catch {}

    const identifiers = [user.id, user.email, mobile].filter(Boolean) as string[];
    const bookings = await loadCustomerBookings(identifiers);
    return sendOk(res, bookings);
  } catch (error) {
    next(error);
  }
});

techniciansRouter.get("/:id/bookings", requireAuth, async (req, res, next) => {
  try {
    const list = loadTechnicians();
    const searchId = req.params.id.toLowerCase().trim();
    const tech = list.find((t) => t.id.toLowerCase().trim() === searchId || t.partnerId.toLowerCase().trim() === searchId);
    const userTech = await findTechnicianForUser(req.user!);
    const isAdmin = req.user?.roles.includes("ADMIN");
    const isOwner =
      req.user?.id.toLowerCase() === searchId ||
      (tech && (
        req.user?.id === tech.id ||
        req.user?.id === tech.partnerId ||
        req.user?.email.toLowerCase() === tech.email.toLowerCase() ||
        (userTech && (userTech.id === tech.id || userTech.partnerId === tech.partnerId))
      )) ||
      (userTech && (userTech.id.toLowerCase() === searchId || userTech.partnerId.toLowerCase() === searchId));

    if (!isAdmin && !isOwner) {
      throw new HttpError(403, "FORBIDDEN", "Not authorized to view these bookings");
    }

    const targetTech = tech || userTech;
    const identifiers = [
      targetTech?.id,
      targetTech?.partnerId,
      targetTech?.mobile,
      targetTech?.email,
      targetTech?.name,
      req.params.id
    ].filter(Boolean) as string[];

    const bookings = await loadBookings(identifiers);
    return sendOk(res, bookings);
  } catch (error) {
    next(error);
  }
});

techniciansRouter.post("/:id/book", optionalAuth, async (req, res, next) => {
  try {
    const input: TechnicianBookingInput = technicianBookingSchema.parse(req.body);
    const list = loadTechnicians();
    const searchId = req.params.id.toLowerCase().trim();
    let tech = list.find((t) => t.id.toLowerCase().trim() === searchId || t.partnerId.toLowerCase().trim() === searchId);

    if (!tech) {
      try {
        const profile = await prisma.sellerProfile.findFirst({
          where: {
            OR: [
              { id: req.params.id },
              { sellerId: req.params.id },
              { userId: req.params.id }
            ]
          },
          include: { user: true, stores: true }
        });
        if (profile) {
          const store = profile.stores?.[0];
          const catInfo = deduceCategoriesAndAvatar(profile.businessName, profile.contactPerson || profile.user?.name, store?.name);
          tech = {
            id: profile.id,
            partnerId: profile.sellerId || req.params.id,
            name: profile.contactPerson || profile.user?.name || "Technician Partner",
            mobile: profile.user?.mobile || store?.phone || "",
            email: profile.user?.email || "",
            businessName: profile.businessName || store?.name || "Technical Services",
            categories: catInfo.categories,
            primaryCategory: catInfo.primaryCategory,
            tagline: `${profile.businessName || catInfo.categories[0]} Services`,
            addressLine1: store?.addressLine1 || "",
            city: store?.city || "Kakinada",
            state: store?.state || "Andhra Pradesh",
            postalCode: store?.postalCode || "533001",
            latitude: Number(store?.latitude) || 16.9891,
            longitude: Number(store?.longitude) || 82.2475,
            serviceRadiusKm: store?.serviceRadiusKm || 25,
            availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
            workingHours: "8:00 AM - 7:00 PM",
            isAvailableToday: true,
            chargePerHour: 350,
            chargePerDay: 1800,
            originalPerHour: 450,
            discountPercent: 22,
            avatar: catInfo.avatar,
            experienceYears: 5,
            bio: "Verified technician partner.",
            rating: 5.0,
            reviewCount: 1,
            isAssured: true,
            isAd: false,
            badge: "Verified Partner",
            verificationStatus: profile.verificationStatus as any,
            createdAt: profile.createdAt.toISOString()
          };
        }
      } catch {
        // DB fallback
      }
    }

    if (!tech) {
      throw new HttpError(404, "NOT_FOUND", "Technician not found");
    }

    if ((tech.verificationStatus ?? "APPROVED") !== "APPROVED") {
      throw new HttpError(
        400,
        "TECHNICIAN_NOT_AVAILABLE",
        "This technician is pending verification and cannot accept bookings yet."
      );
    }

    const serviceRequestId = generateServiceRequestId(
      input.serviceCategory || tech.categories[0] || tech.primaryCategory || "",
      tech.name
    );
    const bookingId = serviceRequestId;
    const bookingRecord = {
      bookingId,
      id: bookingId,
      serviceRequestId,
      orderId: serviceRequestId,
      technicianId: tech.id,
      partnerId: tech.partnerId,
      technicianName: tech.name,
      technicianPhone: tech.mobile,
      technicianEmail: tech.email,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: req.user?.email || undefined,
      serviceCategory: input.serviceCategory,
      bookingDate: input.bookingDate,
      timeSlot: input.timeSlot,
      bookingType: input.bookingType,
      estimatedHours: input.estimatedHours,
      estimatedTotal:
        input.bookingType === "DAILY"
          ? tech.chargePerDay
          : tech.chargePerHour * (input.estimatedHours || 1),
      address: input.address,
      customerAddress: input.address,
      customerId: req.user?.id || undefined,
      notes: input.notes || "",
      status: "CONFIRMED",
      createdAt: new Date().toISOString()
    };

    await saveBooking(bookingRecord);

    return sendCreated(res, {
      booking: bookingRecord,
      message: `Your service booking with ${tech.name} has been confirmed for ${input.bookingDate} (${input.timeSlot})!`
    });
  } catch (error) {
    next(error);
  }
});

techniciansRouter.patch("/bookings/:id/status", requireAuth, async (req, res, next) => {
  try {
    const statusSchema = z.object({
      status: z.enum(["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"])
    });
    const { status } = statusSchema.parse(req.body);
    const bookingId = req.params.id.trim();

    const allBookings = await loadBookings();
    const existing = allBookings.find(
      (b) => String(b.bookingId || b.id || "").trim() === bookingId
    );

    if (!existing) {
      throw new HttpError(404, "BOOKING_NOT_FOUND", "Booking not found");
    }

    const user = req.user!;
    const isAdmin = user.roles.includes("ADMIN");
    const userTech = await findTechnicianForUser(user);

    const bTechId = String(existing.technicianId || "").toLowerCase().trim();
    const bPartnerId = String(existing.partnerId || "").toLowerCase().trim();
    const bTechEmail = String(existing.technicianEmail || "").toLowerCase().trim();
    const userEmailLower = (user.email || "").toLowerCase().trim();

    const isAssignedTechnician = Boolean(
      bTechId === user.id.toLowerCase() ||
        (userEmailLower && bTechEmail === userEmailLower) ||
        (userTech &&
          (bTechId === userTech.id.toLowerCase().trim() ||
            bPartnerId === userTech.partnerId.toLowerCase().trim() ||
            (userTech.email && bTechEmail === userTech.email.toLowerCase().trim())))
    );

    const isBookingCustomer = Boolean(
      existing.customerId && String(existing.customerId) === user.id
    );

    if (!isAdmin && !isAssignedTechnician) {
      if (!(isBookingCustomer && status === "CANCELLED")) {
        throw new HttpError(
          403,
          "FORBIDDEN",
          "You do not have permission to update this booking's status"
        );
      }
    }

    const updatedBooking: Record<string, unknown> = {
      ...existing,
      status,
      updatedAt: new Date().toISOString()
    };

    initBookingsStore();
    bookingsMemoryStore.set(String(updatedBooking.bookingId || updatedBooking.id || bookingId), updatedBooking);
    persistBookingsToDisk();

    // Sync booking status update to PostgreSQL AdminNotification metadata when DB is available
    try {
      const dbNotifs = await prisma.adminNotification.findMany({
        where: { type: AdminNotificationType.PARTNER_ENQUIRY },
        orderBy: { createdAt: "desc" },
        take: 200
      });
      for (const n of dbNotifs) {
        if (n.metadata && typeof n.metadata === "object") {
          const meta = n.metadata as Record<string, unknown>;
          if (String(meta.bookingId || meta.id || "") === bookingId) {
            await prisma.adminNotification.update({
              where: { id: n.id },
              data: { metadata: { ...meta, status, updatedAt: updatedBooking.updatedAt } as any }
            });
            break;
          }
        }
      }
    } catch {
      // Non-blocking DB sync
    }

    return sendOk(res, updatedBooking);
  } catch (error) {
    next(error);
  }
});

