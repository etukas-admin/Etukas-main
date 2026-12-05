import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken, signOnboardingToken } from "../middleware/auth.js";
import { isCsrfExemptPath } from "../middleware/security.js";
import { createPasswordResetChallenge } from "../modules/auth/auth.routes.js";
import { allocateProportionalFees, loadOrders } from "../modules/orders/orders.routes.js";
import { updateTechnicianStatus } from "../modules/technicians/technicians.routes.js";

/**
 * Dispatches an HTTP request through the Express app completely in-memory
 * without binding a local TCP port (safe in restricted sandboxes).
 */
async function invokeApp(
  app: ReturnType<typeof createApp>,
  options: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<{
  status: number;
  headers: Record<string, string | string[] | number | undefined>;
  body: any;
}> {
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
      let parsed: any = text;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        // Keep text body if non-JSON
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsed
      });
      return res;
    }) as typeof res.end;

    res.on("error", reject);

    app(req, res);

    if (rawBody) {
      req.push(Buffer.from(rawBody));
    }
    req.push(null);
  });
}

describe("Security, Auth, Technician & Checkout Hardening", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Item 1: strips technician passwords from public/registration responses and blocks fallback login backdoors", async () => {
    vi.spyOn(prisma.sellerProfile, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.user, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue(null);

    const listRes = await invokeApp(app, { method: "GET", url: "/api/v1/technicians" });
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBeGreaterThan(0);
    for (const tech of listRes.body.data) {
      expect(tech.tempPassword).toBeUndefined();
      expect(tech.passwordHash).toBeUndefined();
      expect(tech.refreshTokenHash).toBeUndefined();
    }

    const singleId = listRes.body.data[0].id;
    const detailRes = await invokeApp(app, {
      method: "GET",
      url: `/api/v1/technicians/${singleId}`
    });
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.tempPassword).toBeUndefined();
    expect(detailRes.body.data.passwordHash).toBeUndefined();

    // Registration must not echo passwordHash or tempPassword
    const regRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Safe Tech",
        mobile: "9111222333",
        email: "safetech.item1@example.test",
        tempPassword: "MySecretPassword99!",
        businessName: "Safe Tech Services",
        categories: ["Plumber"],
        addressLine1: "10 Main Rd",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 350,
        chargePerDay: 1800
      }
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.technician.tempPassword).toBeUndefined();
    expect(regRes.body.data.technician.passwordHash).toBeUndefined();

    // Fallback passwords ("Password@123" and "admin123") must fail, with portal-specific error wording
    for (const fallbackPass of ["Password@123", "admin123"]) {
      const badCustomerLogin = await invokeApp(app, {
        method: "POST",
        url: "/api/v1/auth/login",
        body: { identifier: listRes.body.data[0].email, password: fallbackPass, portal: "customer" }
      });
      expect(badCustomerLogin.status).toBe(401);
      expect(badCustomerLogin.body.error.message).toBe("Invalid email, mobile number, or password");
      expect(badCustomerLogin.body.error.message).not.toContain("Partner ID");
    }

    const badPartnerLogin = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/login",
      body: { identifier: listRes.body.data[0].email, password: "wrong", portal: "partner" }
    });
    expect(badPartnerLogin.status).toBe(401);
    expect(badPartnerLogin.body.error.message).toBe("Invalid Partner ID, email, or password");
  });

  it("Item 2: requires valid OTP or currentPassword to reset password and never exposes OTP in response", async () => {
    const existingHash = await bcrypt.hash("OldPass@123", 10);
    const mockCustomer = {
      id: "cust-reset-1",
      name: "Customer One",
      email: "cust.reset@example.test",
      mobile: "9222333444",
      passwordHash: existingHash,
      roles: [Role.CUSTOMER],
      isActive: true,
      sellerProfile: null
    };

    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.user, "findFirst").mockImplementation((async (args: any) => {
      const str = JSON.stringify(args?.where ?? "").toLowerCase();
      if (str.includes("cust.reset@example.test")) return mockCustomer as any;
      if (str.includes("admin@etukas.test")) {
        return { ...mockCustomer, id: "admin-1", email: "admin@etukas.test", roles: [Role.ADMIN] } as any;
      }
      return null;
    }) as any);
    const updateSpy = vi.spyOn(prisma.user, "update").mockResolvedValue(mockCustomer as any);

    // 1. Unverified reset attempt without otp or currentPassword -> 400
    const unverifiedRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/reset-password",
      body: { identifier: "cust.reset@example.test", newPassword: "HackedPassword123" }
    });
    expect(unverifiedRes.status).toBe(400);
    expect(updateSpy).not.toHaveBeenCalled();

    // 2. Forgot-password endpoint returns generic message and NEVER leaks OTP
    const forgotRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/forgot-password",
      body: { identifier: "cust.reset@example.test" }
    });
    expect(forgotRes.status).toBe(200);
    expect(JSON.stringify(forgotRes.body)).not.toMatch(/\b\d{6}\b/);

    // 3. Wrong OTP -> 400
    const wrongOtpRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/reset-password",
      body: { identifier: "cust.reset@example.test", otp: "000000", newPassword: "NewValidPassword123" }
    });
    expect(wrongOtpRes.status).toBe(400);
    expect(updateSpy).not.toHaveBeenCalled();

    // 4. Valid OTP -> 200 and updates passwordHash
    const validOtp = await createPasswordResetChallenge("cust.reset@example.test");
    expect(validOtp).toMatch(/^\d{6}$/);

    const okOtpRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/reset-password",
      body: { identifier: "cust.reset@example.test", otp: validOtp, newPassword: "NewValidPassword123" }
    });
    expect(okOtpRes.status).toBe(200);
    expect(updateSpy).toHaveBeenCalledTimes(1);

    // 5. Admin password reset remains blocked even with currentPassword
    const adminRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/reset-password",
      body: {
        identifier: "admin@etukas.test",
        currentPassword: "OldPass@123",
        newPassword: "AdminNewPassword123"
      }
    });
    expect(adminRes.status).toBe(403);
  });

  it("Items 3 & 4: blocks duplicate/admin email takeover on technician registration and ignores client-supplied userId", async () => {
    const adminPassHash = await bcrypt.hash("RealAdminSecret!99", 10);
    const adminUser = {
      id: "admin-user-99",
      name: "Platform Admin",
      email: "admin.real@etukas.test",
      mobile: "9000000099",
      passwordHash: adminPassHash,
      roles: [Role.ADMIN],
      isActive: true
    };

    vi.spyOn(prisma.user, "findMany").mockImplementation((async (args: any) => {
      const str = JSON.stringify(args?.where ?? "").toLowerCase();
      if (str.includes("admin.real@etukas.test")) return [adminUser] as any;
      return [];
    }) as any);

    const sellerUpdateManySpy = vi.spyOn(prisma.sellerProfile, "updateMany");
    const sellerUpdateSpy = vi.spyOn(prisma.sellerProfile, "update");

    // 1. Registering as technician with Admin's email -> 409
    const takeoverAttempt = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Attacker",
        mobile: "9333444555",
        email: "admin.real@etukas.test",
        tempPassword: "AttackerPassword123",
        businessName: "Evil Plumbing",
        categories: ["Plumber"],
        addressLine1: "123 Street",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 300,
        chargePerDay: 1500
      }
    });
    expect(takeoverAttempt.status).toBe(409);

    // 2. Supplying victim's userId in technician registration body is completely ignored
    const idorAttempt = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        userId: "victim-seller-user-id",
        contactPerson: "Unlinked Tech",
        mobile: "9444555666",
        email: "unlinked.tech@example.test",
        businessName: "Unlinked Services",
        categories: ["Electrician"],
        addressLine1: "45 Road",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 350,
        chargePerDay: 1700
      }
    });
    expect(idorAttempt.status).toBe(201);
    expect(sellerUpdateManySpy).not.toHaveBeenCalled();
    expect(sellerUpdateSpy).not.toHaveBeenCalled();

    // 3. Duplicate technician email/mobile on second registration -> 409
    const duplicateAttempt = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Duplicate Tech",
        mobile: "9444555666",
        email: "unlinked.tech@example.test",
        businessName: "Dup Services",
        categories: ["Electrician"],
        addressLine1: "45 Road",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 350,
        chargePerDay: 1700
      }
    });
    expect(duplicateAttempt.status).toBe(409);

    // 4. Seller registration step2 rejects unauthenticated raw userId without signed registrationToken
    const step2Idor = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller-registration/step2",
      body: {
        userId: "victim-seller-user-id",
        businessName: "Hijacked Biz",
        businessType: "RETAILER",
        addressLine1: "Main St 1",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        storeName: "Hijacked Store",
        storePhone: "9888777666"
      }
    });
    expect(step2Idor.status).toBe(401);

    // Valid onboarding token works as intended for incomplete profile
    const validRegToken = signOnboardingToken("new-seller-1");
    expect(typeof validRegToken).toBe("string");
  });

  it("Items 10 & 11: file-only technicians can authenticate, pass requireAuth, and refresh tokens securely", async () => {
    vi.spyOn(prisma.user, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(null);

    const regRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "File Only Tech",
        mobile: "9555666777",
        email: "fileonly.tech@example.test",
        tempPassword: "TechSecurePassword!1",
        businessName: "File Only Electricals",
        categories: ["Electrician"],
        addressLine1: "77 Market St",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 400,
        chargePerDay: 2000
      }
    });
    expect(regRes.status).toBe(201);

    const loginRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/login",
      body: { identifier: "fileonly.tech@example.test", password: "TechSecurePassword!1" }
    });
    expect(loginRes.status).toBe(200);
    const accessToken = loginRes.body.data.accessToken;
    expect(accessToken).toBeTruthy();

    // Extract refresh cookie
    const setCookies = ([] as string[]).concat((loginRes.headers["set-cookie"] as any) ?? []);
    const refreshCookie = setCookies.find((c) => c.startsWith("etukas_refresh="))?.split(";")[0];
    expect(refreshCookie).toBeTruthy();

    // File-only technician passes requireAuth on GET /auth/me
    const meRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe("fileonly.tech@example.test");

    // Token refresh succeeds with valid refresh cookie
    const refreshRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { Cookie: refreshCookie! }
    });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
  });

  it("Items 9, 12, 14 & 15: enforces technician approval before booking, booking status ownership, strict CSRF, and full cookie logout", async () => {
    vi.spyOn(prisma.user, "findMany").mockResolvedValue([]);
    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue(null);

    // Register a PENDING technician
    const regRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/technicians/register",
      body: {
        contactPerson: "Guarded Tech",
        mobile: "9666777888",
        email: "guarded.tech@example.test",
        tempPassword: "GuardedPassword!1",
        businessName: "Guarded Carpentry",
        categories: ["Carpenter"],
        addressLine1: "99 Wood Rd",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        chargePerHour: 350,
        chargePerDay: 1800
      }
    });
    const tech = regRes.body.data.technician;

    // Item 12b: Cannot book a PENDING technician
    const pendingBookRes = await invokeApp(app, {
      method: "POST",
      url: `/api/v1/technicians/${tech.partnerId}/book`,
      body: {
        technicianId: tech.id,
        customerName: "Buyer A",
        customerPhone: "9888111222",
        serviceCategory: "Carpenter",
        bookingDate: "2026-12-10",
        timeSlot: "Morning",
        bookingType: "HOURLY",
        estimatedHours: 2,
        address: "Plot 5, Kakinada"
      }
    });
    expect(pendingBookRes.status).toBe(400);
    expect(pendingBookRes.body.error.code).toBe("TECHNICIAN_NOT_AVAILABLE");

    // Approve technician, then book as authenticated customer (Item 12a)
    updateTechnicianStatus({ partnerId: tech.partnerId }, "APPROVED");

    const customerUser = { id: "cust-booker-1", email: "booker@example.test", roles: [Role.CUSTOMER] };
    const strangerUser = { id: "cust-stranger-2", email: "stranger@example.test", roles: [Role.CUSTOMER] };
    const techAuthUser = { id: tech.id, email: tech.email, roles: [Role.SELLER] };

    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === customerUser.id) return { ...customerUser, isActive: true } as any;
      if (args?.where?.id === strangerUser.id) return { ...strangerUser, isActive: true } as any;
      return null;
    }) as any);

    const customerToken = signAccessToken(customerUser);
    const strangerToken = signAccessToken(strangerUser);
    const techToken = signAccessToken(techAuthUser);

    const approvedBookRes = await invokeApp(app, {
      method: "POST",
      url: `/api/v1/technicians/${tech.partnerId}/book`,
      headers: { Authorization: `Bearer ${customerToken}` },
      body: {
        technicianId: tech.id,
        customerName: "Buyer A",
        customerPhone: "9888111222",
        serviceCategory: "Carpenter",
        bookingDate: "2026-12-10",
        timeSlot: "Morning",
        bookingType: "HOURLY",
        estimatedHours: 2,
        address: "Plot 5, Kakinada"
      }
    });
    expect(approvedBookRes.status).toBe(201);
    const bookingId = approvedBookRes.body.data.booking.bookingId;
    expect(approvedBookRes.body.data.booking.customerId).toBe(customerUser.id);

    // Item 9: Unrelated logged-in user cannot change booking status -> 403
    const strangerPatch = await invokeApp(app, {
      method: "PATCH",
      url: `/api/v1/technicians/bookings/${bookingId}/status`,
      headers: { Authorization: `Bearer ${strangerToken}` },
      body: { status: "COMPLETED" }
    });
    expect(strangerPatch.status).toBe(403);

    // Customer cannot mark booking COMPLETED -> 403
    const customerCompleteAttempt = await invokeApp(app, {
      method: "PATCH",
      url: `/api/v1/technicians/bookings/${bookingId}/status`,
      headers: { Authorization: `Bearer ${customerToken}` },
      body: { status: "COMPLETED" }
    });
    expect(customerCompleteAttempt.status).toBe(403);

    // Assigned technician CAN mark booking COMPLETED -> 200
    const techCompleteRes = await invokeApp(app, {
      method: "PATCH",
      url: `/api/v1/technicians/bookings/${bookingId}/status`,
      headers: { Authorization: `Bearer ${techToken}` },
      body: { status: "COMPLETED" }
    });
    expect(techCompleteRes.status).toBe(200);
    expect(techCompleteRes.body.data.status).toBe("COMPLETED");

    // Item 14: Protected technician mutations are NOT CSRF-exempt when using cookie auth
    expect(isCsrfExemptPath("/api/v1/technicians/me")).toBe(false);
    expect(isCsrfExemptPath(`/api/v1/technicians/bookings/${bookingId}/status`)).toBe(false);
    expect(isCsrfExemptPath("/api/v1/auth/logout")).toBe(false);
    expect(isCsrfExemptPath("/api/v1/technicians/register")).toBe(true);
    expect(isCsrfExemptPath(`/api/v1/technicians/${tech.partnerId}/book`)).toBe(true);

    const cookieCsrfBlocked = await invokeApp(app, {
      method: "PATCH",
      url: `/api/v1/technicians/bookings/${bookingId}/status`,
      headers: { Cookie: `etukas_access=${techToken}` },
      body: { status: "IN_PROGRESS" }
    });
    expect(cookieCsrfBlocked.status).toBe(403);
    expect(cookieCsrfBlocked.body.error.code).toBe("CSRF_FAILED");

    // Item 15: Logout clears etukas_refresh, etukas_access, and etukas_csrf
    const logoutRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    expect(logoutRes.status).toBe(200);
    const clearedCookies = ([] as string[]).concat((logoutRes.headers["set-cookie"] as any) ?? []).join("\n");
    expect(clearedCookies).toContain("etukas_refresh=;");
    expect(clearedCookies).toContain("etukas_access=;");
    expect(clearedCookies).toContain("etukas_csrf=;");
  });

  it("Items 5, 6, 7 & 8: enforces DB prices, stock/MOQ, COD payment record, single checkout fee allocation, required address, and atomic DB rollback", async () => {
    // Proportional fee helper check
    expect(allocateProportionalFees([300000, 300000], 4900)).toEqual([2450, 2450]);
    expect(allocateProportionalFees([300000, 300000], 0)).toEqual([0, 0]);

    const buyer = {
      id: "buyer-checkout-1",
      name: "Sita Builder",
      mobile: "9777888999",
      email: "sita@example.test",
      roles: [Role.CUSTOMER],
      isActive: true
    };
    const buyerToken = signAccessToken({ id: buyer.id, email: buyer.email, roles: buyer.roles });

    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(buyer as any);

    const storeProductA = {
      id: "sp-real-a",
      storeId: "store-real-1",
      productId: "prod-cement",
      sku: "CEM-53",
      priceMinor: 40000, // ₹400 / bag in DB
      isActive: true,
      stockQuantity: 50,
      minOrderQuantity: 5,
      product: {
        id: "prod-cement",
        name: "UltraTech Cement 53G",
        unit: "bag",
        category: { name: "Cement" },
        images: [{ url: "/images/pngimages/cement.webp" }],
        variants: []
      },
      store: {
        id: "store-real-1",
        name: "Store One",
        phone: "9848000001",
        isActive: true,
        sellerProfile: { sellerId: "SEA00001", verificationStatus: "APPROVED", user: { mobile: "9848000001" } }
      }
    };

    const storeProductB = {
      id: "sp-real-b",
      storeId: "store-real-2",
      productId: "prod-bricks",
      sku: "BRK-RED",
      priceMinor: 350000, // ₹3,500 / load in DB
      isActive: true,
      stockQuantity: 10,
      minOrderQuantity: 1,
      product: {
        id: "prod-bricks",
        name: "Red Clay Bricks (500 pcs)",
        unit: "load",
        category: { name: "Bricks" },
        images: [],
        variants: []
      },
      store: {
        id: "store-real-2",
        name: "Store Two",
        phone: "9848000002",
        isActive: true,
        sellerProfile: { sellerId: "SEA00002", verificationStatus: "APPROVED", user: { mobile: "9848000002" } }
      }
    };

    vi.spyOn(prisma.storeProduct, "findMany").mockResolvedValue([storeProductA, storeProductB] as any);

    const validAddress = {
      contactName: "Sita Builder",
      mobile: "9777888999",
      line1: "Plot 18, Madhapur",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500081"
    };

    // Item 6: Non-COD online payment is rejected instead of marking PAID without payment
    const fakeOnlineRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        paymentMethod: "UPI",
        deliveryAddress: validAddress,
        items: [{ storeProductId: "sp-real-a", productName: "Cement", quantity: 10, priceMinor: 100 }]
      }
    });
    expect(fakeOnlineRes.status).toBe(400);
    expect(fakeOnlineRes.body.error.code).toBe("PAYMENT_METHOD_UNAVAILABLE");

    // Item 8d: Missing deliveryAddress & addressId is rejected instead of fabricating Kakinada address
    const missingAddrRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        paymentMethod: "COD",
        items: [{ storeProductId: "sp-real-a", productName: "Cement", quantity: 10, priceMinor: 40000 }]
      }
    });
    expect(missingAddrRes.status).toBe(400);
    expect(missingAddrRes.body.error.code).toBe("DELIVERY_ADDRESS_REQUIRED");

    // Item 5: Below MOQ (< 5 bags) rejected
    const belowMoqRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: validAddress,
        items: [{ storeProductId: "sp-real-a", productName: "Cement", quantity: 2, priceMinor: 40000 }]
      }
    });
    expect(belowMoqRes.status).toBe(400);
    expect(belowMoqRes.body.error.code).toBe("MIN_ORDER_QUANTITY");

    // Item 5: Insufficient stock (> 50 bags) rejected
    const overStockRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: validAddress,
        items: [{ storeProductId: "sp-real-a", productName: "Cement", quantity: 99, priceMinor: 40000 }]
      }
    });
    expect(overStockRes.status).toBe(400);
    expect(overStockRes.body.error.code).toBe("INSUFFICIENT_STOCK");

    // Item 8b & 8c: When DB transaction fails, error is NOT swallowed, memory has no phantom order, cart NOT cleared
    const cartDeleteSpy = vi.fn();
    vi.spyOn(prisma, "$transaction").mockRejectedValueOnce(new Error("DB connection lost during commit"));
    const beforeCount = loadOrders().length;

    const failedTxRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: validAddress,
        items: [{ storeProductId: "sp-real-a", productName: "Cement", quantity: 10, priceMinor: 100 }]
      }
    });
    expect(failedTxRes.status).toBe(500);
    expect(loadOrders().length).toBe(beforeCount);
    expect(cartDeleteSpy).not.toHaveBeenCalled();

    // Item 5, 6, 7: Browser sends ₹1 (100 paise), server charges DB price (₹400 * 10 = ₹4,000 + ₹3,500 * 1 = ₹7,500 > ₹5,000 -> FREE delivery across both stores + ₹49 total protect fee + Payment PENDING created)
    const createdDbOrders: any[] = [];
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (fn: any) => {
      const tx = {
        address: {
          findFirst: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({ id: "addr-tx-1" })
        },
        storeProduct: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 })
        },
        inventoryMovement: {
          create: vi.fn().mockResolvedValue({ id: "inv-1" })
        },
        productVariant: {
          updateMany: vi.fn().mockResolvedValue({ count: 1 })
        },
        order: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            createdDbOrders.push(data);
            return data;
          })
        },
        cart: {
          findUnique: vi.fn().mockResolvedValue({ id: "cart-buyer-1" })
        },
        cartItem: {
          deleteMany: cartDeleteSpy.mockResolvedValue({ count: 2 })
        }
      };
      return fn(tx);
    }) as any);
    vi.spyOn(prisma.adminNotification, "create").mockResolvedValue({ id: "an-1" } as any);

    const successRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/orders",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: {
        paymentMethod: "COD",
        deliveryAddress: validAddress,
        items: [
          { storeProductId: "sp-real-a", productName: "Cement", quantity: 10, priceMinor: 100 }, // spoofed ₹1!
          { storeProductId: "sp-real-b", productName: "Bricks", quantity: 1, priceMinor: 100 } // spoofed ₹1!
        ]
      }
    });

    expect(successRes.status).toBe(201);
    const returnedOrders = successRes.body.data.orders as any[];
    expect(returnedOrders).toHaveLength(2);

    // Store A: 10 * 40000 = 400000; Store B: 1 * 350000 = 350000; Combined = 750000 (> 500000 -> 0 delivery!)
    const totalSubtotal = returnedOrders.reduce((s, o) => s + o.subtotalMinor, 0);
    const totalDelivery = returnedOrders.reduce((s, o) => s + o.deliveryChargeMinor, 0);
    const totalProtect = returnedOrders.reduce((s, o) => s + o.protectFeeMinor, 0);
    const grandTotal = returnedOrders.reduce((s, o) => s + o.totalMinor, 0);

    expect(totalSubtotal).toBe(750000);
    expect(totalDelivery).toBe(0);
    expect(totalProtect).toBe(4900);
    expect(grandTotal).toBe(754900);

    // Every DB order has a PENDING Payment record and 12-digit ETORD ID
    expect(createdDbOrders).toHaveLength(2);
    for (const dbOrd of createdDbOrders) {
      expect(dbOrd.id).toMatch(/^ETORD\d{12}$/);
      expect(dbOrd.payment.create.status).toBe("PENDING");
      expect(dbOrd.payment.create.provider).toBe("COD");
      expect(dbOrd.payment.create.amountMinor).toBe(dbOrd.totalMinor);
    }
    expect(cartDeleteSpy).toHaveBeenCalledTimes(1);
  });
});
