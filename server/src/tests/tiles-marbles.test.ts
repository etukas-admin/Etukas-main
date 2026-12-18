import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role, VerificationStatus } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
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

describe("Tiles & Marbles API", () => {
  const app = createApp();

  beforeEach(() => {
    vi.spyOn(prisma.sellerMetricsSnapshot, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.rankingWeight, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.orderItem, "groupBy").mockResolvedValue([]);
    vi.spyOn(prisma.promotionCampaign, "findMany").mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockPartnerAuth() {
    const sellerUser = {
      id: "seller-tile-user-1",
      name: "Deccan Ceramics & Marbles",
      email: "tiles.partner@test.local",
      mobile: "9848003344",
      roles: [Role.SELLER],
      isActive: true
    };
    const token = signAccessToken({
      id: sellerUser.id,
      email: sellerUser.email,
      roles: sellerUser.roles
    });
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(sellerUser as any);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "prof-tile-1",
      sellerId: "SEATIL01",
      userId: sellerUser.id,
      businessName: "Deccan Ceramics & Marbles",
      contactPerson: "Prakash",
      gstin: "36ABCDE1234F1Z5",
      verificationStatus: VerificationStatus.APPROVED,
      user: { name: sellerUser.name, email: sellerUser.email, mobile: sellerUser.mobile },
      stores: [
        {
          id: "store-tile-1",
          sellerProfileId: "prof-tile-1",
          name: "Deccan Ceramics & Marbles",
          city: "Hyderabad",
          state: "Telangana",
          postalCode: "500032",
          latitude: 17.4401,
          longitude: 78.3489,
          serviceRadiusKm: 35,
          isActive: true
        }
      ]
    } as any);
    return { token };
  }

  it("creates a TILE listing with auto-calculated box price via POST /api/v1/seller/tile-marble-products", async () => {
    const { token } = mockPartnerAuth();
    vi.spyOn(prisma.category, "upsert").mockResolvedValue({
      id: "cat-tiles",
      name: "Tiles and flooring",
      slug: "tiles-flooring",
      icon: "Layers",
      isActive: true
    } as any);

    const createSpy = vi.spyOn(prisma.storeProduct, "create").mockImplementation((async (args: any) => {
      const prod = args.data.product.create;
      return {
        id: "cm00000000000000000000001",
        storeId: "store-tile-1",
        productId: prod.id,
        sku: args.data.sku,
        priceMinor: args.data.priceMinor,
        stockQuantity: args.data.stockQuantity,
        deliveryRadiusKm: args.data.deliveryRadiusKm,
        isActive: args.data.isActive,
        store: { id: "store-tile-1", name: "Deccan Ceramics & Marbles", serviceRadiusKm: 35 },
        product: {
          ...prod,
          category: { id: "cat-tiles", slug: "tiles-flooring", name: "Tiles and flooring" },
          images: [
            { id: "img-flat", productId: prod.id, url: `/api/v1/products/${prod.id}/images/img-flat`, altText: "Flat", sortOrder: 0 },
            { id: "img-room", productId: prod.id, url: `/api/v1/products/${prod.id}/images/img-room`, altText: "Room", sortOrder: 1 }
          ]
        }
      };
    }) as any);

    const tinyPngBase64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/tile-marble-products",
      headers: {
        authorization: `Bearer ${token}`,
        "x-csrf-token": "test-csrf"
      },
      body: {
        productMode: "TILE",
        brand: "Kajaria",
        designName: "Pietra Grey Stone",
        bodyType: "Double Charge",
        application: "Floor & Wall",
        finish: "Matte",
        sizeMm: "600x1200",
        sizeFt: "2x4 ft",
        thicknessMm: 9,
        pricePerSqFt: 68,
        gstIncluded: true,
        sqFtPerBox: 16,
        piecesPerBox: 2,
        weightPerBoxKg: 32,
        stockBoxes: 140,
        flatImageBase64: tinyPngBase64,
        roomViewImageBase64: tinyPngBase64
      }
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(res.body.data.priceMinor).toBe(108800); // 68 * 16 * 100
    expect(res.body.data.product.tileMarbleMetadata.productMode).toBe("TILE");
    expect(res.body.data.product.tileMarbleMetadata.pricePerBox).toBe(1088);
    expect(res.body.data.product.tileMarbleMetadata.stockBoxes).toBe(140);
  });

  it("quick-updates price per sq.ft. and stock boxes via PATCH /api/v1/seller/tile-marble-products/:listingId/quick-stock-price", async () => {
    const { token } = mockPartnerAuth();
    const existingMeta = {
      _kind: "tiles_marbles",
      productMode: "TILE",
      brand: "Kajaria",
      designName: "Pietra Grey Stone",
      bodyType: "Double Charge",
      application: "Floor & Wall",
      finish: "Matte",
      sizeMm: "600x1200",
      sizeFt: "2x4 ft",
      thicknessMm: 9,
      pricePerSqFt: 68,
      gstIncluded: true,
      sqFtPerBox: 16,
      piecesPerBox: 2,
      pricePerBox: 1088,
      weightPerBoxKg: 32,
      stockBoxes: 140,
      flatImageUrl: "/api/v1/products/p1/images/i1"
    };

    vi.spyOn(prisma.storeProduct, "findFirst").mockResolvedValue({
      id: "sp-tile-1",
      storeId: "store-tile-1",
      productId: "p1",
      priceMinor: 108800,
      stockQuantity: 140,
      deliveryRadiusKm: 35,
      isActive: true,
      store: { id: "store-tile-1", name: "Deccan Ceramics", serviceRadiusKm: 35 },
      product: {
        id: "p1",
        name: "Kajaria Pietra Grey Stone",
        description: "Test",
        unit: "box",
        tileProductMode: "TILE",
        tileMarbleAttributes: existingMeta,
        category: { id: "cat-tiles", slug: "tiles-flooring", name: "Tiles and flooring" },
        images: [{ id: "i1", productId: "p1", url: "/api/v1/products/p1/images/i1", altText: "Flat", sortOrder: 0 }]
      }
    } as any);

    vi.spyOn(prisma.product, "update").mockResolvedValue({} as any);
    vi.spyOn(prisma.storeProduct, "update").mockImplementation((async (args: any) => ({
      id: "sp-tile-1",
      storeId: "store-tile-1",
      productId: "p1",
      priceMinor: args.data.priceMinor,
      stockQuantity: args.data.stockQuantity,
      isActive: args.data.isActive,
      deliveryRadiusKm: 35,
      store: { id: "store-tile-1", name: "Deccan Ceramics", serviceRadiusKm: 35 },
      product: {
        id: "p1",
        name: "Kajaria Pietra Grey Stone",
        description: "Test",
        unit: "box",
        tileProductMode: "TILE",
        tileMarbleAttributes: {
          ...existingMeta,
          pricePerSqFt: 72,
          pricePerBox: 1152,
          stockBoxes: 95
        },
        category: { id: "cat-tiles", slug: "tiles-flooring", name: "Tiles and flooring" },
        images: [{ id: "i1", productId: "p1", url: "/api/v1/products/p1/images/i1", altText: "Flat", sortOrder: 0 }]
      }
    })) as any);

    const res = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/seller/tile-marble-products/sp-tile-1/quick-stock-price",
      headers: {
        authorization: `Bearer ${token}`,
        "x-csrf-token": "test-csrf"
      },
      body: {
        pricePerSqFt: 72,
        stockBoxes: 95,
        gstIncluded: true,
        isActive: true
      }
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.priceMinor).toBe(115200); // 72 * 16 * 100
    expect(res.body.data.stockQuantity).toBe(95);
    expect(res.body.data.product.tileMarbleMetadata.pricePerBox).toBe(1152);
  });

  it("filters GET /api/v1/products?category=tiles-flooring by productMode, roomUse, sizeFt, and finish", async () => {
    const tileRow = {
      id: "sp-tile-row",
      storeId: "store-1",
      productId: "prod-tile-1",
      priceMinor: 108800,
      stockQuantity: 140,
      deliveryRadiusKm: 35,
      isActive: true,
      updatedAt: new Date(),
      store: {
        id: "store-1",
        name: "Deccan Ceramics",
        city: "Hyderabad",
        latitude: 17.44,
        longitude: 78.35,
        serviceRadiusKm: 35,
        sellerProfile: { verificationStatus: "APPROVED", gstin: "36ABCDE1234F1Z5" }
      },
      product: {
        id: "prod-tile-1",
        name: "Kajaria Pietra Grey Stone",
        description: "Matte 2x4 tile",
        unit: "box",
        brand: "Kajaria",
        tileProductMode: "TILE",
        tileMarbleAttributes: {
          _kind: "tiles_marbles",
          productMode: "TILE",
          brand: "Kajaria",
          designName: "Pietra Grey Stone",
          bodyType: "Double Charge",
          application: "Floor & Wall",
          finish: "Matte",
          sizeMm: "600x1200",
          sizeFt: "2x4 ft",
          thicknessMm: 9,
          pricePerSqFt: 68,
          gstIncluded: true,
          sqFtPerBox: 16,
          piecesPerBox: 2,
          pricePerBox: 1088,
          stockBoxes: 140,
          flatImageUrl: "https://example.com/flat.jpg"
        },
        category: { id: "cat-tiles", slug: "tiles-flooring", name: "Tiles and flooring" },
        images: []
      }
    };

    const marbleRow = {
      id: "sp-marble-row",
      storeId: "store-1",
      productId: "prod-marble-1",
      priceMinor: 45000,
      stockQuantity: 1600,
      deliveryRadiusKm: 35,
      isActive: true,
      updatedAt: new Date(),
      store: tileRow.store,
      product: {
        id: "prod-marble-1",
        name: "Italian Marble Statuario White",
        description: "Polished marble slab lot",
        unit: "sq. ft.",
        brand: "Italian Marble",
        tileProductMode: "MARBLE",
        tileMarbleAttributes: {
          _kind: "tiles_marbles",
          productMode: "MARBLE",
          brand: "Italian Marble",
          designName: "Statuario White",
          bodyType: "Italian Marble",
          application: "Floor & Wall",
          finish: "Polished",
          sizeMm: "2600x1600",
          sizeFt: "Large Slabs",
          thicknessMm: 18,
          pricePerSqFt: 450,
          gstIncluded: false,
          lotNumber: "LOT-402",
          availableLotSqFt: 1600,
          avgSlabSqFt: 50,
          origin: "Italian / Imported",
          flatImageUrl: "https://example.com/marble.jpg"
        },
        category: { id: "cat-tiles", slug: "tiles-flooring", name: "Tiles and flooring" },
        images: []
      }
    };

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([tileRow, marbleRow] as any);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/products?category=tiles-flooring&productMode=MARBLE&sizeFt=Large%20Slabs&finish=Polished&latitude=17.44&longitude=78.35"
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe("sp-marble-row");
    expect(res.body.data[0].product.tileMarbleMetadata.lotNumber).toBe("LOT-402");
  });

  it("attaches matching conceptGroupItems on GET /api/v1/products/:id", async () => {
    const lightTile = {
      id: "sp-light",
      storeId: "store-1",
      productId: "prod-light",
      priceMinor: 42000,
      stockQuantity: 180,
      deliveryRadiusKm: 30,
      isActive: true,
      store: {
        id: "store-1",
        name: "Deccan Ceramics",
        city: "Hyderabad",
        serviceRadiusKm: 30,
        sellerProfile: { verificationStatus: "APPROVED" }
      },
      product: {
        id: "prod-light",
        name: "Orientbell Carrara Light",
        description: "Wall light",
        unit: "box",
        brand: "Orientbell",
        tileProductMode: "TILE",
        tileConceptGroupId: "orientbell-set-1",
        tileMarbleAttributes: {
          _kind: "tiles_marbles",
          productMode: "TILE",
          brand: "Orientbell",
          designName: "Carrara Light",
          bodyType: "Ceramic",
          application: "Wall Only",
          finish: "Glossy",
          sizeMm: "300x600",
          sizeFt: "1x2 ft",
          thicknessMm: 8,
          pricePerSqFt: 42,
          gstIncluded: true,
          sqFtPerBox: 10,
          piecesPerBox: 5,
          pricePerBox: 420,
          stockBoxes: 180,
          conceptGroupId: "orientbell-set-1",
          conceptRole: "Light",
          flatImageUrl: "https://example.com/light.jpg"
        },
        category: { id: "cat-tiles", slug: "tiles-flooring", name: "Tiles and flooring" },
        images: []
      }
    };

    const highlighterTile = {
      ...lightTile,
      id: "sp-hl",
      productId: "prod-hl",
      product: {
        ...lightTile.product,
        id: "prod-hl",
        name: "Orientbell Carrara Highlighter",
        tileMarbleAttributes: {
          ...lightTile.product.tileMarbleAttributes,
          designName: "Carrara Highlighter",
          conceptRole: "Highlighter"
        }
      }
    };

    vi.spyOn(prisma.storeProduct, "findFirst").mockResolvedValue(lightTile as any);
    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([highlighterTile] as any);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/products/sp-light"
    });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.conceptGroupItems).toHaveLength(1);
    expect(res.body.data.conceptGroupItems[0].id).toBe("sp-hl");
  });
});
