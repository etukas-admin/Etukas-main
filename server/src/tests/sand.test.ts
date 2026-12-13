import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role, VerificationStatus } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("Sand & Aggregates + River Sand Logistics API", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockPartnerAuth() {
    const sellerUser = {
      id: "seller-sand-user-1",
      name: "Godavari Crusher & Fleet",
      email: "sand.partner@test.local",
      mobile: "9848001122",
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
      id: "prof-sand-1",
      sellerId: "SEASAND01",
      userId: sellerUser.id,
      businessName: "Godavari Crushers & Logistics",
      contactPerson: "Raju",
      verificationStatus: VerificationStatus.APPROVED,
      user: { name: sellerUser.name, email: sellerUser.email, mobile: sellerUser.mobile },
      stores: [
        {
          id: "store-sand-1",
          sellerProfileId: "prof-sand-1",
          name: "Godavari Crusher Yard",
          city: "Rajahmundry",
          state: "Andhra Pradesh",
          postalCode: "533101",
          latitude: 17.0005,
          longitude: 81.804,
          serviceRadiusKm: 40,
          isActive: true
        }
      ]
    } as any);
    return token;
  }

  it("creates M-Sand listing via POST /api/v1/seller/sand-products with structured sandAttributes", async () => {
    const token = mockPartnerAuth();

    vi.spyOn(prisma.category, "upsert").mockResolvedValue({
      id: "cat-sand",
      name: "Sand & Aggregates",
      slug: "sand-aggregates",
      icon: "Mountain",
      isActive: true
    } as any);

    const createSpy = vi.spyOn(prisma.storeProduct, "create").mockImplementation((async (args: any) => ({
      id: "sp-msand-1",
      storeId: "store-sand-1",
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
        id: "store-sand-1",
        name: "Godavari Crusher Yard",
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
        sandAttributes: args.data.product.create.sandAttributes,
        category: { id: "cat-sand", slug: "sand-aggregates", name: "Sand & Aggregates" },
        images: []
      }
    })) as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/sand-products",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        sandCategory: "m_sand_concrete",
        washingGrade: "double_washed",
        pricingUnit: "per_tonne",
        basePriceInr: 1150,
        vehicleLoads: {
          tractor_3_5t: { enabled: true, priceInr: 4500 },
          tipper_10t: { enabled: true, priceInr: 11500 },
          lorry_18t: { enabled: true, priceInr: 19800 }
        },
        transportChargeMode: "extra_per_km",
        transportRatePerKmInr: 45,
        deliveryRadiusKm: 50,
        moqValue: 5,
        moqUnit: "Tonnes",
        inStock: true
      }
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(createSpy).toHaveBeenCalledTimes(1);
    const createdMeta = res.body.data.product.sandMetadata;
    expect(createdMeta.sand_category).toBe("m_sand_concrete");
    expect(createdMeta.washing_grade).toBe("double_washed");
    expect(createdMeta.quality_badge).toContain("Double Washed");
    expect(createdMeta.vehicle_load_pricing.tipper_10t.price_inr).toBe(11500);
    expect(createdMeta.transport_rate_per_km_inr).toBe(45);
    expect(createdMeta.delivery_radius_km).toBe(50);
  });

  it("validates mandatory RC & Mines Reg ID in Form B and lists River Sand partners with Sand Cost = ₹0", async () => {
    const token = mockPartnerAuth();

    // Missing RC and Mines Registration ID should fail validation
    const invalidRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/river-sand-services",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        operatingStockyards: ["Rajahmundry"],
        stockyardState: "AP",
        vehicleType: "tipper_10t",
        vehicleCapacityTonnes: 10,
        vehicleRcNumber: "",
        minesRegistrationId: "",
        baseLoadingChargeInr: 1200,
        perKmTransportRateInr: 65,
        serviceableDistricts: ["East Godavari"]
      }
    });
    expect(invalidRes.status).toBe(400);

    const mockCreatedPartner = {
      id: "rs-partner-db-1",
      sellerProfileId: "prof-sand-1",
      storeId: "store-sand-1",
      operatingStockyards: ["Rajahmundry", "Dowleswaram"],
      stockyardState: "AP",
      vehicleType: "tipper_10t",
      vehicleCapacityTonnes: 10,
      vehicleRcNumber: "AP05TX9988",
      minesRegistrationId: "APMINES-EG-7712",
      hasActiveGps: true,
      baseLoadingChargeInr: 1200,
      perKmTransportRateInr: 65,
      serviceableState: "Andhra Pradesh",
      serviceableDistricts: ["East Godavari", "Kakinada"],
      serviceableMandals: ["Kadiyam", "Rajanagaram"],
      supportsAssistedBooking: true,
      isActive: true,
      store: {
        id: "store-sand-1",
        name: "Godavari Crusher Yard",
        city: "Rajahmundry",
        state: "Andhra Pradesh",
        latitude: 17.0005,
        longitude: 81.804
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    vi.spyOn(prisma.riverSandTransportPartner, "create").mockResolvedValue(
      mockCreatedPartner as any
    );

    const validRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller/river-sand-services",
      headers: { Authorization: `Bearer ${token}` },
      body: {
        operatingStockyards: ["Rajahmundry", "Dowleswaram"],
        stockyardState: "AP",
        vehicleType: "tipper_10t",
        vehicleCapacityTonnes: 10,
        vehicleRcNumber: "ap05tx9988",
        minesRegistrationId: "apmines-eg-7712",
        hasActiveGps: true,
        baseLoadingChargeInr: 1200,
        perKmTransportRateInr: 65,
        serviceableDistricts: ["East Godavari", "Kakinada"],
        serviceableMandals: ["Kadiyam", "Rajanagaram"],
        supportsAssistedBooking: true,
        isActive: true
      }
    });
    expect(validRes.status).toBe(201);
    expect(validRes.body.data.vehicleRcNumber).toBe("AP05TX9988");

    // Public River Sand partners listing
    vi.spyOn(prisma.riverSandTransportPartner, "findMany").mockResolvedValue([
      mockCreatedPartner
    ] as any);

    const publicRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/sand/river-partners?district=Kakinada&latitude=16.9891&longitude=82.2475"
    });
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(publicRes.body.data[0].estimatedCharges.sandCostInr).toBe(0);
    expect(publicRes.body.data[0].estimatedCharges.totalServiceChargeInr).toBeGreaterThan(0);
  });

  it("blocks inter-state river sand delivery (Telangana PIN 500032 from AP stockyard) via geo-fencing guardrail", async () => {
    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/river-bookings",
      body: {
        customerName: "Srinivas Rao",
        customerPhone: "9848009911",
        sandType: "godavari_coarse_concrete",
        vehicleType: "tipper_10t",
        pickupStockyard: "Rajahmundry",
        pickupState: "AP",
        deliveryAddress: "Gachibowli Circle, Hyderabad",
        deliveryCity: "Hyderabad",
        deliveryState: "Telangana",
        deliveryPin: "500032",
        govtOrderId: "APSAND-2026-10001",
        isAssistedBooking: false
      }
    });

    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe("GEO_FENCE_BLOCKED");
  });

  it("creates compliant River Sand booking (Govt Order ID & Assisted 12 PM Slot) with Sand Cost = ₹0 and compliant invoice", async () => {
    vi.spyOn(prisma.riverSandBooking, "create").mockImplementation((async (args: any) => ({
      id: "rs-booking-1",
      ...args.data,
      partner: null,
      createdAt: new Date(),
      updatedAt: new Date()
    })) as any);

    // Flow 1: Existing Govt Order ID -> AP PIN 533462
    const govtOrderRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/river-bookings",
      body: {
        customerName: "Venkat Reddy",
        customerPhone: "9848004455",
        sandType: "godavari_coarse_concrete",
        vehicleType: "tipper_10t",
        pickupStockyard: "Rajahmundry",
        deliveryAddress: "Karapa Village, Kakinada Rural",
        deliveryCity: "Kakinada",
        deliveryState: "Andhra Pradesh",
        deliveryPin: "533462",
        estimatedDistanceKm: 42,
        govtOrderId: "APSAND-2026-88412",
        isAssistedBooking: false
      }
    });

    expect(govtOrderRes.status).toBe(201);
    const booking = govtOrderRes.body.data;
    expect(booking.sandCostInr).toBe(0);
    expect(booking.status).toBe("CONFIRMED");
    expect(booking.invoiceSummary.sandCostInr).toBe(0);
    expect(booking.invoiceSummary.documentTitle).toBe(
      "River Sand Loading & Transport Service Summary"
    );
    const serialized = JSON.stringify(booking.invoiceSummary);
    expect(serialized).toContain("Sand Cost (AP Govt Free Sand)");
    expect(serialized).toContain("Loading & Transport Service Charges");
    expect(serialized).not.toContain("Sale of River Sand");

    // Flow 2: Assisted 12 PM Slot -> AP PIN 533001
    const assistedRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/river-bookings",
      body: {
        customerName: "Lakshmi Narayana",
        customerPhone: "9848007788",
        sandType: "godavari_fine_plastering",
        vehicleType: "lorry_18t",
        pickupStockyard: "Ravulapalem",
        deliveryAddress: "Jagannaickpur, Kakinada",
        deliveryCity: "Kakinada",
        deliveryState: "Andhra Pradesh",
        deliveryPin: "533001",
        isAssistedBooking: true
      }
    });

    expect(assistedRes.status).toBe(201);
    expect(assistedRes.body.data.isAssistedBooking).toBe(true);
    expect(assistedRes.body.data.status).toBe("PENDING_ASSISTANCE");
    expect(assistedRes.body.data.sandCostInr).toBe(0);
  });

  it("captures Smart Empty State callback leads without CSRF or auth cookies via POST /api/v1/sand/callbacks", async () => {
    vi.spyOn(prisma.sandCallbackRequest, "create").mockImplementation((async (args: any) => ({
      id: "cb-lead-1",
      customerId: null,
      customerName: args.data.customerName,
      phone: args.data.phone,
      locationLabel: args.data.locationLabel,
      city: args.data.city,
      district: args.data.district,
      state: args.data.state,
      postalCode: args.data.postalCode,
      sandTab: args.data.sandTab,
      sandType: args.data.sandType,
      preferredVehicle: args.data.preferredVehicle,
      notes: args.data.notes,
      status: "NEW",
      createdAt: new Date()
    })) as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/callbacks",
      body: {
        customerName: "Prasad Civil Works",
        phone: "9848012345",
        locationLabel: "Anakapalli (25km)",
        city: "Anakapalli",
        state: "Andhra Pradesh",
        postalCode: "531001",
        sandTab: "m_sand",
        sandType: "M-Sand (Concrete)",
        preferredVehicle: "6-Tyre Tipper (10T)"
      }
    });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.phone).toBe("9848012345");
    expect(res.body.data.status).toBe("NEW");
  });

  it("resolves state-specific policy via GET /api/v1/sand/policy and enforces Telangana TGMDC & PIN geo-fencing", async () => {
    const tsPolicyRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/sand/policy?state=Telangana&postalCode=500032"
    });
    expect(tsPolicyRes.status).toBe(200);
    expect(tsPolicyRes.body.data.stateCode).toBe("TS");
    expect(tsPolicyRes.body.data.policyModel).toBe("STATE_MONOPOLY_PORTAL");
    expect(tsPolicyRes.body.data.requiresAis140GpsAndHsrp).toBe(true);
    expect(tsPolicyRes.body.data.portalName).toContain("SSMMS");

    const apPolicyRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/sand/policy?postalCode=533462"
    });
    expect(apPolicyRes.status).toBe(200);
    expect(apPolicyRes.body.data.stateCode).toBe("AP");
    expect(apPolicyRes.body.data.isRiverSandFree).toBe(true);

    // Block AP PIN 533462 when picking up from Telangana stockyard
    const blockedApFromTs = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/river-bookings",
      body: {
        customerName: "Ramesh Goud",
        customerPhone: "9848022334",
        sandType: "tgmdc_sand_bazaar_graded",
        vehicleType: "tipper_10t",
        pickupStockyard: "Hyderabad Sand Bazaar",
        pickupState: "TS",
        deliveryAddress: "Karapa Village, Kakinada",
        deliveryState: "Andhra Pradesh",
        deliveryPin: "533462",
        govtOrderId: "TGMDC-SSMMS-2026-4411",
        isAssistedBooking: false
      }
    });
    expect(blockedApFromTs.status).toBe(400);
    expect(blockedApFromTs.body.error.code).toBe("GEO_FENCE_BLOCKED");

    // Allow TS PIN 500032 from Telangana Sand Bazaar and emit TGMDC invoice
    vi.spyOn(prisma.riverSandBooking, "create").mockImplementation((async (args: any) => ({
      id: "rs-ts-booking-1",
      ...args.data,
      partner: null,
      createdAt: new Date(),
      updatedAt: new Date()
    })) as any);

    const validTsBooking = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/sand/river-bookings",
      body: {
        customerName: "Ramesh Goud",
        customerPhone: "9848022334",
        sandType: "tgmdc_sand_bazaar_graded",
        vehicleType: "tipper_10t",
        pickupStockyard: "Hyderabad Sand Bazaar",
        pickupState: "TS",
        deliveryAddress: "Gachibowli, Hyderabad",
        deliveryCity: "Hyderabad",
        deliveryState: "Telangana",
        deliveryPin: "500032",
        govtOrderId: "TGMDC-SSMMS-2026-4411",
        isAssistedBooking: false
      }
    });
    expect(validTsBooking.status).toBe(201);
    expect(validTsBooking.body.data.pickupState).toBe("TS");
    expect(validTsBooking.body.data.sandCostInr).toBe(0);
    expect(validTsBooking.body.data.invoiceSummary.lineItems[0].label).toContain(
      "TGMDC / SSMMS Portal"
    );
  });
});
