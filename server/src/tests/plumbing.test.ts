import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { computeEffectivePlumbingPrice, PLUMBING_MASTER_SEED_CATALOG } from "@etukas/shared";
import { Role, VerificationStatus } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../config/prisma.js";
import { createApp } from "../express-app.js";
import { signAccessToken } from "../middleware/auth.js";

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
      resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null });
      return res;
    }) as typeof res.end;
    res.on("error", reject);
    app(req, res);
    if (rawBody) req.push(Buffer.from(rawBody));
    req.push(null);
  });
}

describe("Plumbing & Bathware Category API & Pricing", () => {
  const app = createApp();
  const sellerToken = signAccessToken({ id: "seller-u1", email: "plumb@test.local", roles: [Role.SELLER] });
  const buyerToken = signAccessToken({ id: "buyer-u1", email: "buyer@test.local", roles: [Role.CUSTOMER] });

  beforeEach(() => {
    vi.spyOn(prisma.sellerMetricsSnapshot, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.rankingWeight, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.orderItem, "groupBy").mockResolvedValue([]);
    vi.spyOn(prisma.promotionCampaign, "findMany").mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes effective price accurately via COALESCE(custom_price, ROUND(mrp * (1 - discount / 100)))", () => {
    const rulePriced = computeEffectivePlumbingPrice(1000, 25, null);
    expect(rulePriced.effectivePrice).toBe(750);
    expect(rulePriced.discountPct).toBe(25);
    expect(rulePriced.isCustomOverride).toBe(false);

    const customPriced = computeEffectivePlumbingPrice(1000, 25, 690);
    expect(customPriced.effectivePrice).toBe(690);
    expect(customPriced.savingsPerUnit).toBe(310);
    expect(customPriced.isCustomOverride).toBe(true);

    // Master MRP increase flows automatically through rule price
    const updatedMrp = computeEffectivePlumbingPrice(1200, 25, null);
    expect(updatedMrp.effectivePrice).toBe(900);

    // Rich seed catalog covers AP/TS + national brands across both modes
    const brands = new Set(PLUMBING_MASTER_SEED_CATALOG.map((f) => f.brandName));
    expect(brands.has("Sudhakar Group")).toBe(true);
    expect(brands.has("Ashirvad")).toBe(true);
    expect(brands.has("Astral")).toBe(true);
    expect(brands.has("Sintex")).toBe(true);
    expect(brands.has("Jaquar")).toBe(true);
    expect(brands.has("Parryware")).toBe(true);
    expect(brands.has("Nirali")).toBe(true);
  });

  it("lists GET /api/v1/plumbing/catalog with dynamic rule pricing and serves family detail", async () => {
    const sampleFamily = {
      id: "fam-sudhakar-cpvc",
      slug: "sudhakar-group-cpvc-pipes-is15778",
      mode: "rough_in",
      subCategory: "pipes",
      brandName: "Sudhakar Group",
      systemType: "CPVC",
      name: "Sudhakar Group CPVC Pipes",
      collectionSeries: "Pro CPVC",
      standardCode: "IS 15778",
      imageUrl: null,
      specsJson: { material: "CPVC", warranty_years: 25 },
      partnerId: null,
      isActive: true,
      skus: [
        {
          id: "sku-20",
          familyId: "fam-sudhakar-cpvc",
          skuCode: "SUDH-CPVC-20",
          variantLabel: '3/4" (20mm) • SDR 11 • 3m',
          sizeInch: '3/4"',
          sizeMm: "20mm",
          pressureClass: "SDR 11",
          lengthM: 3 as any,
          capacityLiters: null,
          layersCount: null,
          unitLabel: "3m Length",
          mrp: 400 as any,
          weightKg: 0.65 as any,
          isResidentialStandard: true,
          sortOrder: 0
        }
      ]
    };

    vi.spyOn(prisma.plumbingMasterFamily, "findMany").mockResolvedValue([sampleFamily] as any);
    vi.spyOn(prisma.plumbingMasterFamily, "findUnique").mockResolvedValue(sampleFamily as any);
    vi.spyOn(prisma.partnerPlumbingRule, "findMany").mockResolvedValue([
      {
        id: "rule-1",
        partnerId: "prof-1",
        brandName: "Sudhakar Group",
        subCategory: "pipes",
        systemType: "CPVC",
        defaultDiscountPct: 30 as any,
        activeSizeTier: "residential",
        isActive: true,
        partner: {
          id: "prof-1",
          verificationStatus: VerificationStatus.APPROVED,
          verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
          isSuspended: false,
          fraudFlagged: false,
          stores: [
            {
              id: "store-1",
              name: "Sri Venkateswara Plumbing",
              city: "Vijayawada",
              phone: "9848001122",
              latitude: 16.5062 as any,
              longitude: 80.648 as any,
              serviceRadiusKm: 40,
              isActive: true
            }
          ]
        }
      } as any
    ]);
    vi.spyOn(prisma.partnerSkuOverride, "findMany").mockResolvedValue([]);

    const catalogRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/plumbing/catalog?mode=rough_in&systemType=CPVC&latitude=16.51&longitude=80.65"
    });
    expect(catalogRes.status).toBe(200);
    expect(catalogRes.body.data.items).toHaveLength(1);
    expect(catalogRes.body.data.items[0].startingEffectivePrice).toBe(280); // 400 * 0.7
    expect(catalogRes.body.data.items[0].maxDiscountPct).toBe(30);
    expect(catalogRes.body.data.items[0].localSellersCount).toBe(1);

    const detailRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/plumbing/families/sudhakar-group-cpvc-pipes-is15778?latitude=16.51&longitude=80.65"
    });
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.partnerOffers[0].skus[0].effectivePrice).toBe(280);
  });

  it("validates 0-80% discount bounds on PUT /api/v1/seller/plumbing/rules", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "seller-u1",
      email: "plumb@test.local",
      roles: [Role.SELLER],
      isActive: true
    } as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "prof-1",
      stores: [{ id: "store-1" }]
    } as any);

    const invalid = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/seller/plumbing/rules",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        rules: [
          {
            brandName: "Ashirvad",
            subCategory: "pipes",
            systemType: "CPVC",
            defaultDiscountPct: 95,
            activeSizeTier: "residential",
            isActive: true
          }
        ]
      }
    });
    expect(invalid.status).toBe(400);

    vi.spyOn(prisma.partnerPlumbingRule, "upsert").mockResolvedValue({
      id: "r1",
      partnerId: "prof-1",
      brandName: "Ashirvad",
      subCategory: "pipes",
      systemType: "CPVC",
      defaultDiscountPct: 28 as any,
      activeSizeTier: "residential",
      isActive: true,
      updatedAt: new Date()
    } as any);

    const valid = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/seller/plumbing/rules",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        rules: [
          {
            brandName: "Ashirvad",
            subCategory: "pipes",
            systemType: "CPVC",
            defaultDiscountPct: 28,
            activeSizeTier: "residential",
            isActive: true
          }
        ]
      }
    });
    expect(valid.status).toBe(200);
    expect(valid.body.data[0].defaultDiscountPct).toBe(28);
  });

  it("supports Plumber's Slip request -> partner response -> buyer accept workflow", async () => {
    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === "seller-u1") {
        return { id: "seller-u1", email: "plumb@test.local", roles: [Role.SELLER], isActive: true };
      }
      return { id: "buyer-u1", email: "buyer@test.local", roles: [Role.CUSTOMER], isActive: true };
    }) as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "prof-1",
      stores: [{ id: "store-1", name: "Sri Sai Plumbing" }]
    } as any);
    vi.spyOn(prisma.partnerPlumbingRule, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.plumbingQuoteRequest, "create").mockResolvedValue({
      id: "qr-1",
      customerId: "buyer-u1",
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      notes: "Need Sudhakar CPVC",
      locationText: "Hyderabad",
      lat: null,
      lng: null,
      status: "open",
      createdAt: new Date(),
      responses: []
    } as any);

    const createRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/plumbing/quotes",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        imageUrl: "data:image/png;base64,iVBORw0KGgo=",
        notes: "Need Sudhakar CPVC",
        locationText: "Hyderabad"
      }
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe("open");

    vi.spyOn(prisma.plumbingQuoteRequest, "findUnique").mockResolvedValue({
      id: "qr-1",
      customerId: "buyer-u1",
      status: "open"
    } as any);
    vi.spyOn(prisma.plumbingQuoteResponse, "upsert").mockResolvedValue({
      id: "resp-1",
      requestId: "qr-1",
      partnerId: "prof-1",
      totalQuoteAmount: 14500 as any,
      deliveryEta: "Same Day",
      createdAt: new Date()
    } as any);
    vi.spyOn(prisma.plumbingQuoteRequest, "update").mockResolvedValue({
      id: "qr-1",
      customerId: "buyer-u1",
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      notes: "Need Sudhakar CPVC",
      locationText: "Hyderabad",
      lat: null,
      lng: null,
      status: "accepted",
      createdAt: new Date(),
      responses: []
    } as any);
    vi.spyOn(prisma.notification, "create").mockResolvedValue({ id: "n1" } as any);

    const respondRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/plumbing/quotes/qr-1/respond",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: { totalQuoteAmount: 14500, deliveryEta: "Same Day" }
    });
    expect(respondRes.status).toBe(201);

    const acceptRes = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/plumbing/quotes/qr-1/accept",
      headers: { Authorization: `Bearer ${buyerToken}` }
    });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe("accepted");
  });
});
