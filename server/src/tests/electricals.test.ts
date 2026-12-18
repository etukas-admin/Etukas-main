import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { computeEffectiveElectricalPrice, ELECTRICAL_MASTER_SEED_CATALOG } from "@etukas/shared";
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

describe("Electricals Category API, Shared Pricing & Quote-Slip Isolation", () => {
  const app = createApp();
  const sellerToken = signAccessToken({ id: "elec-seller-1", email: "elec@test.local", roles: [Role.SELLER] });
  const buyerToken = signAccessToken({ id: "elec-buyer-1", email: "buyer@test.local", roles: [Role.CUSTOMER] });

  beforeEach(() => {
    vi.spyOn(prisma.sellerMetricsSnapshot, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.rankingWeight, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.orderItem, "groupBy").mockResolvedValue([]);
    vi.spyOn(prisma.promotionCampaign, "findMany").mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes effective prices up to 85% off MRP and covers key AP/TS + national brands", () => {
    expect(computeEffectiveElectricalPrice(2000, 45, null).effectivePrice).toBe(1100);
    expect(computeEffectiveElectricalPrice(2000, 45, 999).effectivePrice).toBe(999);
    expect(computeEffectiveElectricalPrice(2000, 95, null).discountPct).toBe(85);

    const brands = new Set(ELECTRICAL_MASTER_SEED_CATALOG.map((f) => f.brandName));
    expect(brands.has("Sudhakar Group")).toBe(true);
    expect(brands.has("Polycab")).toBe(true);
    expect(brands.has("Havells")).toBe(true);
    expect(brands.has("Goldmedal")).toBe(true);
    expect(brands.has("Anchor by Panasonic")).toBe(true);
    expect(brands.has("Legrand")).toBe(true);
    expect(brands.has("Philips")).toBe(true);
    expect(brands.has("Atomberg")).toBe(true);
  });

  it("serves GET /api/v1/electricals/catalog and /families/:slug with dynamic rules & stocked options", async () => {
    const sampleFamily = {
      id: "fam-poly-frlsh",
      domain: "electricals",
      slug: "polycab-fr-lsh-house-wires",
      mode: "rough_in",
      subCategory: "wires",
      brandName: "Polycab",
      seriesName: "FR-LSH Copper",
      insulationOrGrade: "FR-LSH",
      standardCode: "IS 694 / IS 8130",
      name: "Polycab FR-LSH Annealed Copper House Wires",
      imageUrl: null,
      specsJson: { color_variants: ["Red", "Black", "Yellow", "Blue", "Green"], isi_certified: true },
      partnerId: null,
      isActive: true,
      skus: [
        {
          id: "sku-poly-15",
          familyId: "fam-poly-frlsh",
          skuCode: "POLY-FRLSH-1P5-90M",
          variantLabel: "1.5 sq.mm • 90m Coil",
          sizeSqmm: 1.5 as any,
          conduitSizeMm: null,
          ampRating: null,
          poles: null,
          moduleCount: null,
          wattage: null,
          sweepMm: null,
          coilLengthM: 90,
          unitLabel: "90m Coil",
          usageHint: "Lights & 6A Points",
          mrp: 2000 as any,
          isResidentialStandard: true,
          sortOrder: 0
        }
      ]
    };

    vi.spyOn(prisma.electricalMasterFamily, "findMany").mockResolvedValue([sampleFamily] as any);
    vi.spyOn(prisma.electricalMasterFamily, "findUnique").mockResolvedValue(sampleFamily as any);
    vi.spyOn(prisma.partnerElectricalRule, "findMany").mockResolvedValue([
      {
        id: "erule-1",
        partnerId: "prof-e1",
        domain: "electricals",
        brandName: "Polycab",
        subCategory: "wires",
        seriesOrGrade: "FR-LSH",
        defaultDiscountPct: 35 as any,
        stockedOptionsJson: ["Red", "Black", "Green"],
        activeSizeTier: "residential",
        isActive: true,
        partner: {
          id: "prof-e1",
          verificationStatus: VerificationStatus.APPROVED,
          verifiedAt: new Date("2026-06-01T00:00:00.000Z"),
          isSuspended: false,
          fraudFlagged: false,
          stores: [
            {
              id: "store-e1",
              name: "Suresh Electricals",
              city: "Vijayawada",
              phone: "9848009988",
              latitude: 16.5062 as any,
              longitude: 80.648 as any,
              serviceRadiusKm: 35,
              isActive: true
            }
          ]
        }
      } as any
    ]);
    vi.spyOn(prisma.partnerElectricalSkuOverride, "findMany").mockResolvedValue([]);

    const catRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/electricals/catalog?mode=rough_in&latitude=16.51&longitude=80.65"
    });
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.items).toHaveLength(1);
    expect(catRes.body.data.items[0].startingEffectivePrice).toBe(1300); // 2000 * 0.65
    expect(catRes.body.data.items[0].bestOffer.stockedOptions).toEqual(["Red", "Black", "Green"]);

    const detRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/electricals/families/polycab-fr-lsh-house-wires?latitude=16.51&longitude=80.65"
    });
    expect(detRes.status).toBe(200);
    expect(detRes.body.data.partnerOffers[0].skus[0].effectivePrice).toBe(1300);
  });

  it("enforces 0-85% discount validation and domain-scoped Electrician's Slip quotes", async () => {
    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === "elec-seller-1") {
        return { id: "elec-seller-1", email: "elec@test.local", roles: [Role.SELLER], isActive: true };
      }
      return { id: "elec-buyer-1", email: "buyer@test.local", roles: [Role.CUSTOMER], isActive: true };
    }) as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "prof-e1",
      stores: [{ id: "store-e1", name: "Suresh Electricals" }]
    } as any);

    const invalid = await invokeApp(app, {
      method: "PUT",
      url: "/api/v1/seller/electricals/rules",
      headers: { Authorization: `Bearer ${sellerToken}` },
      body: {
        rules: [
          {
            brandName: "Polycab",
            subCategory: "wires",
            seriesOrGrade: "FR-LSH",
            defaultDiscountPct: 92,
            activeSizeTier: "residential",
            isActive: true
          }
        ]
      }
    });
    expect(invalid.status).toBe(400);

    vi.spyOn(prisma.partnerElectricalRule, "findMany").mockResolvedValue([]);
    const createQuoteSpy = vi.spyOn(prisma.plumbingQuoteRequest, "create").mockResolvedValue({
      id: "eqr-1",
      domain: "electricals",
      customerId: "elec-buyer-1",
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      notes: "2BHK wiring list",
      locationText: "Vijayawada",
      lat: null,
      lng: null,
      status: "open",
      createdAt: new Date(),
      responses: []
    } as any);

    const quoteRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/electricals/quotes",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        imageUrl: "data:image/png;base64,iVBORw0KGgo=",
        notes: "2BHK wiring list",
        locationText: "Vijayawada"
      }
    });
    expect(quoteRes.status).toBe(201);
    expect(createQuoteSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ domain: "electricals" })
      })
    );
  });
});
