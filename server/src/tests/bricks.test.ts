import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BRICKS_MASTER_CATALOG,
  BRICKS_SUBCATEGORIES,
  sellerBricksListingSchema
} from "@etukas/shared";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken } from "../middleware/auth.js";
import {
  getBricksItemDetail,
  getDynamicBricksCatalog,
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

function makeFakeDbBrickRow(params: {
  id: string;
  title: string;
  slug: string;
  subCategory: "red-clay-bricks" | "fly-ash-bricks" | "aac-blocks" | "cement-bricks" | "concrete-blocks";
  brand: string;
  areaName?: string;
  storeName: string;
  storeCity: string;
  storeLat: number;
  storeLng: number;
  deliveryRadiusKm: number;
  deliveryChargePerBrickPerKmInr?: number;
  pricePerPieceInr?: number;
}) {
  return {
    id: params.id,
    storeId: `store-${params.id}`,
    productId: `prod-${params.id}`,
    sku: `BRK-${params.id.toUpperCase()}`,
    priceMinor: (params.pricePerPieceInr ?? 9) * 100,
    deliveryRadiusKm: params.deliveryRadiusKm,
    isActive: true,
    stockQuantity: 10000,
    minOrderQuantity: 500,
    updatedAt: new Date(),
    store: {
      id: `store-${params.id}`,
      sellerProfileId: `sp-prof-${params.id}`,
      name: params.storeName,
      city: params.storeCity,
      state: "Andhra Pradesh",
      latitude: params.storeLat,
      longitude: params.storeLng,
      serviceRadiusKm: 25,
      isActive: true
    },
    product: {
      id: `prod-${params.id}`,
      name: params.title,
      slug: params.slug,
      brand: params.brand,
      unit: params.subCategory === "aac-blocks" || params.subCategory === "concrete-blocks" ? "block" : "brick",
      category: { slug: "bricks-blocks", name: "Bricks and blocks" },
      images: [],
      tmtMetadata: {
        _kind: "bricks",
        sub_category: params.subCategory,
        item_slug: params.slug,
        origin_or_brand: params.brand,
        area_name: params.areaName,
        is_code: "IS 1077",
        compressive_strength_mpa: "8.0 MPa",
        pricing_unit: params.subCategory === "aac-blocks" ? "cbm" : "piece",
        gst_percent: 12,
        gst_included: true,
        moq: 500,
        moq_unit: params.subCategory === "aac-blocks" ? "CBM" : "Bricks",
        unloading: { mode: "included", charge_per_1000_bricks_inr: 0 },
        delivery_charge_per_brick_per_km_inr: params.deliveryChargePerBrickPerKmInr ?? 0,
        bulk_slabs: [],
        variants: [
          {
            id: `var-${params.id}`,
            label: '9" × 4" × 3" (Standard)',
            short_label: '9" × 4" × 3"',
            dimensions_label: "228 × 101 × 76 mm",
            blocks_per_cbm: 450,
            weight_per_piece_kg: 3.1,
            price_per_piece_inr: params.pricePerPieceInr ?? 9,
            price_per_cbm_inr: (params.pricePerPieceInr ?? 9) * 450,
            common_use: "Main Walls",
            stock_quantity: 10000,
            min_order_quantity: 1,
            is_active: true
          }
        ]
      }
    }
  };
}

describe("Bricks & Blocks Catalog & Validation", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("removes fixed regional catalog listings and exposes 5 clean English categories without Telugu", async () => {
    expect(BRICKS_MASTER_CATALOG).toHaveLength(0);
    expect(BRICKS_SUBCATEGORIES.map((s) => s.slug)).toEqual([
      "red-clay-bricks",
      "fly-ash-bricks",
      "aac-blocks",
      "cement-bricks",
      "concrete-blocks"
    ]);

    const serializedSubcats = JSON.stringify(BRICKS_SUBCATEGORIES);
    expect(serializedSubcats).not.toContain("Karimnagar");
    expect(serializedSubcats).not.toContain("East Godavari");
    expect(/[\u0C00-\u0C7F]/.test(serializedSubcats)).toBe(false);

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([] as any);
    const emptyCatalog = await getMergedBricksCatalog();
    expect(emptyCatalog).toEqual([]);
  });

  it("loads partner-added bricks dynamically across radius tiers (25 -> 40 -> 60 -> 100 -> 500+ km)", async () => {
    // Customer at Kakinada (16.9891, 82.2475)
    const customerLat = 16.9891;
    const customerLng = 82.2475;

    // 1. Partner ~47 km away (Rajahmundry, radius 60 km) + Manufacturer ~412 km away (Hyderabad, radius 600 km)
    const rajahmundryBrick = makeFakeDbBrickRow({
      id: "brk-rjy-60",
      title: "Rajahmundry Kiln Clay Bricks",
      slug: "rjy-clay-bricks",
      subCategory: "red-clay-bricks",
      brand: "Godavari Kilns",
      areaName: "Rajahmundry",
      storeName: "Rajahmundry Brick Yard",
      storeCity: "Rajahmundry",
      storeLat: 17.0005,
      storeLng: 81.804,
      deliveryRadiusKm: 60,
      deliveryChargePerBrickPerKmInr: 0.15
    });

    const hyderabadManufacturer = makeFakeDbBrickRow({
      id: "brk-hyd-600",
      title: "Hyderabad Mega AAC & Cement Bricks",
      slug: "hyd-cement-bricks",
      subCategory: "cement-bricks",
      brand: "MegaBuild Manufacturing",
      areaName: "Patancheru",
      storeName: "MegaBuild Plant",
      storeCity: "Hyderabad",
      storeLat: 17.4849,
      storeLng: 78.4138,
      deliveryRadiusKm: 600,
      deliveryChargePerBrickPerKmInr: 0.05
    });

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([
      rajahmundryBrick,
      hyderabadManufacturer
    ] as any);

    const dynamic = await getDynamicBricksCatalog({
      latitude: customerLat,
      longitude: customerLng
    });

    // No seller in 25 or 40 km -> auto-expands to 60 km, and includes 500+ km manufacturer
    expect(dynamic.appliedRadiusKm).toBe(60);
    expect(dynamic.radiusExpanded).toBe(true);
    expect(dynamic.includesLongRangeManufacturers).toBe(true);
    expect(dynamic.items).toHaveLength(2);
    expect(dynamic.items[0].store_product_id).toBe("brk-rjy-60");
    expect(dynamic.items[0].delivery_charge_per_brick_per_km_inr).toBe(0.15);
    expect(dynamic.items[1].store_product_id).toBe("brk-hyd-600");

    // Detail lookup works for partner-added listing and returns null for non-existent slugs
    const detail = await getBricksItemDetail("red-clay-bricks", "rjy-clay-bricks", {
      latitude: customerLat,
      longitude: customerLng
    });
    expect(detail).not.toBeNull();
    expect(detail!.item.name).toBe("Rajahmundry Kiln Clay Bricks");
    expect(detail!.item.delivery_charge_per_brick_per_km_inr).toBe(0.15);

    const missing = await getBricksItemDetail("red-clay-bricks", "nonexistent-kiln");
    expect(missing).toBeNull();
  });

  it("validates seller Bricks & Blocks listing payload with areaName, deliveryChargePerBrickPerKmInr, cement-bricks, and 500+ km radius", () => {
    const valid = sellerBricksListingSchema.safeParse({
      subCategory: "cement-bricks",
      title: "Patancheru Solid Cement Bricks",
      originOrBrand: "MegaBuild",
      areaName: "Patancheru",
      kilnMark: "MBM",
      isCode: "IS 2185",
      compressiveStrengthMpa: "9.5 MPa",
      pricingUnit: "piece",
      baseRateInr: 9,
      gstPercent: 18,
      gstIncluded: true,
      moq: 500,
      moqUnit: "Bricks",
      unloadingMode: "extra",
      unloadingChargePer1000Inr: 400,
      deliveryChargePerBrickPerKmInr: 0.12,
      includeBreakageNote: true,
      deliveryRadiusKm: 1000,
      bulkSlabs: [
        { minQty: 1000, unit: "pieces", discountPercent: 2.5, label: "1,000+ pcs" },
        { minQty: 3000, unit: "pieces", discountPercent: 5, label: "3,000+ pcs" }
      ],
      variants: [
        {
          label: '9" × 4" × 3" (Standard Size)',
          shortLabel: '9" × 4" × 3"',
          dimensionsLabel: "228 × 101 × 76 mm",
          thicknessMm: 101,
          blocksPerCbm: 450,
          weightPerPieceKg: 3.1,
          pricePerPieceInr: 9,
          pricePerCbmInr: 4050,
          commonUse: "Main Walls",
          stockQuantity: 25000,
          minOrderQuantity: 1,
          isActive: true
        }
      ]
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.areaName).toBe("Patancheru");
      expect(valid.data.deliveryChargePerBrickPerKmInr).toBe(0.12);
      expect(valid.data.deliveryRadiusKm).toBe(1000);
    }
  });

  it("enforces authoritative Bricks variant pricing, bulk slab discount, MOQ, unloading fee, and distance delivery charge in POST /api/v1/orders", async () => {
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
      item_slug: "kakinada-red-bricks",
      origin_or_brand: "Kakinada Kilns",
      area_name: "Kakinada",
      is_code: "IS 1077",
      compressive_strength_mpa: "8.5 MPa",
      pricing_unit: "piece",
      gst_percent: 12,
      gst_included: true,
      moq: 500,
      moq_unit: "Bricks",
      unloading: { mode: "extra", charge_per_1000_bricks_inr: 500 },
      delivery_charge_per_brick_per_km_inr: 0.1,
      bulk_slabs: [{ min_qty: 1000, unit: "pieces", discount_percent: 10, label: "1,000+ pcs" }],
      variants: [
        {
          id: "var-brick-std",
          label: '9" × 4" × 3" (Standard Size)',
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
      sku: "BRK-KKD-1",
      priceMinor: 1000,
      isActive: true,
      stockQuantity: 5000,
      minOrderQuantity: 500,
      product: {
        id: "prod-bricks-1",
        name: "Kakinada 1st Class Red Bricks",
        unit: "brick",
        category: { slug: "bricks-blocks", name: "Bricks and blocks" },
        images: [],
        variants: [],
        tmtMetadata: bricksMeta
      },
      store: {
        id: "store-bricks-1",
        name: "Kakinada Kiln Supply",
        phone: "9848000012",
        latitude: 16.9891,
        longitude: 82.2475,
        isActive: true,
        sellerProfile: { sellerId: "SEA00011", verificationStatus: "APPROVED", user: { mobile: "9848000012" } }
      }
    };

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([spBricks] as any);
    const address = {
      contactName: "Raju Mason",
      mobile: "9848000011",
      line1: "Plot 7, Samalkot Road",
      city: "Samalkot",
      state: "Andhra Pradesh",
      postalCode: "533440",
      latitude: 17.0531,
      longitude: 82.1695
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
            productName: "Kakinada Red Bricks",
            quantity: 300,
            priceMinor: 100
          }
        ]
      }
    });
    expect(belowMoq.status).toBe(400);
    expect(belowMoq.body.error.code).toBe("MIN_ORDER_QUANTITY");

    // 1,000 bricks -> 10% slab discount (₹9/pc = ₹9,000 = 900000 paise) + ₹500 unloading (50000 paise)
    // + distance delivery (1000 * 10.9 km * ₹0.10 = ₹1,090 = 109000 paise) + ₹49 protect (4900 paise)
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
            productName: "Kakinada Red Bricks",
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
    expect(ord.deliveryChargeMinor).toBe(109000);
    expect(ord.protectFeeMinor).toBe(4900);
    expect(ord.totalMinor).toBe(900000 + 50000 + 109000 + 4900);
  });
});
