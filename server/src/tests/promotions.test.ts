import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role, VerificationStatus } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken } from "../middleware/auth.js";
import {
  evaluatePromotionRadius,
  resetPromotionsMemoryForTests
} from "../modules/promotions/promotions.store.js";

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
      resolve({
        status: res.statusCode,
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

describe("Partner Spotlight Promotions & Radius Filtering", () => {
  const app = createApp();

  beforeEach(() => {
    resetPromotionsMemoryForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("evaluates exact partner-selected promotion radius via Haversine distance", () => {
    const kakinadaPromo = {
      latitude: 16.9891,
      longitude: 82.2475,
      storeCity: "Kakinada",
      radiusKm: 15
    };

    // Nearby customer (~2.3 km away) -> visible
    const near = evaluatePromotionRadius(kakinadaPromo, {
      latitude: 17.01,
      longitude: 82.25,
      city: "Kakinada"
    });
    expect(near.inRange).toBe(true);
    expect(near.distanceKm).not.toBeNull();
    expect(near.distanceKm!).toBeLessThanOrEqual(15);

    // Distant customer in Rajahmundry (~49.7 km away) -> hidden
    const far = evaluatePromotionRadius(kakinadaPromo, {
      latitude: 17.0005,
      longitude: 81.78,
      city: "Rajahmundry"
    });
    expect(far.inRange).toBe(false);
    expect(far.distanceKm!).toBeGreaterThan(15);
  });

  it("creates partner promotions, filters customer spotlight strictly by radius, and enforces partner ownership", async () => {
    const sellerA = {
      id: "seller-user-a",
      email: "sellera@etukas.test",
      roles: [Role.SELLER],
      isActive: true
    };
    const sellerB = {
      id: "seller-user-b",
      email: "sellerb@etukas.test",
      roles: [Role.SELLER],
      isActive: true
    };

    const profileA = {
      id: "prof-a",
      sellerId: "SEA10001",
      userId: sellerA.id,
      businessName: "Sri Sai Cement Depot",
      verificationStatus: VerificationStatus.APPROVED,
      stores: [
        {
          id: "store-promo-a",
          name: "Sri Sai Cement Depot",
          city: "Kakinada",
          state: "Andhra Pradesh",
          latitude: 16.9891,
          longitude: 82.2475,
          storeImageUrl: null,
          isActive: true,
          storeProducts: []
        }
      ]
    };

    const profileB = {
      id: "prof-b",
      sellerId: "SEA10002",
      userId: sellerB.id,
      businessName: "Other Yard",
      verificationStatus: VerificationStatus.APPROVED,
      stores: [
        {
          id: "store-promo-b",
          name: "Other Yard",
          city: "Hyderabad",
          state: "Telangana",
          latitude: 17.385,
          longitude: 78.4867,
          storeImageUrl: null,
          isActive: true,
          storeProducts: []
        }
      ]
    };

    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === sellerA.id) return sellerA as any;
      if (args?.where?.id === sellerB.id) return sellerB as any;
      return null;
    }) as any);

    vi.spyOn(prisma.sellerProfile, "findFirst").mockImplementation((async (args: any) => {
      const str = JSON.stringify(args?.where ?? "");
      if (str.includes(sellerA.id)) return profileA as any;
      if (str.includes(sellerB.id)) return profileB as any;
      return null;
    }) as any);

    vi.spyOn(prisma.store, "findMany").mockResolvedValue([
      {
        ...profileA.stores[0],
        sellerProfile: { verificationStatus: "APPROVED" }
      }
    ] as any);

    vi.spyOn(prisma.auditLog, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.auditLog, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.auditLog, "create").mockResolvedValue({ id: "audit-1" } as any);
    vi.spyOn(prisma.auditLog, "update").mockResolvedValue({ id: "audit-1" } as any);
    vi.spyOn(prisma.auditLog, "deleteMany").mockResolvedValue({ count: 1 } as any);

    const tokenA = signAccessToken({ id: sellerA.id, email: sellerA.email, roles: sellerA.roles });
    const tokenB = signAccessToken({ id: sellerB.id, email: sellerB.email, roles: sellerB.roles });

    // 1. Partner A promotes an offer with 15 km radius
    const createRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/promotions",
      headers: { Authorization: `Bearer ${tokenA}` },
      body: {
        title: "Sri Sai Cement Depot",
        description: "Factory-fresh Grade 53 cement delivered to your site",
        offerText: "Bags at ₹365",
        radiusKm: 15
      }
    });
    expect(createRes.status).toBe(201);
    const promoId = createRes.body.data.id;
    expect(createRes.body.data.offerText).toBe("Bags at ₹365");
    expect(createRes.body.data.radiusKm).toBe(15);

    // 2. Customer in Kakinada (~2.3 km away) sees the offer in IN THE SPOTLIGHT
    const nearSpotlight = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/promotions/spotlight?latitude=17.0100&longitude=82.2500&city=Kakinada"
    });
    expect(nearSpotlight.status).toBe(200);
    expect(nearSpotlight.body.data).toHaveLength(1);
    expect(nearSpotlight.body.data[0].title).toBe("Sri Sai Cement Depot");
    expect(nearSpotlight.body.data[0].offerText).toBe("Bags at ₹365");

    // 3. Customer in Rajahmundry (~49.7 km away) does NOT see the 15 km offer
    const farSpotlight = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/promotions/spotlight?latitude=17.0005&longitude=81.7800&city=Rajahmundry"
    });
    expect(farSpotlight.status).toBe(200);
    expect(farSpotlight.body.data).toHaveLength(0);

    // 4. Partner B cannot modify Partner A's promotion -> 403
    const hijackAttempt = await invokeApp(app, {
      method: "PATCH",
      url: `/api/v1/seller/promotions/${promoId}`,
      headers: { Authorization: `Bearer ${tokenB}` },
      body: { offerText: "Hacked Offer" }
    });
    expect(hijackAttempt.status).toBe(403);

    // 5. Partner A expands radius to 60 km -> Rajahmundry customer now receives the offer!
    const expandRes = await invokeApp(app, {
      method: "PATCH",
      url: `/api/v1/seller/promotions/${promoId}`,
      headers: { Authorization: `Bearer ${tokenA}` },
      body: { radiusKm: 60 }
    });
    expect(expandRes.status).toBe(200);

    const expandedSpotlight = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/promotions/spotlight?latitude=17.0005&longitude=81.7800&city=Rajahmundry"
    });
    expect(expandedSpotlight.status).toBe(200);
    expect(expandedSpotlight.body.data).toHaveLength(1);

    // 6. Partner A deletes the promotion -> disappears immediately
    const deleteRes = await invokeApp(app, {
      method: "DELETE",
      url: `/api/v1/seller/promotions/${promoId}`,
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    expect(deleteRes.status).toBe(200);

    const afterDeleteSpotlight = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/promotions/spotlight?latitude=17.0100&longitude=82.2500&city=Kakinada"
    });
    expect(afterDeleteSpotlight.status).toBe(200);
    expect(afterDeleteSpotlight.body.data).toHaveLength(0);
  });
});
