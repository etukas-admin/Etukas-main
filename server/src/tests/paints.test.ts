import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import {
  computeEffectivePaintPrice,
  computePaintCoverageEstimate,
  PAINTS_MASTER_SEED_CATALOG
} from "@etukas/shared";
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

describe("Paints, Putty & Waterproofing API, Tinting Lock & Quote Isolation", () => {
  const app = createApp();
  const sellerToken = signAccessToken({ id: "paint-seller-1", email: "paint@test.local", roles: [Role.SELLER] });
  const buyerToken = signAccessToken({ id: "paint-buyer-1", email: "buyer@test.local", roles: [Role.CUSTOMER] });

  const sampleFamily = {
    id: "fam-ap-tractor",
    domain: "paints",
    slug: "asian-paints-tractor-shyne",
    mode: "finishes",
    subCategory: "interior_paints",
    brandName: "Asian Paints",
    seriesName: "Tractor Shyne",
    tier: "economy",
    finishType: "soft_sheen",
    baseType: "water_based",
    coverageSqftPerUnit: 135 as any,
    recommendedCoats: 2,
    warrantyYears: 3,
    shadePricingMode: "tint_quote_required",
    isSealedFactoryPack: true,
    name: "Asian Paints Tractor Shyne Emulsion",
    imageUrl: null,
    specsJson: { washability: "Easy Clean" },
    partnerId: null,
    isActive: true,
    skus: [
      {
        id: "sku-ap-4l",
        familyId: "fam-ap-tractor",
        skuCode: "AP-TS-4L",
        variantLabel: "4L Bucket",
        packSizeValue: 4 as any,
        packUnit: "L",
        mrp: 1200 as any,
        weightKg: 5.2 as any,
        sortOrder: 1
      }
    ]
  };

  beforeEach(() => {
    vi.spyOn(prisma.sellerMetricsSnapshot, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.rankingWeight, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.orderItem, "groupBy").mockResolvedValue([]);
    vi.spyOn(prisma.promotionCampaign, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.notification, "create").mockResolvedValue({ id: "notif-1" } as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes effective paint prices, ₹/L unit rate, coverage splits, JSW one_price & AP/TS brand coverage", () => {
    const priced = computeEffectivePaintPrice(1200, 4, 20, null);
    expect(priced.effectiveBasePrice).toBe(960);
    expect(priced.pricePerUnitMeasure).toBe(240);
    expect(computeEffectivePaintPrice(1200, 4, 20, 880).effectiveBasePrice).toBe(880);
    expect(computeEffectivePaintPrice(1200, 4, 90, null).discountPct).toBe(75);

    const est = computePaintCoverageEstimate({
      areaSqft: 2700,
      coverageSqftPerUnit: 135,
      coats: 2,
      recommendedCoats: 2,
      availablePacks: [
        { skuId: "p1", packSizeValue: 1, packUnit: "L", variantLabel: "1L" },
        { skuId: "p4", packSizeValue: 4, packUnit: "L", variantLabel: "4L" },
        { skuId: "p20", packSizeValue: 20, packUnit: "L", variantLabel: "20L" }
      ]
    });
    expect(est.requiredUnits).toBe(20);
    expect(est.recommendedSplit).toEqual([
      expect.objectContaining({ skuId: "p20", count: 1 })
    ]);

    const brands = new Set(PAINTS_MASTER_SEED_CATALOG.map((f) => f.brandName));
    for (const b of [
      "Asian Paints",
      "Berger",
      "Birla Opus",
      "JSW Paints",
      "Dulux",
      "Nippon Paint",
      "Birla White",
      "Dr. Fixit"
    ]) {
      expect(brands.has(b)).toBe(true);
    }
    const jswEmulsions = PAINTS_MASTER_SEED_CATALOG.filter(
      (f) => f.brandName === "JSW Paints" && f.mode === "finishes"
    );
    expect(jswEmulsions.length).toBeGreaterThan(0);
    expect(jswEmulsions.every((f) => f.shadePricingMode === "one_price")).toBe(true);
  });

  it("serves GET /api/v1/paints/catalog and /families/:slug with dynamic pricing, ₹/L & tinting machine flag", async () => {
    vi.spyOn(prisma.tradeMasterFamily, "findMany").mockResolvedValue([sampleFamily] as any);
    vi.spyOn(prisma.tradeMasterFamily, "findUnique").mockResolvedValue(sampleFamily as any);
    vi.spyOn(prisma.partnerTradeRule, "findMany").mockResolvedValue([
      {
        id: "prule-1",
        partnerId: "prof-p1",
        domain: "paints",
        brandName: "Asian Paints",
        subCategory: "interior_paints",
        defaultDiscountPct: 20 as any,
        hasTintingMachine: true,
        isActive: true,
        partner: {
          id: "prof-p1",
          verificationStatus: VerificationStatus.APPROVED,
          verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
          isSuspended: false,
          fraudFlagged: false,
          stores: [
            {
              id: "store-p1",
              name: "Sri Lakshmi Colour Bank",
              city: "Hyderabad",
              phone: "9848011223",
              latitude: 17.385 as any,
              longitude: 78.4867 as any,
              serviceRadiusKm: 35,
              isActive: true
            }
          ]
        }
      } as any
    ]);
    vi.spyOn(prisma.partnerTradeSkuOverride, "findMany").mockResolvedValue([]);

    const catRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/paints/catalog?mode=finishes&latitude=17.39&longitude=78.49"
    });
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.items).toHaveLength(1);
    expect(catRes.body.data.items[0].startingEffectivePrice).toBe(960);
    expect(catRes.body.data.items[0].startingPricePerUnit).toBe(240);
    expect(catRes.body.data.items[0].hasTintingDealer).toBe(true);

    const detRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/paints/families/asian-paints-tractor-shyne?latitude=17.39&longitude=78.49"
    });
    expect(detRes.status).toBe(200);
    expect(detRes.body.data.partnerOffers[0].hasTintingMachine).toBe(true);
    expect(detRes.body.data.partnerOffers[0].skus[0].effectiveBasePrice).toBe(960);
    expect(detRes.body.data.partnerOffers[0].skus[0].pricePerUnitMeasure).toBe(240);
  });

  it("enforces 0-75% discount rule validation on PUT /api/v1/seller/paints/rules", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "paint-seller-1",
      email: "paint@test.local",
      roles: [Role.SELLER],
      isActive: true
    } as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "prof-p1",
      stores: [{ id: "store-p1", name: "Sri Lakshmi Colour Bank" }]
    } as any);

    const invalid = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/seller/paints/rules",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        rules: [
          {
            brandName: "Asian Paints",
            subCategory: "interior_paints",
            defaultDiscountPct: 80,
            hasTintingMachine: true,
            isActive: true
          }
        ]
      }
    });
    expect(invalid.status).toBe(400);

    const upsertSpy = vi.spyOn(prisma.partnerTradeRule, "upsert").mockResolvedValue({
      id: "prule-1",
      partnerId: "prof-p1",
      domain: "paints",
      brandName: "Asian Paints",
      subCategory: "interior_paints",
      defaultDiscountPct: 22 as any,
      hasTintingMachine: true,
      isActive: true,
      updatedAt: new Date()
    } as any);

    const valid = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/seller/paints/rules",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        rules: [
          {
            brandName: "Asian Paints",
            subCategory: "interior_paints",
            defaultDiscountPct: 22,
            hasTintingMachine: true,
            isActive: true
          }
        ]
      }
    });
    expect(valid.status).toBe(200);
    expect(upsertSpy).toHaveBeenCalledTimes(1);
    expect(valid.body.data[0].hasTintingMachine).toBe(true);
  });

  it("enforces Custom Shade lifecycle: tinting-machine check, dealer quote, non-returnable ack lock", async () => {
    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === "paint-seller-1") {
        return { id: "paint-seller-1", email: "paint@test.local", roles: [Role.SELLER], isActive: true };
      }
      return { id: "paint-buyer-1", email: "buyer@test.local", roles: [Role.CUSTOMER], isActive: true };
    }) as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "prof-p1",
      stores: [{ id: "store-p1", name: "Sri Lakshmi Colour Bank" }]
    } as any);
    vi.spyOn(prisma.tradeMasterSku, "findUnique").mockResolvedValue({
      ...sampleFamily.skus[0],
      family: sampleFamily
    } as any);
    vi.spyOn(prisma.partnerTradeSkuOverride, "findUnique").mockResolvedValue(null);

    // 1. Non-tinting dealer must be rejected with 400
    vi.spyOn(prisma.partnerTradeRule, "findUnique").mockResolvedValueOnce({
      id: "prule-no-tint",
      partnerId: "prof-p2",
      isActive: true,
      hasTintingMachine: false,
      defaultDiscountPct: 15 as any,
      partner: { userId: "other-user" }
    } as any);

    const noTintRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/paints/shade-confirmations",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        partnerId: "prof-p2",
        masterSkuId: "sku-ap-4l",
        quantity: 2,
        shadeCode: "AP-0319",
        shadeTier: "mid"
      }
    });
    expect(noTintRes.status).toBe(400);
    expect(noTintRes.body.error.code).toBe("TINTING_MACHINE_REQUIRED");

    // 2. Tinting-capable dealer creates pending_dealer confirmation
    vi.spyOn(prisma.partnerTradeRule, "findUnique").mockResolvedValueOnce({
      id: "prule-tint",
      partnerId: "prof-p1",
      isActive: true,
      hasTintingMachine: true,
      defaultDiscountPct: 20 as any,
      partner: { userId: "paint-seller-1" }
    } as any);

    const baseRow = {
      id: "sc-1",
      customerId: "paint-buyer-1",
      partnerId: "prof-p1",
      masterSkuId: "sku-ap-4l",
      quantity: 2,
      shadeCode: "AP-0319",
      shadeName: "Ivory Mist",
      shadeTier: "mid",
      baseUnitPrice: 960 as any,
      tintChargePerUnit: null,
      finalTotalAmount: null,
      status: "pending_dealer",
      nonReturnableAck: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      partner: {
        businessName: "Sri Lakshmi Colour Bank",
        stores: [{ id: "store-p1", name: "Sri Lakshmi Colour Bank", city: "Hyderabad" }]
      },
      masterSku: { ...sampleFamily.skus[0], family: sampleFamily }
    };

    vi.spyOn(prisma.paintShadeConfirmation, "create").mockResolvedValue(baseRow as any);

    const createRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/paints/shade-confirmations",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        partnerId: "prof-p1",
        masterSkuId: "sku-ap-4l",
        quantity: 2,
        shadeCode: "ap-0319",
        shadeName: "Ivory Mist",
        shadeTier: "mid"
      }
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.shadeCode).toBe("AP-0319");
    expect(createRes.body.data.status).toBe("pending_dealer");

    // 3. Dealer quotes tint charge -> (960 + 140) * 2 = 2200
    vi.spyOn(prisma.paintShadeConfirmation, "findUnique").mockResolvedValueOnce(baseRow as any);
    vi.spyOn(prisma.paintShadeConfirmation, "update").mockResolvedValueOnce({
      ...baseRow,
      tintChargePerUnit: 140 as any,
      finalTotalAmount: 2200 as any,
      status: "quoted_awaiting_buyer"
    } as any);

    const quoteRes = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/seller/paints/shade-confirmations/sc-1/quote",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: { tintChargePerUnit: 140 }
    });
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.finalTotalAmount).toBe(2200);
    expect(quoteRes.body.data.status).toBe("quoted_awaiting_buyer");

    // 4. Buyer cannot lock without nonReturnableAck: true
    const badConfirm = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/paints/shade-confirmations/sc-1/confirm",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { nonReturnableAck: false }
    });
    expect(badConfirm.status).toBe(400);

    // 5. Buyer confirms with nonReturnableAck: true -> buyer_confirmed_locked
    vi.spyOn(prisma.paintShadeConfirmation, "findUnique").mockResolvedValueOnce({
      ...baseRow,
      tintChargePerUnit: 140 as any,
      finalTotalAmount: 2200 as any,
      status: "quoted_awaiting_buyer",
      partner: { userId: "paint-seller-1" }
    } as any);
    vi.spyOn(prisma.paintShadeConfirmation, "update").mockResolvedValueOnce({
      ...baseRow,
      tintChargePerUnit: 140 as any,
      finalTotalAmount: 2200 as any,
      status: "buyer_confirmed_locked",
      nonReturnableAck: true
    } as any);

    const okConfirm = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/paints/shade-confirmations/sc-1/confirm",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { nonReturnableAck: true }
    });
    expect(okConfirm.status).toBe(200);
    expect(okConfirm.body.data.status).toBe("buyer_confirmed_locked");
    expect(okConfirm.body.data.nonReturnableAck).toBe(true);
  });

  it("isolates Painter's List quotes under domain = 'paints'", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "paint-buyer-1",
      email: "buyer@test.local",
      roles: [Role.CUSTOMER],
      isActive: true
    } as any);
    vi.spyOn(prisma.partnerTradeRule, "findMany").mockResolvedValue([]);
    const createSpy = vi.spyOn(prisma.plumbingQuoteRequest, "create").mockResolvedValue({
      id: "pqr-paint-1",
      domain: "paints",
      customerId: "paint-buyer-1",
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      notes: "3BHK repaint list",
      locationText: "Gachibowli",
      lat: null,
      lng: null,
      status: "open",
      createdAt: new Date(),
      responses: []
    } as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/paints/quotes",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        imageUrl: "data:image/png;base64,iVBORw0KGgo=",
        notes: "3BHK repaint list",
        locationText: "Gachibowli"
      }
    });
    expect(res.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ domain: "paints" })
      })
    );
  });

  it("hides seeded master paint products when no nearby approved partner offers them", async () => {
    vi.spyOn(prisma.tradeMasterFamily, "findMany").mockResolvedValue([sampleFamily] as any);
    vi.spyOn(prisma.partnerTradeRule, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.partnerTradeSkuOverride, "findMany").mockResolvedValue([]);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/paints/catalog?mode=finishes&latitude=17.39&longitude=78.49"
    });
    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.brands).toEqual([]);
  });

  it("excludes out-of-radius partners from catalog and family detail", async () => {
    vi.spyOn(prisma.tradeMasterFamily, "findMany").mockResolvedValue([sampleFamily] as any);
    vi.spyOn(prisma.tradeMasterFamily, "findUnique").mockResolvedValue(sampleFamily as any);
    vi.spyOn(prisma.partnerTradeRule, "findMany").mockResolvedValue([
      {
        id: "prule-far",
        partnerId: "prof-far",
        domain: "paints",
        brandName: "Asian Paints",
        subCategory: "interior_paints",
        defaultDiscountPct: 20 as any,
        hasTintingMachine: true,
        isActive: true,
        partner: {
          id: "prof-far",
          verificationStatus: VerificationStatus.APPROVED,
          verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
          isSuspended: false,
          fraudFlagged: false,
          stores: [
            {
              id: "store-far",
              name: "Far Away Paint Store",
              city: "Visakhapatnam",
              phone: "9848099887",
              latitude: 17.6868 as any,
              longitude: 83.2185 as any,
              serviceRadiusKm: 25,
              isActive: true
            }
          ]
        }
      } as any
    ]);
    vi.spyOn(prisma.partnerTradeSkuOverride, "findMany").mockResolvedValue([]);

    const catRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/paints/catalog?mode=finishes&latitude=17.39&longitude=78.49"
    });
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.items).toEqual([]);
    expect(catRes.body.data.brands).toEqual([]);

    const detRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/paints/families/asian-paints-tractor-shyne?latitude=17.39&longitude=78.49"
    });
    expect(detRes.status).toBe(200);
    expect(detRes.body.data.partnerOffers).toEqual([]);
  });

  it("shows custom partner paint family at partner's exact price without activating unrelated master families", async () => {
    const customFam = {
      ...sampleFamily,
      id: "fam-custom-1",
      slug: "local-brand-wall-emulsion",
      brandName: "Local Paint Co",
      name: "Local Paint Co Interior Emulsion",
      partnerId: "prof-custom",
      skus: [
        {
          id: "sku-custom-4l",
          familyId: "fam-custom-1",
          skuCode: "PCUS-4L",
          variantLabel: "4L Bucket",
          packSizeValue: 4 as any,
          packUnit: "L",
          mrp: 1500 as any,
          weightKg: 5 as any,
          sortOrder: 0
        }
      ]
    };

    vi.spyOn(prisma.tradeMasterFamily, "findMany").mockResolvedValue([sampleFamily, customFam] as any);
    vi.spyOn(prisma.partnerTradeRule, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.sellerProfile, "findMany").mockResolvedValue([
      {
        id: "prof-custom",
        verificationStatus: VerificationStatus.APPROVED,
        verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
        isSuspended: false,
        fraudFlagged: false,
        stores: [
          {
            id: "store-custom",
            name: "Guntur Paints Depot",
            city: "Hyderabad",
            phone: "9848012345",
            latitude: 17.385 as any,
            longitude: 78.4867 as any,
            serviceRadiusKm: 30,
            isActive: true
          }
        ]
      } as any
    ]);
    vi.spyOn(prisma.partnerTradeSkuOverride, "findMany").mockResolvedValue([
      {
        id: "ov-custom-1",
        partnerId: "prof-custom",
        masterSkuId: "sku-custom-4l",
        customPrice: 1200 as any,
        isInStock: true,
        leadTimeHours: 0,
        deliveryAvailable: true,
        pickupAvailable: true
      } as any
    ]);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/paints/catalog?mode=finishes&latitude=17.39&longitude=78.49"
    });
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].id).toBe("fam-custom-1");
    expect(res.body.data.items[0].startingEffectivePrice).toBe(1200);
    expect(res.body.data.items[0].startingPricePerUnit).toBe(300);
    expect(res.body.data.items[0].hasLocalOffer).toBe(true);
    expect(res.body.data.brands).toEqual(["Local Paint Co"]);
  });
});
