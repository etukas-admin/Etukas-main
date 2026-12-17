import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken } from "../middleware/auth.js";
import { signOtpVerificationToken } from "../modules/auth/otp.service.js";
import { buildAdminAnalyticsResponse, buildAdminCustomersResponse } from "../modules/analytics/analytics.routes.js";

async function invokeApp(
  app: ReturnType<typeof createApp>,
  options: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: any }> {
  return new Promise((resolve, reject) => {
    const socket = new Socket();
    Object.defineProperty(socket, "remoteAddress", { value: "127.0.0.1" });
    const req = new IncomingMessage(socket);
    req.method = options.method.toUpperCase();
    req.url = options.url;
    const rawBody = options.body !== undefined ? JSON.stringify(options.body) : "";
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers ?? {})) {
      headers[k.toLowerCase()] = v;
    }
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
      const rawHeaders: Record<string, string | string[] | undefined> = {};
      for (const [key, val] of Object.entries(res.getHeaders())) {
        rawHeaders[key.toLowerCase()] = val as string | string[] | undefined;
      }
      resolve({
        status: res.statusCode,
        headers: rawHeaders,
        body: text ? JSON.parse(text) : null
      });
      return res;
    }) as typeof res.end;
    res.on("error", reject);
    app(req, res);
    if (rawBody) req.push(Buffer.from(rawBody));
    req.push(null);
  });
}

