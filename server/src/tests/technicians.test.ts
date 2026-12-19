import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role, SubscriptionStatus, SubscriptionTier, VerificationStatus } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../config/prisma.js";
import { createApp } from "../express-app.js";
import { signAccessToken } from "../middleware/auth.js";
import { generateServiceRequestId } from "../modules/technicians/technicians.routes.js";

async function invokeApp(
  app: ReturnType<typeof createApp>,
  options: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const req = new IncomingMessage(socket);
    req.method = options.method.toUpperCase();
    req.url = options.url;
    const rawBody = options.body !== undefined ? JSON.stringify(options.body) : "";
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers ?? {})) headers[k.toLowerCase()] = v;
    if (rawBody) {
      headers["content-type"] = "application/json";
      headers["content-length"] = String(Buffer.byteLength(rawBody));
    }
    req.headers = headers;
    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    res.write = ((chunk: any, enc?: any, cb?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
      return origWrite(chunk, enc, cb);
    }) as typeof res.write;
    res.end = ((chunk?: any, enc?: any, cb?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
      origEnd(cb);
      const text = Buffer.concat(chunks).toString("utf8");
      resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null });
      return res;
    }) as typeof res.end;
    res.on("error", reject);
    app(req, res);
    if (rawBody) req.push(Buffer.from(rawBody));
    req.push(null);
  });
}

function makeTechProfileRow(overrides?: Partial<any>) {
  return {
    id: "tech-prof-1",
    sellerProfileId: "seller-prof-1",
    categories: ["Plumber"],
    primaryCategory: "plumber",
    tagline: "Pipes & Fixtures",
    pricingMode: "VISIT_INSPECTION",
    visitCharge: 199,
    chargePerHour: 350,
    chargePerDay: 1800,
    crewSize: 1,
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    workingHours: "8:00 AM - 6:00 PM",
    isAvailableToday: true,
    serviceRadiusKm: 25,
    experienceYears: 6,
    bio: "Licensed plumber",
    avatarUrl: "/images/technicians/plumber.webp",
    portfolioImages: [],
    kycBadges: ["ID Verified"],
    avgRating: 4.8 as any,
    reviewCount: 12,
    completedJobs: 15,
    cancelledJobs: 0,
    acceptedJobs: 15,
    totalRequests: 15,
    createdAt: new Date("2026-10-01T00:00:00.000Z"),
    updatedAt: new Date("2026-10-01T00:00:00.000Z"),
    sellerProfile: {
      id: "seller-prof-1",
      sellerId: "TECH12345",
      userId: "tech-user-1",
      contactPerson: "Sanjay V",
      businessName: "Sanjay Plumbing",
      verificationStatus: VerificationStatus.APPROVED,
      verifiedAt: new Date("2026-10-02T00:00:00.000Z"),
      isSuspended: false,
      fraudFlagged: false,
      rejectionReason: null,
      user: {
        id: "tech-user-1",
        name: "Sanjay V",
        email: "sanjay@test.local",
        mobile: "9848012345",
        isActive: true
      },
      stores: [
        {
          id: "store-tech-1",
          name: "Sanjay Plumbing",
          phone: "9848012345",
          addressLine1: "Main Road",
          city: "Vijayawada",
          state: "Andhra Pradesh",
          postalCode: "520001",
          latitude: 16.5062 as any,
          longitude: 80.648 as any,
          serviceRadiusKm: 25
        }
      ],
      subscriptions: []
    },
    ...overrides
  };
}

