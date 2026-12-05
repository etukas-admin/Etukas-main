import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BRICKS_MASTER_CATALOG,
  sellerBricksListingSchema
} from "@etukas/shared";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken } from "../middleware/auth.js";
import {
  getBricksItemDetail,
  getMergedBricksCatalog
} from "../modules/bricks/bricks.store.js";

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

describe("Bricks & Blocks Catalog & Validation", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns all 4 sub-categories including regional clay origins and 7 AAC brands", async () => {
    const allItems = await getMergedBricksCatalog();
    expect(allItems.length).toBeGreaterThanOrEqual(BRICKS_MASTER_CATALOG.length);

    const aacItems = await getMergedBricksCatalog({ subCategory: "aac-blocks" });
    expect(aacItems.length).toBeGreaterThanOrEqual(7);
    expect(aacItems.every((i) => i.sub_category === "aac-blocks")).toBe(true);
  });

  it("filters Bricks & Blocks catalog by search query and fetches detail by slug", async () => {
    const karimnagarList = await getMergedBricksCatalog({ q: "Karimnagar" });
    expect(karimnagarList.some((i) => i.slug === "karimnagar-red-bricks")).toBe(true);

    const detail = await getBricksItemDetail("aac-blocks", "birla-aerocon");
    expect(detail).not.toBeNull();
    expect(detail!.item.name).toBe("Birla Aerocon (HIL)");
    expect(detail!.item.variants).toHaveLength(4);

    const missing = await getBricksItemDetail("red-clay-bricks", "nonexistent-kiln");
    expect(missing).toBeNull();
  });

  it("validates seller Bricks & Blocks listing payload with Zod", () => {
    const valid = sellerBricksListingSchema.safeParse({
      subCategory: "red-clay-bricks",
      presetSlug: "karimnagar-red-bricks",
      title: "Karimnagar Wire-Cut 1st Class Red Bricks",
      originOrBrand: "Karimnagar",
      kilnMark: "SVB",
      isCode: "IS 1077",
      compressiveStrengthMpa: "8.5 MPa",
      pricingUnit: "piece",
      baseRateInr: 10,
      gstPercent: 12,
      gstIncluded: true,
      moq: 500,
      moqUnit: "Bricks",
      unloadingMode: "extra",
      unloadingChargePer1000Inr: 500,
      includeBreakageNote: true,
      deliveryRadiusKm: 40,
      bulkSlabs: [
        { minQty: 1000, unit: "pieces", discountPercent: 2.5, label: "1,000+ pcs" },
        { minQty: 3000, unit: "pieces", discountPercent: 5, label: "3,000+ pcs" }
      ],
      variants: [
        {
          label: '9" × 4" × 3" (Standard TS/AP Size)',
          shortLabel: '9" × 4" × 3"',
          dimensionsLabel: "228 × 101 × 76 mm",
          thicknessMm: 101,
          blocksPerCbm: 450,
          weightPerPieceKg: 3.1,
          pricePerPieceInr: 10,
          pricePerCbmInr: 4500,
          commonUse: "Main Walls",
          stockQuantity: 25000,
          minOrderQuantity: 1,
          isActive: true
        }
      ]
    });
    expect(valid.success).toBe(true);
  });

  it("enforces authoritative Bricks variant pricing, bulk slab discount, MOQ, and unloading fee in POST /api/v1/orders", async () => {
    const buyer = {
      id: "buyer-bricks-1",
      name: "Raju Mason",
      mobile: "9848000011",
      email: "raju.bricks@test.local",
      roles: [Role.CUSTOMER],
      isActive: true
    };
    const token = signAccessToken({ id: buyer.id, email: buyer.email, roles: buyer.roles });
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(buyer as any);

    const bricksMeta = {
      _kind: "bricks",
      sub_category: "red-clay-bricks",
      item_slug: "karimnagar-red-bricks",
      origin_or_brand: "Karimnagar",
      is_code: "IS 1077",
      compressive_strength_mpa: "8.5 MPa",
      pricing_unit: "piece",
      gst_percent: 12,
      gst_included: true,
      moq: 500,
      moq_unit: "Bricks",
      unloading: { mode: "extra", charge_per_1000_bricks_inr: 500 },
      bulk_slabs: [{ min_qty: 1000, unit: "pieces", discount_percent: 10, label: "1,000+ pcs" }],
      variants: [
        {
          id: "var-brick-std",
          label: '9" × 4" × 3" (Standard TS/AP Size)',
          short_label: '9" × 4" × 3"',
          dimensions_label: "228 × 101 × 76 mm",
          blocks_per_cbm: 450,
          weight_per_piece_kg: 3.1,
          price_per_piece_inr: 10,
          price_per_cbm_inr: 4500,
          common_use: "Main Walls",
          stock_quantity: 5000,
          min_order_quantity: 1,
          is_active: true
        }
      ]
    };

    const spBricks = {
      id: "sp-bricks-1",
      storeId: "store-bricks-1",
      productId: "prod-bricks-1",
      sku: "BRK-KAR-1",
      priceMinor: 1000,
      isActive: true,
      stockQuantity: 5000,
      minOrderQuantity: 500,
      product: {
        id: "prod-bricks-1",
        name: "Karimnagar 1st Class Red Bricks",
        unit: "brick",
        category: { slug: "bricks-blocks", name: "Bricks and blocks" },
        images: [],
        variants: [],
        tmtMetadata: bricksMeta
      },
      store: {
        id: "store-bricks-1",
        name: "Karimnagar Kiln Supply",
        phone: "9848000012",
        isActive: true,
        sellerProfile: { sellerId: "SEA00011", verificationStatus: "APPROVED", user: { mobile: "9848000012" } }
      }
    };

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([spBricks] as any);
    const address = {
      contactName: "Raju Mason",
      mobile: "9848000011",
      line1: "Plot 7, Kompally",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500014"
    };

    // Below MOQ (300 < 500) -> 400 MIN_ORDER_QUANTITY
    const belowMoq = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: address,
        items: [
          {
            storeProductId: "sp-bricks-1",
            variantId: "var-brick-std",
            productName: "Karimnagar Red Bricks",
            quantity: 300,
            priceMinor: 100
          }
        ]
      }
    });
    expect(belowMoq.status).toBe(400);
    expect(belowMoq.body.error.code).toBe("MIN_ORDER_QUANTITY");

    // 1,000 bricks -> 10% slab discount (₹9/pc = ₹9,000 = 900000 paise) + ₹500 unloading (50000 paise) + ₹0 delivery (> ₹5,000) + ₹49 protect (4900 paise)
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (fn: any) =>
      fn({
        address: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: "addr-b1" }) },
        storeProduct: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        inventoryMovement: { create: vi.fn().mockResolvedValue({ id: "inv-b1" }) },
        productVariant: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        order: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
        cart: { findUnique: vi.fn().mockResolvedValue(null) },
        cartItem: { deleteMany: vi.fn() }
      })) as any);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-b1" } as any);

    const okRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: address,
        items: [
          {
            storeProductId: "sp-bricks-1",
            variantId: "var-brick-std",
            productName: "Karimnagar Red Bricks",
            quantity: 1000,
            includeUnloading: true,
            priceMinor: 100 // spoofed client price ignored
          }
        ]
      }
    });
    expect(okRes.status).toBe(201);
    const ord = okRes.body.data.order;
    expect(ord.subtotalMinor).toBe(900000);
    expect(ord.unloadingChargeMinor).toBe(50000);
    expect(ord.deliveryChargeMinor).toBe(0);
    expect(ord.protectFeeMinor).toBe(4900);
    expect(ord.totalMinor).toBe(954900);
  });
});
