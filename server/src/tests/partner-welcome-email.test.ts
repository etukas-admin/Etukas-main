import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signOnboardingToken } from "../middleware/auth.js";
import { buildPartnerWelcomeEmailContent, emailService } from "../services/email.service.js";

async function invokeApp(
  app: ReturnType<typeof createApp>,
  options: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<{
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  body: any;
}> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const req = new IncomingMessage(socket);
    req.method = options.method.toUpperCase();
    req.url = options.url;

    const rawBody =
      options.body !== undefined
        ? typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body)
        : "";

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers ?? {})) {
      headers[k.toLowerCase()] = v;
    }
    if (rawBody && !headers["content-type"]) {
      headers["content-type"] = "application/json";
    }
    if (rawBody) {
      headers["content-length"] = String(Buffer.byteLength(rawBody));
    }
    req.headers = headers;

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: any, encoding?: any, cb?: any) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding));
      }
      return origWrite(chunk, encoding, cb);
    }) as typeof res.write;

    res.end = ((chunk?: any, encoding?: any, cb?: any) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding));
      }
      origEnd(cb);
      const text = Buffer.concat(chunks).toString("utf8");
      let parsed: any = text;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        // Keep text body if non-JSON
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsed
      });
      return res;
    }) as typeof res.end;

    res.on("error", reject);
    app(req, res);

    if (rawBody) {
      req.push(Buffer.from(rawBody));
    }
    req.push(null);
  });
}

