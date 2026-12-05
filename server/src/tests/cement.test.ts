import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CEMENT_MASTER_BRANDS,
  sellerCementListingSchema
} from "@etukas/shared";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken } from "../middleware/auth.js";
import {
  getCementBrandDetail,
  getMergedCementBrands
} from "../modules/cement/cement.store.js";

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

describe("Cement Catalog & Validation", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns all 14 Tier-1 & TS/AP Regional cement brands and filters by stage & tier", async () => {
    const allBrands = await getMergedCementBrands();
    expect(allBrands.length).toBeGreaterThanOrEqual(CEMENT_MASTER_BRANDS.length);

    const tier1 = await getMergedCementBrands({ tier: "tier1" });
    expect(tier1.length).toBeGreaterThanOrEqual(6);
    expect(tier1.every((b) => b.tier === "tier1")).toBe(true);

    const waterproof = await getMergedCementBrands({ stage: "waterproof" });
    expect(waterproof.length).toBeGreaterThanOrEqual(10);
  });

  it("fetches brand detail by slug and returns null for unknown slug", async () => {
    const detail = await getCementBrandDetail("maha-cement");
    expect(detail).not.toBeNull();
    expect(detail!.brand.name).toBe("Maha Cement");
    expect(detail!.brand.variants.some((v) => v.grade === "OPC 53")).toBe(true);
    expect(detail!.brand.variants.some((v) => v.grade === "PPC")).toBe(true);

    const missing = await getCementBrandDetail("nonexistent-cement-brand");
    expect(missing).toBeNull();
  });

  it("validates seller Cement listing payload with Zod", () => {
    const valid = sellerCementListingSchema.safeParse({
      brandSlug: "ultratech-cement",
      brandName: "UltraTech Cement",
      tier: "tier1",
      baseBagPriceInr: 345,
      gstIncluded: true,
      gstPercent: 28,
      moqBags: 10,
      batchDate: "2026-11-28",
      unloadingMode: "extra",
      unloadingChargePerBagInr: 3,
      upperFloorExtraPerBagInr: 4,
      deliveryRadiusKm: 35,
      bulkSlabs: [
        { minBags: 50, maxBags: 199, discountPerBagInr: 12, label: "50–199 Bags" },
        { minBags: 200, maxBags: null, discountPerBagInr: 22, label: "200+ Bags" }
      ],
      variants: [
        {
          grade: "OPC 53",
          name: "OPC 53 Grade (50 kg)",
          isCode: "IS 269",
          bestFor: "RCC Slabs & Columns",
          stageTags: ["rcc"],
          basePricePerBagInr: 345,
          laminatedExtraPerBagInr: 8,
          packagingSupport: "both",
          defaultPackaging: "hdpe",
          stockBags: 500,
          minOrderBags: 1,
          isActive: true
        }
      ]
    });
    expect(valid.success).toBe(true);
  });

  it("enforces multi-grade Cement pricing, laminated surcharge, bulk slabs, MOQ & upper-floor unloading in POST /api/v1/orders", async () => {
    const buyer = {
      id: "buyer-cem-1",
      name: "Lakshmi Builders",
      mobile: "9848000022",
      email: "lakshmi.cem@test.local",
      roles: [Role.CUSTOMER],
      isActive: true
    };
    const token = signAccessToken({ id: buyer.id, email: buyer.email, roles: buyer.roles });
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(buyer as any);

    const cementMeta = {
      _kind: "cement",
      brand_slug: "ultratech-cement",
      brand_name: "UltraTech Cement",
      tier: "tier1",
      base_bag_price_inr: 350,
      gst_included: true,
      gst_percent: 28,
      moq_bags: 20,
      batch_date: "2026-11-25",
      is_fresh_stock: true,
      unloading: { mode: "extra", charge_per_bag_inr: 3, upper_floor_extra_per_bag_inr: 4 },
      bulk_slabs: [{ min_bags: 50, max_bags: 199, discount_per_bag_inr: 10, label: "50–199 Bags" }],
      variants: [
        {
          id: "var-cem-opc",
          grade: "OPC 53",
          name: "OPC 53 Grade (50 kg)",
          is_code: "IS 269",
          best_for: "RCC Slabs",
          stage_tags: ["rcc"],
          base_price_per_bag_inr: 350,
          laminated_extra_per_bag_inr: 10,
          packaging_support: "both",
          default_packaging: "hdpe",
          stock_bags: 300,
          min_order_bags: 1,
          is_active: true
        },
        {
          id: "var-cem-ppc",
          grade: "PPC",
          name: "PPC – Portland Pozzolana (50 kg)",
          is_code: "IS 1489",
          best_for: "Brickwork",
          stage_tags: ["brickwork"],
          base_price_per_bag_inr: 330,
          laminated_extra_per_bag_inr: 10,
          packaging_support: "both",
          default_packaging: "hdpe",
          stock_bags: 300,
          min_order_bags: 1,
          is_active: true
        }
      ]
    };

    const spCement = {
      id: "sp-cem-1",
      storeId: "store-cem-1",
      productId: "prod-cem-1",
      sku: "CEM-UT-1",
      priceMinor: 35000,
      isActive: true,
      stockQuantity: 600,
      minOrderQuantity: 20,
      product: {
        id: "prod-cem-1",
        name: "UltraTech Cement (50 kg Bags)",
        unit: "Bag (50kg)",
        category: { slug: "cement", name: "Cement" },
        images: [],
        variants: [],
        tmtMetadata: cementMeta
      },
      store: {
        id: "store-cem-1",
        name: "Sri Sai Cement Depot",
        phone: "9848000023",
        isActive: true,
        sellerProfile: { sellerId: "SEA00022", verificationStatus: "APPROVED", user: { mobile: "9848000023" } }
      }
    };

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([spCement] as any);
    const address = {
      contactName: "Lakshmi Builders",
      mobile: "9848000022",
      line1: "Plot 12, Jubilee Hills",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500033"
    };

    // Multi-grade combined 60 bags -> unlocks 50-bag slab (-₹10/bag):
    // 40 OPC HDPE: 40 * (350 - 10) = 13,600
    // 20 PPC Laminated (+10): 20 * (330 + 10 - 10) = 6,600
    // Subtotal = 20,200 INR = 2,020,000 paise
    // Unloading 60 bags @ (3 ground + 2 * 4 upper floor 2) = 60 * 11 = 660 INR = 66,000 paise
    // Delivery = 0 (> 5,000), Protect = 4,900 -> Total = 2,090,900 paise
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (fn: any) =>
      fn({
        address: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: "addr-c1" }) },
        storeProduct: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        inventoryMovement: { create: vi.fn().mockResolvedValue({ id: "inv-c1" }) },
        productVariant: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        order: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
        cart: { findUnique: vi.fn().mockResolvedValue(null) },
        cartItem: { deleteMany: vi.fn() }
      })) as any);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-c1" } as any);

    const okRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: address,
        items: [
          {
            storeProductId: "sp-cem-1",
            variantId: "var-cem-opc",
            packaging: "hdpe",
            unloadingFloor: "upper",
            upperFloorNumber: 2,
            productName: "UltraTech OPC 53",
            quantity: 40,
            priceMinor: 100
          },
          {
            storeProductId: "sp-cem-1",
            variantId: "var-cem-ppc",
            packaging: "laminated",
            unloadingFloor: "upper",
            upperFloorNumber: 2,
            productName: "UltraTech PPC",
            quantity: 20,
            priceMinor: 100
          }
        ]
      }
    });

    expect(okRes.status).toBe(201);
    const ord = okRes.body.data.order;
    expect(ord.subtotalMinor).toBe(2020000);
    expect(ord.unloadingChargeMinor).toBe(66000);
    expect(ord.deliveryChargeMinor).toBe(0);
    expect(ord.protectFeeMinor).toBe(4900);
    expect(ord.totalMinor).toBe(2090900);
  });
});
