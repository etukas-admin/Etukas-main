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

describe("Crushed Stone / Aggregates API", () => {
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

  function mockPartnerAuth(profileOverrides: Record<string, unknown> = {}) {
    const sellerUser = {
      id: "seller-agg-user-1",
      name: "Sri Lakshmi Stone Crusher",
      email: "crusher.partner@test.local",
      mobile: "9848002233",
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
      id: "prof-agg-1",
      sellerId: "SEACRU01",
      userId: sellerUser.id,
      businessName: "Sri Lakshmi Stone Crusher & MDL Yard",
      contactPerson: "Suresh",
      gstin: null,
      crusherOrMdlLicense: null,
      verificationStatus: VerificationStatus.APPROVED,
      user: { name: sellerUser.name, email: sellerUser.email, mobile: sellerUser.mobile },
      stores: [
        {
          id: "store-agg-1",
          sellerProfileId: "prof-agg-1",
          name: "Sri Lakshmi Stone Crusher",
          city: "Rajahmundry",
          state: "Andhra Pradesh",
          postalCode: "533101",
          latitude: 17.0005,
          longitude: 81.804,
          serviceRadiusKm: 40,
          isActive: true
        }
      ],
      ...profileOverrides
    } as any);
    return token;
  }

  it("creates Crushed Stone listing via POST /api/v1/seller/aggregate-products and persists GSTIN + MDL license to partner profile", async () => {
    const token = mockPartnerAuth();
    const profileUpdateSpy = vi.spyOn(prisma.sellerProfile, "update").mockResolvedValue({} as any);

    vi.spyOn(prisma.category, "upsert").mockResolvedValue({
      id: "cat-agg",
      name: "Stone / Aggregate",
      slug: "stones-aggregates",
      icon: "Mountain",
      isActive: true
    } as any);

    vi.spyOn(prisma.storeProduct, "create").mockImplementation((async (args: any) => ({
      id: "sp-agg-1",
      storeId: "store-agg-1",
      productId: args.data.product.create.id,
      sku: args.data.sku,
      priceMinor: args.data.priceMinor,
      discountMinor: 0,
      stockQuantity: args.data.stockQuantity,
      minOrderQuantity: args.data.minOrderQuantity,
      deliveryEta: args.data.deliveryEta,
      deliveryRadiusKm: args.data.deliveryRadiusKm,
      isActive: args.data.isActive,
      store: {
        id: "store-agg-1",
        name: "Sri Lakshmi Stone Crusher",
        city: "Rajahmundry",
        state: "Andhra Pradesh",
        serviceRadiusKm: 40
      },
      product: {
        id: args.data.product.create.id,
        name: args.data.product.create.name,
        description: args.data.product.create.description,
        unit: args.data.product.create.unit,
        tmtMetadata: args.data.product.create.tmtMetadata,
        aggregateSize: args.data.product.create.aggregateSize,
        crushingType: args.data.product.create.crushingType,
        pricingUnit: args.data.product.create.pricingUnit,
        vehicleLoadPricing: args.data.product.create.vehicleLoadPricing,
        transitPassIncluded: args.data.product.create.transitPassIncluded,
        aggregateAttributes: args.data.product.create.aggregateAttributes,
        category: { id: "cat-agg", slug: "stones-aggregates", name: "Stone / Aggregate" },
        images: []
      }
    })) as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/aggregate-products",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        aggregateSize: "20mm",
        crushingType: "vsi_cubical",
        is383Compliant: true,
        pricingUnit: "tonne",
        basePriceInr: 950,
        vehicleLoads: {
          tractor_3_5t: { enabled: true, priceInr: 4200 },
          tipper_10t: { enabled: true, priceInr: 11500 },
          lorry_18t: { enabled: true, priceInr: 19800 }
        },
        transportChargeMode: "included",
        deliveryRadiusKm: 35,
        moqValue: 5,
        moqUnit: "Tonnes",
        gstin: "37aabcu9603r1zm",
        crusherOrMdlLicense: "mdl-ap-2026-8841",
        transitPassIncluded: true,
        inStock: true
      }
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.product.aggregateMetadata.aggregate_size).toBe("20mm");
    expect(res.body.data.product.aggregateMetadata.size_badge).toBe("20 mm");
    expect(res.body.data.product.aggregateMetadata.quality_badges).toContain("VSI Cubical");
    expect(res.body.data.product.aggregateMetadata.quality_badges).toContain("IS 383:2016");
    expect(res.body.data.product.aggregateMetadata.transit_pass_included).toBe(true);
    expect(profileUpdateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "prof-agg-1" },
        data: {
          gstin: "37AABCU9603R1ZM",
          crusherOrMdlLicense: "MDL-AP-2026-8841"
        }
      })
    );
  });

  it("allows local sellers to list without GSTIN/MDL while rejecting malformed GSTIN or MDL inputs", async () => {
    const token = mockPartnerAuth();

    vi.spyOn(prisma.category, "upsert").mockResolvedValue({
      id: "cat-agg",
      name: "Stone / Aggregate",
      slug: "stones-aggregates",
      icon: "Mountain",
      isActive: true
    } as any);

    vi.spyOn(prisma.storeProduct, "create").mockImplementation((async (args: any) => ({
      id: "sp-agg-local-1",
      storeId: "store-agg-1",
      productId: args.data.product.create.id,
      sku: args.data.sku,
      priceMinor: args.data.priceMinor,
      discountMinor: 0,
      stockQuantity: args.data.stockQuantity,
      minOrderQuantity: args.data.minOrderQuantity,
      deliveryEta: args.data.deliveryEta,
      deliveryRadiusKm: args.data.deliveryRadiusKm,
      isActive: args.data.isActive,
      store: {
        id: "store-agg-1",
        name: "Sri Lakshmi Stone Crusher",
        city: "Rajahmundry",
        state: "Andhra Pradesh",
        serviceRadiusKm: 40
      },
      product: {
        id: args.data.product.create.id,
        name: args.data.product.create.name,
        description: args.data.product.create.description,
        unit: args.data.product.create.unit,
        tmtMetadata: args.data.product.create.tmtMetadata,
        aggregateSize: args.data.product.create.aggregateSize,
        crushingType: args.data.product.create.crushingType,
        pricingUnit: args.data.product.create.pricingUnit,
        vehicleLoadPricing: args.data.product.create.vehicleLoadPricing,
        transitPassIncluded: args.data.product.create.transitPassIncluded,
        aggregateAttributes: args.data.product.create.aggregateAttributes,
        category: { id: "cat-agg", slug: "stones-aggregates", name: "Stone / Aggregate" },
        images: []
      }
    })) as any);

    const localYardRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/aggregate-products",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        aggregateSize: "20mm",
        crushingType: "vsi_cubical",
        is383Compliant: true,
        pricingUnit: "tonne",
        basePriceInr: 900,
        inStock: true
      }
    });
    expect(localYardRes.status).toBe(201);
    expect(localYardRes.body.data.product.aggregateMetadata.gstin).toBeNull();

    const badGstinRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/aggregate-products",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        aggregateSize: "20mm",
        crushingType: "vsi_cubical",
        is383Compliant: true,
        pricingUnit: "tonne",
        basePriceInr: 950,
        gstin: "123",
        inStock: true
      }
    });
    expect(badGstinRes.status).toBe(400);
    expect(badGstinRes.body.error.code).toBe("INVALID_GSTIN");

    const badMdlRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/aggregate-products",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        aggregateSize: "20mm",
        crushingType: "vsi_cubical",
        is383Compliant: true,
        pricingUnit: "tonne",
        basePriceInr: 950,
        crusherOrMdlLicense: "AB",
        inStock: true
      }
    });
    expect(badMdlRes.status).toBe(400);
    expect(badMdlRes.body.error.code).toBe("INVALID_MDL_LICENSE");
  });

  it("updates aggregate listing via PATCH /api/v1/seller/aggregate-products/:listingId", async () => {
    const token = mockPartnerAuth({
      gstin: "37AABCU9603R1ZM",
      crusherOrMdlLicense: "MDL-AP-2026-8841"
    });

    vi.spyOn(prisma.storeProduct, "findFirst").mockResolvedValue({
      id: "sp-agg-1",
      storeId: "store-agg-1",
      productId: "prod-agg-1",
      deliveryRadiusKm: 35,
      store: {
        id: "store-agg-1",
        name: "Sri Lakshmi Stone Crusher",
        city: "Rajahmundry",
        state: "Andhra Pradesh",
        serviceRadiusKm: 40
      },
      product: { id: "prod-agg-1", images: [] }
    } as any);

    vi.spyOn(prisma.product, "update").mockResolvedValue({} as any);
    vi.spyOn(prisma.storeProduct, "update").mockImplementation((async (args: any) => ({
      id: "sp-agg-1",
      storeId: "store-agg-1",
      productId: "prod-agg-1",
      sku: "AGG-12MM-1",
      priceMinor: args.data.priceMinor,
      discountMinor: 0,
      stockQuantity: args.data.stockQuantity,
      minOrderQuantity: args.data.minOrderQuantity,
      deliveryEta: args.data.deliveryEta,
      deliveryRadiusKm: args.data.deliveryRadiusKm,
      isActive: args.data.isActive,
      store: {
        id: "store-agg-1",
        name: "Sri Lakshmi Stone Crusher",
        city: "Rajahmundry",
        state: "Andhra Pradesh",
        serviceRadiusKm: 40
      },
      product: {
        id: "prod-agg-1",
        name: "Crushed Stone 12 mm - Baby Chips",
        description: "Washed / Dust-Free • IS 383:2016",
        unit: "Tonne",
        aggregateSize: "12mm",
        crushingType: "washed",
        pricingUnit: "tonne",
        vehicleLoadPricing: {
          tipper_10t: { enabled: true, price_inr: 12200, capacity_tonnes: 10, label: "6-Tyre Tipper (10T)" }
        },
        transitPassIncluded: true,
        aggregateAttributes: {
          _kind: "aggregates",
          aggregate_size: "12mm",
          size_badge: "12 mm",
          crushing_type: "washed",
          is_383_compliant: true,
          quality_badges: ["Washed / Dust-Free", "IS 383:2016", "Low Dust"],
          pricing_unit: "tonne",
          base_price_inr: 1020,
          vehicle_load_pricing: {
            tipper_10t: { enabled: true, price_inr: 12200, capacity_tonnes: 10, label: "6-Tyre Tipper (10T)" }
          },
          transport_charge_mode: "included",
          transport_rate_per_km_inr: 0,
          delivery_radius_km: 45,
          moq_value: 5,
          moq_unit: "Tonnes",
          transit_pass_included: true,
          crusher_or_mdl_license: "MDL-AP-2026-8841",
          gstin: "37AABCU9603R1ZM",
          in_stock: true
        },
        category: { id: "cat-agg", slug: "stones-aggregates", name: "Stone / Aggregate" },
        images: []
      }
    })) as any);

    const patchRes = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/seller/aggregate-products/sp-agg-1",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        aggregateSize: "12mm",
        crushingType: "washed",
        is383Compliant: true,
        pricingUnit: "tonne",
        basePriceInr: 1020,
        vehicleLoads: {
          tipper_10t: { enabled: true, priceInr: 12200 }
        },
        transportChargeMode: "included",
        deliveryRadiusKm: 45,
        moqValue: 5,
        moqUnit: "Tonnes",
        transitPassIncluded: true,
        inStock: true
      }
    });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.product.aggregateMetadata.aggregate_size).toBe("12mm");
    expect(patchRes.body.data.product.aggregateMetadata.size_badge).toBe("12 mm");
  });

  it("filters GET /api/v1/products?category=stones-aggregates by aggregateSize & vehicleLoad and attaches compliance & sand cross-sell", async () => {
    const listing20mm = {
      id: "sp-agg-20",
      storeId: "store-agg-1",
      productId: "prod-20",
      sku: "AGG-20MM",
      priceMinor: 95000,
      discountMinor: 0,
      stockQuantity: 1000,
      minOrderQuantity: 5,
      deliveryEta: "Same Day",
      deliveryRadiusKm: 40,
      isActive: true,
      updatedAt: new Date(),
      store: {
        id: "store-agg-1",
        name: "Sri Lakshmi Stone Crusher",
        city: "Rajahmundry",
        state: "Andhra Pradesh",
        latitude: 17.0005,
        longitude: 81.804,
        serviceRadiusKm: 40,
        sellerProfile: {
          verificationStatus: "APPROVED",
          gstin: "37AABCU9603R1ZM",
          crusherOrMdlLicense: "MDL-AP-2026-8841"
        }
      },
      product: {
        id: "prod-20",
        name: "20 mm VSI Cubical Metal",
        description: "IS 383:2016 RCC Aggregate",
        unit: "Tonne",
        aggregateSize: "20mm",
        crushingType: "vsi_cubical",
        pricingUnit: "tonne",
        vehicleLoadPricing: {
          tipper_10t: { enabled: true, price_inr: 11500, capacity_tonnes: 10, label: "6-Tyre Tipper (10T)" }
        },
        transitPassIncluded: true,
        aggregateAttributes: {
          _kind: "aggregates",
          aggregate_size: "20mm",
          size_badge: "20 mm",
          crushing_type: "vsi_cubical",
          is_383_compliant: true,
          quality_badges: ["VSI Cubical", "IS 383:2016", "Low Dust"],
          pricing_unit: "tonne",
          base_price_inr: 950,
          vehicle_load_pricing: {
            tipper_10t: { enabled: true, price_inr: 11500, capacity_tonnes: 10, label: "6-Tyre Tipper (10T)" }
          },
          transport_charge_mode: "included",
          transport_rate_per_km_inr: 0,
          delivery_radius_km: 40,
          moq_value: 5,
          moq_unit: "Tonnes",
          transit_pass_included: true,
          crusher_or_mdl_license: "MDL-AP-2026-8841",
          gstin: "37AABCU9603R1ZM",
          in_stock: true
        },
        category: { id: "cat-agg", slug: "stones-aggregates", name: "Stone / Aggregate" },
        images: []
      }
    };

    const listing40mm = {
      ...listing20mm,
      id: "sp-agg-40",
      storeId: "store-agg-2",
      productId: "prod-40",
      product: {
        ...listing20mm.product,
        id: "prod-40",
        name: "40 mm Foundation Metal",
        aggregateSize: "40mm",
        aggregateAttributes: {
          ...listing20mm.product.aggregateAttributes,
          aggregate_size: "40mm",
          size_badge: "40 mm",
          vehicle_load_pricing: {
            tractor_3_5t: { enabled: true, price_inr: 4100, capacity_tonnes: 3.5, label: "Tractor (3.5T)" }
          }
        }
      }
    };

    vi.spyOn(prisma.storeProduct, "findMany")
      .mockResolvedValueOnce([listing20mm, listing40mm] as any)
      .mockResolvedValueOnce([{ storeId: "store-agg-1" }] as any);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/products?category=stones-aggregates&aggregateSize=20mm&vehicleLoad=tipper_10t&latitude=17.0005&longitude=81.804"
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe("sp-agg-20");
    expect(res.body.data[0].sellerCompliance.verifiedCrusherOrMdl).toBe(true);
    expect(res.body.data[0].alsoSuppliesSand).toBe(true);
  });

  it("captures Smart Empty State callback leads via POST /api/v1/sand/callbacks with sandTab=crushed_stone", async () => {
    vi.spyOn(prisma.sandCallbackRequest, "create").mockImplementation((async (args: any) => ({
      id: "agg-cb-1",
      ...args.data,
      status: "NEW",
      createdAt: new Date(),
      updatedAt: new Date()
    })) as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/callbacks",
      body: {
        customerName: "Kiran Kumar",
        phone: "9848001122",
        locationLabel: "Vijayawada, AP",
        city: "Vijayawada",
        state: "Andhra Pradesh",
        postalCode: "520001",
        sandTab: "crushed_stone",
        sandType: "20 mm - Standard RCC",
        preferredVehicle: "6-Tyre Tipper (10T)"
      }
    });

    expect(res.status).toBe(201);
    expect(res.body.data.sandTab).toBe("crushed_stone");
    expect(res.body.data.sandType).toBe("20 mm - Standard RCC");
  });
});
