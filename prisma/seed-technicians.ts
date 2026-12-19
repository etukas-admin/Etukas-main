import { PrismaClient, Role, TechnicianPricingMode, VerificationStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

/**
 * Explicit opt-in dev/staging seed for realistic AP/TS Technicians & Professionals.
 * NEVER auto-loaded in production API routes.
 * Run with: npm --workspace server run db:seed:technicians
 */
const DEV_TECHNICIANS = [
  {
    partnerId: "TECH10245",
    name: "Ramesh Kumar Varma",
    mobile: "9848022334",
    email: "ramesh.plumber@etukas.partner",
    businessName: "Sri Sai Plumbing & Sanitary Works",
    categories: ["Plumber", "Waterproofing Expert"],
    primaryCategory: "plumber",
    tagline: "CPVC/uPVC Pipe Fitting, Bathware & Leakage Repair",
    pricingMode: TechnicianPricingMode.VISIT_INSPECTION,
    visitCharge: 199,
    chargePerHour: 350,
    chargePerDay: 1800,
    crewSize: 1,
    addressLine1: "Main Road, Karapa",
    city: "Kakinada Rural",
    state: "Andhra Pradesh",
    postalCode: "533462",
    latitude: 16.9925,
    longitude: 82.2498,
    serviceRadiusKm: 25,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 7:00 PM",
    experienceYears: 9,
    avatarUrl: "/images/technicians/plumber.webp",
    kycBadges: ["ID Verified", "ITI Certified"],
    bio: "Certified plumber specializing in domestic and commercial CPVC/uPVC lines, sanitaryware installation, and leakage repairs."
  },
  {
    partnerId: "TECH10246",
    name: "M. Venkateswara Rao",
    mobile: "9848133445",
    email: "venkat.electric@etukas.partner",
    businessName: "Venkateswara Electrical Services",
    categories: ["Electrician"],
    primaryCategory: "electrician",
    tagline: "House Wiring, MCB/RCCB DB & Inverter Works",
    pricingMode: TechnicianPricingMode.VISIT_INSPECTION,
    visitCharge: 199,
    chargePerHour: 380,
    chargePerDay: 2000,
    crewSize: 2,
    addressLine1: "Cinema Road, Near RTC Complex",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533001",
    latitude: 16.9742,
    longitude: 82.2384,
    serviceRadiusKm: 30,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    workingHours: "7:30 AM - 8:30 PM",
    experienceYears: 11,
    avatarUrl: "/images/technicians/electrician.webp",
    kycBadges: ["ID Verified", "Wireman License"],
    bio: "3-phase house wiring, earthing pits, inverter/UPS setup, and modular switchboard installation."
  },
  {
    partnerId: "TECH10247",
    name: "K. Appa Rao & Team",
    mobile: "9848244556",
    email: "apparao.mason@etukas.partner",
    businessName: "Sri Lakshmi Civil & Mason Works",
    categories: ["Mason Worker", "Tile & Flooring Specialist"],
    primaryCategory: "mason-worker",
    tagline: "Brickwork, Plastering, RCC & Tile Laying Crew",
    pricingMode: TechnicianPricingMode.DAILY,
    visitCharge: 299,
    chargePerHour: 320,
    chargePerDay: 1600,
    crewSize: 4,
    addressLine1: "Bhanugudi Junction",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533003",
    latitude: 16.968,
    longitude: 82.235,
    serviceRadiusKm: 40,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 6:00 PM",
    experienceYears: 14,
    avatarUrl: "/images/technicians/mason-worker.webp",
    kycBadges: ["ID Verified", "Crew Lead"],
    bio: "Head mason with skilled helpers for brick laying, plastering, slab casting, and vitrified tile work."
  },
  {
    partnerId: "TECH10248",
    name: "Srinivas Royal Paints",
    mobile: "9848355667",
    email: "srinivas.paints@etukas.partner",
    businessName: "Royal Paint & Waterproofing Team",
    categories: ["Painter", "Waterproofing Expert"],
    primaryCategory: "painter",
    tagline: "Interior/Exterior Painting, Putty & Roof Waterproofing",
    pricingMode: TechnicianPricingMode.PROJECT_QUOTE,
    visitCharge: 199,
    chargePerHour: 300,
    chargePerDay: 1500,
    crewSize: 3,
    addressLine1: "Near Railway Station Road",
    city: "Samalkot",
    state: "Andhra Pradesh",
    postalCode: "533440",
    latitude: 17.0543,
    longitude: 82.1672,
    serviceRadiusKm: 35,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 6:30 PM",
    experienceYears: 8,
    avatarUrl: "/images/technicians/painter.webp",
    kycBadges: ["ID Verified"],
    bio: "Trained painting & damp-proofing crew for Asian Paints, Berger, Birla Opus emulsions, putty, and terrace coatings."
  },
  {
    partnerId: "TECH10251",
    name: "Er. P. Ramachandra Murthy",
    mobile: "9848688990",
    email: "murthy.civil@etukas.partner",
    businessName: "Murthy Civil & Structural Consultants",
    categories: ["Civil Engineer"],
    primaryCategory: "civil-engineer",
    tagline: "Municipal Plans, Structural Design & Site Audits",
    pricingMode: TechnicianPricingMode.VISIT_INSPECTION,
    visitCharge: 999,
    chargePerHour: 750,
    chargePerDay: 4500,
    crewSize: 1,
    addressLine1: "Suryaraopeta, Near Collector Office",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533001",
    latitude: 16.982,
    longitude: 82.242,
    serviceRadiusKm: 60,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "9:00 AM - 6:00 PM",
    experienceYears: 16,
    avatarUrl: "/images/technicians/civil-engineer.webp",
    kycBadges: ["ID Verified", "Licensed Engineer"],
    bio: "2D/3D building plans, municipal approvals, slab steel checks, and structural stability audits."
  }
];

export async function seedTechnicians(prisma: PrismaClient) {
  const defaultPasswordHash = await bcrypt.hash("EtukasDev@123", 10);

  for (const t of DEV_TECHNICIANS) {
    const user = await prisma.user.upsert({
      where: { email: t.email },
      update: { name: t.name, mobile: t.mobile },
      create: {
        name: t.name,
        email: t.email,
        mobile: t.mobile,
        passwordHash: defaultPasswordHash,
        roles: [Role.SELLER]
      }
    });

    const sellerProfile = await prisma.sellerProfile.upsert({
      where: { userId: user.id },
      update: {
        businessName: t.businessName,
        contactPerson: t.name,
        verificationStatus: VerificationStatus.APPROVED
      },
      create: {
        sellerId: t.partnerId,
        userId: user.id,
        contactPerson: t.name,
        businessName: t.businessName,
        registrationStep: 2,
        verificationStatus: VerificationStatus.APPROVED,
        verifiedAt: new Date()
      }
    });

    await prisma.store.upsert({
      where: { slug: `tech-${t.partnerId.toLowerCase()}` },
      update: {
        name: t.businessName,
        phone: t.mobile,
        addressLine1: t.addressLine1,
        city: t.city,
        state: t.state,
        postalCode: t.postalCode,
        latitude: t.latitude,
        longitude: t.longitude,
        serviceRadiusKm: t.serviceRadiusKm,
        isActive: true
      },
      create: {
        sellerProfileId: sellerProfile.id,
        name: t.businessName,
        slug: `tech-${t.partnerId.toLowerCase()}`,
        phone: t.mobile,
        addressLine1: t.addressLine1,
        city: t.city,
        state: t.state,
        postalCode: t.postalCode,
        latitude: t.latitude,
        longitude: t.longitude,
        serviceRadiusKm: t.serviceRadiusKm,
        isActive: true
      }
    });

    await prisma.technicianProfile.upsert({
      where: { sellerProfileId: sellerProfile.id },
      update: {
        categories: t.categories,
        primaryCategory: t.primaryCategory,
        tagline: t.tagline,
        pricingMode: t.pricingMode,
        visitCharge: t.visitCharge,
        chargePerHour: t.chargePerHour,
        chargePerDay: t.chargePerDay,
        crewSize: t.crewSize,
        availableDays: t.availableDays,
        workingHours: t.workingHours,
        serviceRadiusKm: t.serviceRadiusKm,
        experienceYears: t.experienceYears,
        bio: t.bio,
        avatarUrl: t.avatarUrl,
        kycBadges: t.kycBadges
      },
      create: {
        sellerProfileId: sellerProfile.id,
        categories: t.categories,
        primaryCategory: t.primaryCategory,
        tagline: t.tagline,
        pricingMode: t.pricingMode,
        visitCharge: t.visitCharge,
        chargePerHour: t.chargePerHour,
        chargePerDay: t.chargePerDay,
        crewSize: t.crewSize,
        availableDays: t.availableDays,
        workingHours: t.workingHours,
        isAvailableToday: true,
        serviceRadiusKm: t.serviceRadiusKm,
        experienceYears: t.experienceYears,
        bio: t.bio,
        avatarUrl: t.avatarUrl,
        kycBadges: t.kycBadges
      }
    });
  }
}

const isMain = process.argv[1]?.includes("seed-technicians");
if (isMain) {
  const prisma = new PrismaClient();
  seedTechnicians(prisma)
    .then(() => {
      console.log(`Seeded ${DEV_TECHNICIANS.length} dev technicians.`);
    })
    .catch((err) => {
      console.error("Failed to seed technicians:", err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