describe("Partner Welcome Congratulations Email", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds congratulations email content with Partner ID, store/shop verification info, and escaped HTML", () => {
    const content = buildPartnerWelcomeEmailContent({
      to: "rajesh@srilakshmi.example",
      partnerName: "Rajesh <Admin>",
      partnerId: "SEA54321",
      businessName: "Sri Lakshmi & Co",
      storeName: "Sri Lakshmi Depot",
      city: "Hyderabad",
      partnerType: "seller"
    });

    expect(content.subject).toContain("Congratulations!");
    expect(content.subject).toContain("SEA54321");

    expect(content.html).toContain("Congratulations, Rajesh &lt;Admin&gt;!");
    expect(content.html).toContain("SEA54321");
    expect(content.html).toContain("Sri Lakshmi &amp; Co");
    expect(content.html).toContain("Sri Lakshmi Depot");
    expect(content.html).toContain("store/shop verification");
    expect(content.html).toContain("Our onboarding team will connect with you shortly");

    expect(content.text).toContain("Congratulations, Rajesh <Admin>!");
    expect(content.text).toContain("SEA54321");
    expect(content.text).toContain("store/shop verification");
  });

  it("sends congratulations welcome email on seller registration step 2 and never fails registration if SMTP errors", async () => {
    const onboardingToken = signOnboardingToken("seller-user-1");

    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "sp-1",
      sellerId: "SEA98765",
      userId: "seller-user-1",
      contactPerson: "Anil Kumar",
      registrationStep: 1,
      verificationStatus: "PENDING"
    } as any);
    vi.spyOn(prisma.store, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      const tx = {
        sellerProfile: {
          update: vi.fn().mockResolvedValue({
            id: "sp-1",
            sellerId: "SEA98765",
            contactPerson: "Anil Kumar",
            businessName: "Anil Cement Traders",
            registrationStep: 2
          })
        },
        store: {
          create: vi.fn().mockResolvedValue({
            id: "store-1",
            name: "Anil Building Depot",
            city: "Vijayawada"
          })
        },
        user: {
          findUnique: vi.fn().mockResolvedValue({
            email: "anil.seller@example.test",
            name: "Anil Kumar",
            mobile: "9888111000"
          })
        }
      };
      return fn(tx);
    }) as any);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-1" } as any);

    const sendWelcomeSpy = vi.spyOn(emailService, "sendPartnerWelcomeEmail").mockResolvedValue(undefined);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller-registration/step2",
      body: {
        registrationToken: onboardingToken,
        businessName: "Anil Cement Traders",
        businessType: "RETAILER",
        addressLine1: "12 MG Road",
        city: "Vijayawada",
        state: "Andhra Pradesh",
        postalCode: "520001",
        storeName: "Anil Building Depot",
        storePhone: "9888111000"
      }
    });

    expect(res.status).toBe(200);
    expect(res.body.data.sellerId).toBe("SEA98765");
    expect(res.body.data.welcomeEmailSent).toBe(true);
    expect(sendWelcomeSpy).toHaveBeenCalledTimes(1);
    expect(sendWelcomeSpy).toHaveBeenCalledWith({
      to: "anil.seller@example.test",
      partnerName: "Anil Kumar",
      partnerId: "SEA98765",
      businessName: "Anil Cement Traders",
      storeName: "Anil Building Depot",
      city: "Vijayawada",
      partnerType: "seller"
    });

    // When SMTP throws, step2 registration still succeeds cleanly
    sendWelcomeSpy.mockRejectedValueOnce(new Error("SMTP relay down"));
    const fallbackRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller-registration/step2",
      body: {
        registrationToken: onboardingToken,
        businessName: "Anil Cement Traders",
        businessType: "RETAILER",
        addressLine1: "12 MG Road",
        city: "Vijayawada",
        state: "Andhra Pradesh",
        postalCode: "520001",
        storeName: "Anil Building Depot",
        storePhone: "9888111000"
      }
    });

    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.body.data.sellerId).toBe("SEA98765");
    expect(fallbackRes.body.data.welcomeEmailSent).toBe(false);
  });

  it("sends congratulations welcome email on technician partner registration and stays resilient on SMTP failure", async () => {
    vi.spyOn(prisma.user, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-tech-1" } as any);
    let callNum = 0;
    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      callNum += 1;
      const isSecond = callNum === 2;
      const email = isSecond ? "mahesh.welcome2@example.test" : "mahesh.welcome@example.test";
      const name = isSecond ? "Mahesh Plumber" : "Mahesh Electrician";
      const biz = isSecond ? "Mahesh Plumbing Services" : "Mahesh Power Services";
      let capturedSellerId = "TECH54321";
      const tx = {
        user: { create: vi.fn().mockResolvedValue({ id: `tech-u-${callNum}` }) },
        sellerProfile: {
          create: vi.fn().mockImplementation(async (args: any) => {
            capturedSellerId = args.data.sellerId;
            return { id: `sp-${callNum}`, sellerId: capturedSellerId };
          })
        },
        store: { create: vi.fn().mockResolvedValue({ id: `st-${callNum}` }) },
        technicianProfile: {
          create: vi.fn().mockImplementation(async () => ({
            id: `tp-${callNum}`,
            sellerProfileId: `sp-${callNum}`,
            categories: isSecond ? ["Plumber"] : ["Electrician"],
            primaryCategory: isSecond ? "plumber" : "electrician",
            tagline: "",
            pricingMode: "HOURLY",
            visitCharge: 199,
            chargePerHour: 400,
            chargePerDay: 2000,
            crewSize: 1,
            availableDays: ["Mon"],
            workingHours: "8:00 AM - 6:00 PM",
            isAvailableToday: true,
            serviceRadiusKm: 25,
            experienceYears: 3,
            avgRating: 0,
            reviewCount: 0,
            completedJobs: 0,
            cancelledJobs: 0,
            acceptedJobs: 0,
            totalRequests: 0,
            createdAt: new Date(),
            sellerProfile: {
              id: `sp-${callNum}`,
              sellerId: capturedSellerId,
              contactPerson: name,
              businessName: biz,
              verificationStatus: "PENDING",
              isSuspended: false,
              fraudFlagged: false,
              user: { id: `tech-u-${callNum}`, name, email, mobile: isSecond ? "9333222112" : "9333222111" },
              stores: [{ id: `st-${callNum}`, name: biz, city: "Kakinada", state: "Andhra Pradesh", postalCode: "533001", addressLine1: "45 Main St", phone: "9333222111", latitude: null, longitude: null, serviceRadiusKm: 25 }],
              subscriptions: []
            }
          }))
        }
      };
      return fn(tx);
    }) as any);

    const sendWelcomeSpy = vi.spyOn(emailService, "sendPartnerWelcomeEmail").mockResolvedValue(undefined);

    const techRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Mahesh Electrician",
        mobile: "9333222111",
        email: "mahesh.welcome@example.test",
        tempPassword: "TechPassword!99",
        businessName: "Mahesh Power Services",
        categories: ["Electrician"],
        addressLine1: "45 Main St",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 400,
        chargePerDay: 2000
      }
    });

    expect(techRes.status).toBe(201);
    expect(techRes.body.data.partnerId).toMatch(/^TECH\d{5}$/);
    expect(techRes.body.data.welcomeEmailSent).toBe(true);
    expect(sendWelcomeSpy).toHaveBeenCalledTimes(1);
    expect(sendWelcomeSpy).toHaveBeenCalledWith({
      to: "mahesh.welcome@example.test",
      partnerName: "Mahesh Electrician",
      partnerId: techRes.body.data.partnerId,
      businessName: "Mahesh Power Services",
      storeName: "Mahesh Power Services",
      city: "Kakinada",
      partnerType: "technician"
    });

    sendWelcomeSpy.mockRejectedValueOnce(new Error("SMTP timeout"));
    const techRes2 = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Mahesh Plumber",
        mobile: "9333222112",
        email: "mahesh.welcome2@example.test",
        tempPassword: "TechPassword!99",
        businessName: "Mahesh Plumbing Services",
        categories: ["Plumber"],
        addressLine1: "46 Main St",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 400,
        chargePerDay: 2000
      }
    });

    expect(techRes2.status).toBe(201);
    expect(techRes2.body.data.welcomeEmailSent).toBe(false);
  });
});