describe("Customer Directory & Visit Analytics API", () => {
  const app = createApp();
  const adminToken = signAccessToken({
    id: "admin-1",
    email: "admin@etukas.com",
    roles: [Role.ADMIN]
  });
  const customerToken = signAccessToken({
    id: "cust-1",
    email: "buyer@etukas.com",
    roles: [Role.CUSTOMER]
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("tracks storefront visits with category classification and ignores admin routes", async () => {
    const ignoredRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/analytics/visit",
      body: {
        sessionKey: "ses_12345678",
        visitorId: "vis_12345678",
        path: "/admin-dashboard/analytics"
      }
    });
    expect(ignoredRes.status).toBe(200);
    expect(ignoredRes.body.data.ignored).toBe(true);

    vi.spyOn(prisma.siteVisitSession, "findUnique").mockResolvedValue(null);
    const createSessionSpy = vi
      .spyOn(prisma.siteVisitSession, "create")
      .mockResolvedValue({ id: "sess-1", sessionKey: "ses_cement_01" } as any);
    const createPageViewSpy = vi
      .spyOn(prisma.sitePageView, "create")
      .mockResolvedValue({ id: "pv-1" } as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/analytics/visit",
      body: {
        sessionKey: "ses_cement_01",
        visitorId: "vis_12345678",
        path: "/products/cement/ultratech-opc",
        deviceType: "mobile",
        platform: "web",
        city: "Vijayawada",
        state: "Andhra Pradesh",
        userId: "spoofed-user-id"
      }
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.data).toMatchObject({
      sessionId: "sess-1",
      pageViewId: "pv-1",
      sessionKey: "ses_cement_01"
    });
    expect(createSessionSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          categoryInterest: "cement",
          city: "Vijayawada",
          state: "Andhra Pradesh",
          userId: null,
          isAuthenticated: false
        })
      })
    );
    expect(createPageViewSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          categoryKey: "cement",
          path: "/products/cement/ultratech-opc"
        })
      })
    );
  });

  it("accumulates heartbeat active time and derives user identity strictly from auth token", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "cust-1",
      email: "buyer@etukas.com",
      roles: [Role.CUSTOMER],
      isActive: true
    } as any);
    vi.spyOn(prisma.siteVisitSession, "findUnique").mockResolvedValue({
      id: "sess-1",
      durationSeconds: 45,
      categoryInterest: "tmt-steel"
    } as any);
    const updateSessionSpy = vi
      .spyOn(prisma.siteVisitSession, "update")
      .mockResolvedValue({ id: "sess-1" } as any);
    const updatePageViewSpy = vi
      .spyOn(prisma.sitePageView, "updateMany")
      .mockResolvedValue({ count: 1 } as any);
    vi.spyOn(prisma.customerProfile, "findUnique").mockResolvedValue({
      id: "cp-1",
      city: null,
      district: null,
      state: null,
      latitude: null,
      longitude: null
    } as any);
    vi.spyOn(prisma.customerProfile, "update").mockResolvedValue({ id: "cp-1" } as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/analytics/heartbeat",
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        sessionKey: "ses_tmt_0001",
        visitorId: "vis_12345678",
        pageViewId: "pv-1",
        path: "/categories/tmt-steel",
        deltaSeconds: 25
      }
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ tracked: true, durationSeconds: 70 });
    expect(updateSessionSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          durationSeconds: 70,
          userId: "cust-1",
          isAuthenticated: true
        })
      })
    );
    expect(updatePageViewSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pv-1", sessionId: "sess-1" },
        data: expect.objectContaining({
          durationSeconds: { increment: 25 },
          userId: "cust-1"
        })
      })
    );
  });

  it("blocks non-admin access to GET /api/v1/admin/customers and GET /api/v1/admin/analytics", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "cust-1",
      email: "buyer@etukas.com",
      roles: [Role.CUSTOMER],
      isActive: true
    } as any);

    const unauthCustomers = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/customers"
    });
    expect(unauthCustomers.status).toBe(401);

    const forbiddenCustomers = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/customers",
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    expect(forbiddenCustomers.status).toBe(403);

    const forbiddenAnalytics = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/analytics?range=7d",
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    expect(forbiddenAnalytics.status).toBe(403);
  });

  it("returns resolved customer list and analytics breakdown for ADMIN", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    vi.spyOn(prisma.user, "findMany").mockResolvedValue([
      {
        id: "cust-100",
        name: "Kiran Kumar",
        email: "kiran@example.com",
        mobile: "9876543210",
        isActive: true,
        createdAt: new Date("2026-12-16T10:00:00.000Z"),
        customerProfile: {
          city: "Kakinada",
          district: "Kakinada",
          state: "Andhra Pradesh",
          postalCode: "533001",
          locationLabel: "Bhanugudi Junction",
          latitude: 16.96,
          longitude: 82.24,
          lastActiveAt: new Date("2026-12-17T08:00:00.000Z")
        },
        addresses: [],
        orders: [
          {
            status: "DELIVERED",
            totalMinor: 250000,
            createdAt: new Date("2026-12-17T07:00:00.000Z"),
            address: null
          }
        ],
        siteVisitSessions: [
          {
            durationSeconds: 185,
            categoryInterest: "cement",
            city: "Kakinada",
            district: "Kakinada",
            state: "Andhra Pradesh",
            latitude: 16.96,
            longitude: 82.24,
            lastSeenAt: new Date("2026-12-17T08:00:00.000Z"),
            startedAt: new Date("2026-12-17T07:55:00.000Z")
          }
        ]
      }
    ] as any);

    const customersRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/customers",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(customersRes.status).toBe(200);
    expect(customersRes.body.data.summary.totalCustomers).toBe(1);
    expect(customersRes.body.data.customers[0]).toMatchObject({
      id: "cust-100",
      name: "Kiran Kumar",
      mobile: "9876543210",
      email: "kiran@example.com",
      visitsCount: 1,
      totalTimeSpentSeconds: 185,
      ordersCount: 1,
      totalSpendMinor: 250000,
      location: {
        city: "Kakinada",
        state: "Andhra Pradesh",
        source: "signup"
      }
    });

    vi.spyOn(prisma.siteVisitSession, "findMany").mockResolvedValue([
      {
        id: "vs-1",
        visitorId: "vis-a",
        userId: "cust-100",
        entryPath: "/products/cement",
        lastPath: "/products/cement/ultratech",
        categoryInterest: "cement",
        deviceType: "mobile",
        platform: "web",
        city: "Kakinada",
        state: "Andhra Pradesh",
        pageViewsCount: 3,
        durationSeconds: 180,
        isAuthenticated: true,
        startedAt: new Date("2026-12-17T09:00:00.000Z"),
        lastSeenAt: new Date("2026-12-17T09:03:00.000Z"),
        user: { name: "Kiran Kumar", mobile: "9876543210", email: "kiran@example.com" }
      }
    ] as any);
    vi.spyOn(prisma.sitePageView, "findMany").mockResolvedValue([
      {
        path: "/products/cement",
        categoryKey: "cement",
        durationSeconds: 180,
        visitorId: "vis-a",
        sessionId: "vs-1"
      }
    ] as any);
    vi.spyOn(prisma.user, "findMany").mockResolvedValue([
      { createdAt: new Date("2026-12-17T08:30:00.000Z") }
    ] as any);
    vi.spyOn(prisma.user, "count").mockResolvedValue(1);
    vi.spyOn(prisma.siteVisitSession, "count").mockResolvedValue(1);

    const analyticsRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/analytics?range=7d",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.summary).toMatchObject({
      totalVisits: 1,
      uniqueVisitors: 1,
      avgTimeSpentSeconds: 180,
      activeVisitorsNow: 1,
      customerSignupsInRange: 1
    });
    expect(analyticsRes.body.data.categoryBreakdown[0]).toMatchObject({
      categoryKey: "cement",
      categoryLabel: "Cement",
      visits: 1
    });
  });

  it("persists optional deliveryLocation on customer registration", async () => {
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.emailOtp, "findUnique").mockResolvedValue({
      id: "otp-1",
      email: "new.loc.buyer@example.test",
      role: "customer",
      purpose: "registration",
      isVerified: true,
      expiresAt: new Date(Date.now() + 600_000)
    } as any);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-cust-1" } as any);

    let capturedUserCreate: any = null;
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (fn: any) => {
      const tx = {
        user: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            capturedUserCreate = data;
            return {
              id: "cust-loc-1",
              name: data.name,
              email: data.email,
              mobile: data.mobile,
              roles: data.roles
            };
          })
        },
        emailOtp: {
          deleteMany: vi.fn().mockResolvedValue({ count: 1 })
        }
      };
      return fn(tx);
    }) as any);

    const token = signOtpVerificationToken({
      email: "new.loc.buyer@example.test",
      role: "customer",
      purpose: "registration"
    });

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/register",
      body: {
        name: "Sita Ram",
        email: "new.loc.buyer@example.test",
        mobile: "9988776655",
        password: "Password@123",
        verificationToken: token,
        deliveryLocation: {
          label: "Benz Circle, Vijayawada",
          city: "Vijayawada",
          state: "Andhra Pradesh",
          postalCode: "520010",
          latitude: 16.5062,
          longitude: 80.648
        }
      }
    });

    expect(res.status).toBe(201);
    expect(capturedUserCreate.customerProfile.create).toMatchObject({
      city: "Vijayawada",
      state: "Andhra Pradesh",
      postalCode: "520010",
      locationLabel: "Benz Circle, Vijayawada"
    });
  });

  it("pure analytics & customer helpers handle empty inputs and multi-source locations safely", () => {
    const emptyAnalytics = buildAdminAnalyticsResponse({
      range: "7d",
      sessions: [],
      pageViews: [],
      signupDates: [],
      totalRegisteredCustomers: 0,
      activeVisitorsNow: 0,
      now: new Date("2026-12-17T12:00:00.000Z")
    });
    expect(emptyAnalytics.summary.totalVisits).toBe(0);
    expect(emptyAnalytics.summary.avgTimeSpentSeconds).toBe(0);
    expect(emptyAnalytics.dailyTraffic).toHaveLength(7);
    expect(emptyAnalytics.hourlyDistribution).toHaveLength(24);

    const customersResp = buildAdminCustomersResponse(
      [
        {
          id: "c1",
          name: "A",
          email: "a@test.com",
          mobile: "9000000001",
          isActive: true,
          createdAt: new Date("2026-12-15T00:00:00.000Z"),
          addresses: [
            {
              city: "Rajahmundry",
              state: "Andhra Pradesh",
              postalCode: "533101",
              line1: "Danavaipeta",
              isDefault: true
            }
          ]
        }
      ],
      new Date("2026-12-17T12:00:00.000Z")
    );
    expect(customersResp.summary.customersWithLocation).toBe(1);
    expect(customersResp.customers[0].location.source).toBe("address");
  });
});