describe("Technicians & Professionals PostgreSQL-First API", () => {
  const app = createApp();
  const buyerToken = signAccessToken({ id: "cust-1", email: "cust@test.local", roles: [Role.CUSTOMER] });
  const sellerToken = signAccessToken({ id: "tech-user-1", email: "sanjay@test.local", roles: [Role.SELLER] });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("generates distinct trade codes in service request IDs (Plumber P vs Painter N)", () => {
    expect(generateServiceRequestId("Plumber", "Sanjay V")).toMatch(/^ETPS\d{6}$/);
    expect(generateServiceRequestId("Painter", "Srinivas")).toMatch(/^ETNS\d{6}$/);
    expect(generateServiceRequestId("Electrician", "Ramesh")).toMatch(/^ETER\d{6}$/);
    expect(generateServiceRequestId("Mason Worker", "Appa Rao")).toMatch(/^ETMA\d{6}$/);
  });

  it("registers a PENDING technician in PostgreSQL with zero fake rating/markup and rejects oversized avatars", async () => {
    const oversized = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Big Photo",
        mobile: "9876500001",
        email: "bigphoto@test.local",
        tempPassword: "Password@123",
        businessName: "Big Photo Plumbing",
        categories: ["Plumber"],
        addressLine1: "12 Main St",
        city: "Guntur",
        state: "Andhra Pradesh",
        postalCode: "522001",
        avatar: `data:image/jpeg;base64,${"A".repeat(800_000)}`
      }
    });
    expect(oversized.status).toBe(400);

    vi.spyOn(prisma.user, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-1" } as any);
    const createdRow = makeTechProfileRow({
      avgRating: 0 as any,
      reviewCount: 0,
      completedJobs: 0,
      acceptedJobs: 0,
      totalRequests: 0,
      sellerProfile: {
        ...makeTechProfileRow().sellerProfile,
        verificationStatus: VerificationStatus.PENDING,
        verifiedAt: null
      }
    });
    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      const fakeTx = {
        user: { create: vi.fn().mockResolvedValue({ id: "tech-user-1" }) },
        sellerProfile: { create: vi.fn().mockResolvedValue({ id: "seller-prof-1" }) },
        store: { create: vi.fn().mockResolvedValue({ id: "store-tech-1" }) },
        technicianProfile: { create: vi.fn().mockResolvedValue(createdRow) }
      };
      return fn(fakeTx);
    }) as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Sanjay V",
        mobile: "9848012345",
        email: "sanjay@test.local",
        tempPassword: "Password@123",
        businessName: "Sanjay Plumbing",
        categories: ["Plumber"],
        pricingMode: "VISIT_INSPECTION",
        visitCharge: 199,
        chargePerHour: 350,
        chargePerDay: 1800,
        crewSize: 2,
        addressLine1: "Main Road",
        city: "Vijayawada",
        state: "Andhra Pradesh",
        postalCode: "520001"
      }
    });
    expect(res.status).toBe(201);
    expect(res.body.data.technician.verificationStatus).toBe("PENDING");
    expect(res.body.data.technician.rating).toBe(0);
    expect(res.body.data.technician.reviewCount).toBe(0);
    expect(res.body.data.technician.originalPerHour).toBeUndefined();
    expect(res.body.data.technician.badge).toBe("New Verified Pro");
  });

  it("ranks technicians organically, quality-gates Featured pros, masks phones for guests, and omits fake Kakinada fallback", async () => {
    const organicTop = makeTechProfileRow({
      id: "tech-near",
      sellerProfile: {
        ...makeTechProfileRow().sellerProfile,
        id: "sp-near",
        stores: [{ ...makeTechProfileRow().sellerProfile.stores[0], latitude: null, longitude: null }]
      }
    });
    const featuredPro = makeTechProfileRow({
      id: "tech-feat",
      sellerProfile: {
        ...makeTechProfileRow().sellerProfile,
        id: "sp-feat",
        sellerId: "TECH99999",
        subscriptions: [
          {
            status: SubscriptionStatus.ACTIVE,
            tier: SubscriptionTier.PRO,
            startsAt: new Date(Date.now() - 86_400_000),
            endsAt: new Date(Date.now() + 86_400_000)
          }
        ]
      }
    });

    vi.spyOn(prisma.technicianProfile, "findMany").mockResolvedValue([organicTop, featuredPro] as any);

    const guestRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/technicians?category=plumber&lat=16.51&lng=80.65&sort=recommended"
    });
    expect(guestRes.status).toBe(200);
    expect(guestRes.body.data[0].id).toBe("tech-feat");
    expect(guestRes.body.data[0].isFeatured).toBe(true);
    expect(guestRes.body.data[0].isPhoneMasked).toBe(true);
    expect(guestRes.body.data[0].mobile).toContain("•");
    const noCoords = guestRes.body.data.find((t: any) => t.id === "tech-near");
    expect(noCoords.distanceKm).toBeNull();
  });

  it("updates technician profile & synced store atomically on PATCH /api/v1/technicians/me", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "tech-user-1",
      email: "sanjay@test.local",
      roles: [Role.SELLER],
      isActive: true
    } as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "seller-prof-1",
      stores: [{ id: "store-tech-1" }],
      technicianProfile: { id: "tech-prof-1", primaryCategory: "plumber" }
    } as any);

    const storeUpdateSpy = vi.fn().mockResolvedValue({});
    const techUpdateSpy = vi.fn().mockResolvedValue(
      makeTechProfileRow({ serviceRadiusKm: 40, crewSize: 3, visitCharge: 249 })
    );

    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      return fn({
        sellerProfile: { update: vi.fn().mockResolvedValue({}) },
        store: { update: storeUpdateSpy },
        technicianProfile: { update: techUpdateSpy }
      });
    }) as any);

    const res = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/technicians/me",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        serviceRadiusKm: 40,
        crewSize: 3,
        visitCharge: 249,
        city: "Guntur"
      }
    });
    expect(res.status).toBe(200);
    expect(storeUpdateSpy).toHaveBeenCalledTimes(1);
    expect(techUpdateSpy).toHaveBeenCalledTimes(1);
    expect(res.body.data.serviceRadiusKm).toBe(40);
    expect(res.body.data.crewSize).toBe(3);
  });

  it("enforces full booking lifecycle, past-date rejection, PIN verification, cancellation rules & verified reviews", async () => {
    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === "tech-user-1") {
        return { id: "tech-user-1", email: "sanjay@test.local", roles: [Role.SELLER], isActive: true };
      }
      return { id: "cust-1", email: "cust@test.local", roles: [Role.CUSTOMER], isActive: true };
    }) as any);
    vi.spyOn(prisma.notification, "create").mockResolvedValue({ id: "n1" } as any);
    vi.spyOn(prisma.technicianReview, "aggregate").mockResolvedValue({ _avg: { rating: 5 }, _count: { rating: 1 } } as any);
    vi.spyOn(prisma.technicianBooking, "groupBy").mockResolvedValue([] as any);
    vi.spyOn(prisma.technicianProfile, "update").mockResolvedValue({} as any);

    // 1. Reject past date
    const pastRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/tech-prof-1/book",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        customerName: "Ravi",
        customerPhone: "9876543210",
        serviceCategory: "Plumber",
        bookingDate: "2020-01-01",
        timeSlot: "Morning (8:30 AM - 12:00 PM)",
        bookingType: "HOURLY",
        estimatedHours: 2,
        address: "Plot 12, Vijayawada"
      }
    });
    expect(pastRes.status).toBe(400);
    expect(pastRes.body.error.code).toBe("INVALID_BOOKING_DATE");

    // 2. Valid booking -> REQUESTED + 4-digit PIN
    const futureDate = "2027-02-15";
    vi.spyOn(prisma.technicianProfile, "findFirst").mockResolvedValue(makeTechProfileRow() as any);
    const createdBooking = {
      id: "bk-1",
      serviceRequestId: "ETPS123456",
      technicianProfileId: "tech-prof-1",
      customerId: "cust-1",
      customerName: "Ravi",
      customerPhone: "9876543210",
      customerEmail: "cust@test.local",
      serviceCategory: "Plumber",
      bookingDate: futureDate,
      timeSlot: "Morning (8:30 AM - 12:00 PM)",
      bookingType: "HOURLY",
      estimatedHours: 2,
      estimatedTotalInr: 700,
      siteAddress: "Plot 12, Vijayawada",
      siteLat: null,
      siteLng: null,
      issuePhotoUrl: null,
      notes: "Fix leak",
      status: "REQUESTED",
      completionPin: "4829",
      arrivalEta: null,
      cancellationReason: null,
      acceptedAt: null,
      completedAt: null,
      cancelledAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      review: null,
      technicianProfile: makeTechProfileRow()
    };
    vi.spyOn(prisma.technicianBooking, "create").mockResolvedValue(createdBooking as any);

    const bookRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/tech-prof-1/book",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        customerName: "Ravi",
        customerPhone: "9876543210",
        serviceCategory: "Plumber",
        bookingDate: futureDate,
        timeSlot: "Morning (8:30 AM - 12:00 PM)",
        bookingType: "HOURLY",
        estimatedHours: 2,
        address: "Plot 12, Vijayawada",
        notes: "Fix leak"
      }
    });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.booking.status).toBe("REQUESTED");
    expect(bookRes.body.data.booking.estimatedTotalInr).toBe(700);
    expect(bookRes.body.data.booking.completionPin).toBe("4829");

    // 3. Reject wrong completion PIN on COMPLETED transition
    vi.spyOn(prisma.technicianBooking, "findFirst").mockResolvedValueOnce({
      ...createdBooking,
      status: "IN_PROGRESS",
      technicianProfile: { sellerProfile: { userId: "tech-user-1", contactPerson: "Sanjay V" } }
    } as any);
    const badPin = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/technicians/bookings/bk-1/status",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: { status: "COMPLETED", completionPin: "0000" }
    });
    expect(badPin.status).toBe(400);
    expect(badPin.body.error.code).toBe("INVALID_COMPLETION_PIN");

    // 4. Customer cannot cancel IN_PROGRESS booking
    vi.spyOn(prisma.technicianBooking, "findFirst").mockResolvedValueOnce({
      ...createdBooking,
      status: "IN_PROGRESS",
      technicianProfile: { sellerProfile: { userId: "tech-user-1", contactPerson: "Sanjay V" } }
    } as any);
    const badCancel = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/technicians/bookings/bk-1/status",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { status: "CANCELLED" }
    });
    expect(badCancel.status).toBe(400);

    // 5. Reject review on non-completed booking, accept on COMPLETED
    vi.spyOn(prisma.technicianBooking, "findFirst").mockResolvedValueOnce({
      ...createdBooking,
      status: "ACCEPTED",
      review: null
    } as any);
    const earlyRev = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/bookings/bk-1/review",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { rating: 5, comment: "Great work" }
    });
    expect(earlyRev.status).toBe(400);

    vi.spyOn(prisma.technicianBooking, "findFirst").mockResolvedValueOnce({
      ...createdBooking,
      status: "COMPLETED",
      review: null
    } as any);
    vi.spyOn(prisma.technicianReview, "create").mockResolvedValue({
      id: "rev-1",
      bookingId: "bk-1",
      rating: 5,
      punctualityRating: 5,
      workQualityRating: 5,
      comment: "Great work",
      createdAt: new Date(),
      customer: { name: "Ravi" }
    } as any);

    const okRev = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/bookings/bk-1/review",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { rating: 5, punctualityRating: 5, workQualityRating: 5, comment: "Great work" }
    });
    expect(okRev.status).toBe(201);
    expect(okRev.body.data.rating).toBe(5);
  });

  it("isolates Site Job Quotes under domain = 'technicians'", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "cust-1",
      email: "cust@test.local",
      roles: [Role.CUSTOMER],
      isActive: true
    } as any);
    vi.spyOn(prisma.technicianProfile, "findMany").mockResolvedValue([]);
    const createSpy = vi.spyOn(prisma.plumbingQuoteRequest, "create").mockResolvedValue({
      id: "tqr-1",
      domain: "technicians",
      customerId: "cust-1",
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      notes: "2BHK full wiring",
      locationText: "Vijayawada",
      lat: null,
      lng: null,
      status: "open",
      createdAt: new Date(),
      responses: []
    } as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/quotes",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        imageUrl: "data:image/png;base64,iVBORw0KGgo=",
        notes: "2BHK full wiring",
        locationText: "Vijayawada"
      }
    });
    expect(res.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ domain: "technicians" })
      })
    );
  });
});
