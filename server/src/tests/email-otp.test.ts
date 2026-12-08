import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { emailService } from "../services/email.service.js";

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

type StoredOtpRow = {
  id: string;
  email: string;
  role: string;
  purpose: string;
  otpHash: string;
  expiresAt: Date;
  isVerified: boolean;
  attempts: number;
  createdAt: Date;
};

describe("Email OTP Verification & Password Reset Flow", () => {
  const app = createApp();
  let otpTable: Map<string, StoredOtpRow>;
  let sentEmails: Array<{ to: string; otp: string; role: string; purpose: string }>;

  function otpKey(email: string, role: string, purpose: string) {
    return `${email.toLowerCase()}:${role}:${purpose}`;
  }

  beforeEach(() => {
    otpTable = new Map<string, StoredOtpRow>();
    sentEmails = [];

    vi.spyOn(emailService, "sendOtpEmail").mockImplementation(async (params) => {
      sentEmails.push(params);
    });

    vi.spyOn(prisma.emailOtp, "findUnique").mockImplementation((async (args: any) => {
      const keyParts = args?.where?.email_role_purpose;
      if (!keyParts) return null;
      return otpTable.get(otpKey(keyParts.email, keyParts.role, keyParts.purpose)) ?? null;
    }) as any);

    vi.spyOn(prisma.emailOtp, "upsert").mockImplementation((async (args: any) => {
      const keyParts = args?.where?.email_role_purpose;
      const key = otpKey(keyParts.email, keyParts.role, keyParts.purpose);
      const existing = otpTable.get(key);
      const row: StoredOtpRow = existing
        ? { ...existing, ...args.update }
        : { id: `otp-${otpTable.size + 1}`, ...args.create };
      otpTable.set(key, row);
      return row;
    }) as any);

    vi.spyOn(prisma.emailOtp, "update").mockImplementation((async (args: any) => {
      for (const [k, v] of otpTable.entries()) {
        if (v.id === args?.where?.id) {
          const nextAttempts =
            args.data?.attempts?.increment !== undefined
              ? v.attempts + args.data.attempts.increment
              : (args.data?.attempts ?? v.attempts);
          const updated: StoredOtpRow = {
            ...v,
            ...args.data,
            attempts: nextAttempts
          };
          otpTable.set(k, updated);
          return updated;
        }
      }
      return null;
    }) as any);

    vi.spyOn(prisma.emailOtp, "deleteMany").mockImplementation((async (args: any) => {
      let deleted = 0;
      for (const [k, v] of otpTable.entries()) {
        if (args?.where?.id && v.id === args.where.id) {
          otpTable.delete(k);
          deleted += 1;
        } else if (
          args?.where?.email &&
          v.email === args.where.email &&
          v.role === args.where.role &&
          v.purpose === args.where.purpose
        ) {
          otpTable.delete(k);
          deleted += 1;
        }
      }
      return { count: deleted };
    }) as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates account existence, enforces 60s resend cooldown, hashes OTP, and rolls back on SMTP failure", async () => {
    const existingCustomer = {
      id: "cust-1",
      email: "existing.customer@example.test",
      roles: [Role.CUSTOMER],
      customerProfile: { id: "cp-1" },
      sellerProfile: null
    };
    const existingAdmin = {
      id: "admin-1",
      email: "admin@etukas.test",
      roles: [Role.ADMIN],
      customerProfile: null,
      sellerProfile: null
    };

    vi.spyOn(prisma.user, "findFirst").mockImplementation((async (args: any) => {
      const targetEmail = String(args?.where?.email?.equals ?? "").toLowerCase();
      if (targetEmail === existingCustomer.email) return existingCustomer as any;
      if (targetEmail === existingAdmin.email) return existingAdmin as any;
      return null;
    }) as any);

    // 1. Registration OTP for already-registered email -> 400
    const dupRegRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: existingCustomer.email, role: "customer", purpose: "registration" }
    });
    expect(dupRegRes.status).toBe(400);
    expect(dupRegRes.body.error.message).toBe("Email is already registered. Please log in.");

    // 2. Forgot password OTP for unknown email -> 404
    const missingAcctRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "nobody@example.test", role: "customer", purpose: "forgot_password" }
    });
    expect(missingAcctRes.status).toBe(404);
    expect(missingAcctRes.body.error.message).toBe("No account found with this email.");

    // 3. Forgot password OTP for admin email -> 403
    const adminResetRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: existingAdmin.email, role: "customer", purpose: "forgot_password" }
    });
    expect(adminResetRes.status).toBe(403);

    // 4. Valid registration OTP -> 200, hashes OTP in DB, does not expose OTP in HTTP response
    const sendRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "new.buyer@example.test", role: "customer", purpose: "registration" }
    });
    expect(sendRes.status).toBe(200);
    expect(sentEmails).toHaveLength(1);
    const issuedOtp = sentEmails[0].otp;
    expect(issuedOtp).toMatch(/^\d{6}$/);
    expect(JSON.stringify(sendRes.body)).not.toContain(issuedOtp);

    const storedRow = otpTable.get(otpKey("new.buyer@example.test", "customer", "registration"));
    expect(storedRow).toBeDefined();
    expect(storedRow!.otpHash).not.toBe(issuedOtp);
    expect(storedRow!.isVerified).toBe(false);

    // 5. Immediate resend within 60s -> 429 Too Many Requests with Retry-After
    const rateLimitedRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/send-otp",
      body: { email: "new.buyer@example.test", role: "customer", purpose: "registration" }
    });
    expect(rateLimitedRes.status).toBe(429);
    expect(Number(rateLimitedRes.headers["retry-after"])).toBeGreaterThan(0);

    // 6. SMTP failure rolls back email_otps row and returns 502
    vi.spyOn(emailService, "sendOtpEmail").mockRejectedValueOnce(new Error("SMTP relay unreachable"));
    const failedSmtpRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "smtp.fail@example.test", role: "partner", purpose: "registration" }
    });
    expect(failedSmtpRes.status).toBe(502);
    expect(otpTable.has(otpKey("smtp.fail@example.test", "partner", "registration"))).toBe(false);
  });

  it("enforces max 5 wrong attempts, expiration check, and completes customer registration", async () => {
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(null);

    // Unverified registration is rejected
    const unverifiedReg = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/register",
      body: {
        name: "Ramesh Buyer",
        email: "ramesh.otp@example.test",
        mobile: "9888777666",
        password: "Password@123"
      }
    });
    expect(unverifiedReg.status).toBe(400);

    // Send OTP
    const sendRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "ramesh.otp@example.test", role: "customer", purpose: "registration" }
    });
    expect(sendRes.status).toBe(200);
    const validOtp = sentEmails[0].otp;

    // 4 wrong attempts increment attempts and return 400
    for (let i = 1; i <= 4; i++) {
      const wrongRes = await invokeApp(app, {
        method: "POST",
        url: "/api/auth/verify-otp",
        body: {
          email: "ramesh.otp@example.test",
          role: "customer",
          purpose: "registration",
          otp: "000000" === validOtp ? "111111" : "000000"
        }
      });
      expect(wrongRes.status).toBe(400);
      expect(otpTable.get(otpKey("ramesh.otp@example.test", "customer", "registration"))?.attempts).toBe(i);
    }

    // 5th wrong attempt sets attempts = 5
    const fifthWrong = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/verify-otp",
      body: {
        email: "ramesh.otp@example.test",
        role: "customer",
        purpose: "registration",
        otp: "000000" === validOtp ? "111111" : "000000"
      }
    });
    expect(fifthWrong.status).toBe(400);

    // 6th attempt even with correct OTP is blocked with 429
    const blockedRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/verify-otp",
      body: {
        email: "ramesh.otp@example.test",
        role: "customer",
        purpose: "registration",
        otp: validOtp
      }
    });
    expect(blockedRes.status).toBe(429);

    // Simulate cooldown passed -> request fresh OTP and verify
    const existingRow = otpTable.get(otpKey("ramesh.otp@example.test", "customer", "registration"))!;
    existingRow.createdAt = new Date(Date.now() - 65_000);

    const resendRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "ramesh.otp@example.test", role: "customer", purpose: "registration" }
    });
    expect(resendRes.status).toBe(200);
    const freshOtp = sentEmails[1].otp;

    const verifyRes = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/verify-otp",
      body: {
        email: "ramesh.otp@example.test",
        role: "customer",
        purpose: "registration",
        otp: freshOtp
      }
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);
    expect(verifyRes.body.data.verificationToken).toBeTruthy();

    let createdUserData: any = null;
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (fn: any) => {
      const tx = {
        user: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            createdUserData = data;
            return {
              id: "user-new-1",
              name: data.name,
              email: data.email,
              mobile: data.mobile,
              roles: data.roles
            };
          })
        },
        emailOtp: {
          deleteMany: (args: any) => prisma.emailOtp.deleteMany(args)
        }
      };
      return fn(tx);
    }) as any);

    const completeReg = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/register",
      body: {
        name: "Ramesh Buyer",
        email: "ramesh.otp@example.test",
        mobile: "9888777666",
        password: "Password@123",
        verificationToken: verifyRes.body.data.verificationToken
      }
    });
    expect(completeReg.status).toBe(201);
    expect(createdUserData.email).toBe("ramesh.otp@example.test");
    expect(await bcrypt.compare("Password@123", createdUserData.passwordHash)).toBe(true);
    expect(otpTable.has(otpKey("ramesh.otp@example.test", "customer", "registration"))).toBe(false);
  });

  it("completes partner step1 registration and email-verified password reset while deleting used OTPs", async () => {
    // 1. Partner Step 1 registration requires verified OTP
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(null);
    vi.spyOn(prisma.sellerProfile, "findUnique").mockResolvedValue(null);

    const unverifiedPartnerStep1 = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller-registration/step1",
      body: {
        contactPerson: "Partner One",
        mobile: "9777666555",
        email: "partner.otp@example.test",
        password: "PartnerPassword@123"
      }
    });
    expect(unverifiedPartnerStep1.status).toBe(400);

    // Send & verify partner registration OTP
    await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "partner.otp@example.test", role: "partner", purpose: "registration" }
    });
    const partnerOtp = sentEmails[0].otp;

    const partnerVerify = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/verify-otp",
      body: {
        email: "partner.otp@example.test",
        role: "partner",
        purpose: "registration",
        otp: partnerOtp
      }
    });
    expect(partnerVerify.status).toBe(200);

    let partnerCreatedData: any = null;
    vi.spyOn(prisma, "$transaction").mockImplementationOnce((async (fn: any) => {
      const tx = {
        user: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            partnerCreatedData = data;
            return { id: "partner-u-1", email: data.email };
          })
        },
        sellerProfile: {
          create: vi.fn().mockResolvedValue({ sellerId: "SEA12345" })
        },
        emailOtp: {
          deleteMany: (args: any) => prisma.emailOtp.deleteMany(args)
        }
      };
      return fn(tx);
    }) as any);

    const verifiedPartnerStep1 = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/seller-registration/step1",
      body: {
        contactPerson: "Partner One",
        mobile: "9777666555",
        email: "partner.otp@example.test",
        password: "PartnerPassword@123",
        verificationToken: partnerVerify.body.data.verificationToken
      }
    });
    expect(verifiedPartnerStep1.status).toBe(201);
    expect(verifiedPartnerStep1.body.data.tempPassword).toBeUndefined();
    expect(await bcrypt.compare("PartnerPassword@123", partnerCreatedData.passwordHash)).toBe(true);
    expect(otpTable.has(otpKey("partner.otp@example.test", "partner", "registration"))).toBe(false);

    // 2. Partner Forgot Password flow
    const existingPartnerUser = {
      id: "partner-u-1",
      email: "partner.otp@example.test",
      roles: [Role.SELLER],
      customerProfile: null,
      sellerProfile: { id: "sp-1", sellerId: "SEA12345" }
    };
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(existingPartnerUser as any);
    const userUpdateSpy = vi.spyOn(prisma.user, "update").mockResolvedValue(existingPartnerUser as any);

    // Unverified reset -> 400
    const unverifiedReset = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/reset-password",
      body: {
        email: "partner.otp@example.test",
        role: "partner",
        newPassword: "NewPartnerPass@99"
      }
    });
    expect(unverifiedReset.status).toBe(400);
    expect(userUpdateSpy).not.toHaveBeenCalled();

    const forgotSend = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "partner.otp@example.test", role: "partner", purpose: "forgot_password" }
    });
    expect(forgotSend.status).toBe(200);
    const resetOtp = sentEmails[1].otp;

    const forgotVerify = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/verify-otp",
      body: {
        email: "partner.otp@example.test",
        role: "partner",
        purpose: "forgot_password",
        otp: resetOtp
      }
    });
    expect(forgotVerify.status).toBe(200);

    const resetComplete = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/reset-password",
      body: {
        email: "partner.otp@example.test",
        role: "partner",
        newPassword: "NewPartnerPass@99",
        verificationToken: forgotVerify.body.data.verificationToken
      }
    });
    expect(resetComplete.status).toBe(200);
    expect(userUpdateSpy).toHaveBeenCalledTimes(1);
    const updateArgs = userUpdateSpy.mock.calls[0][0] as any;
    expect(updateArgs.data.refreshTokenHash).toBeNull();
    expect(await bcrypt.compare("NewPartnerPass@99", updateArgs.data.passwordHash)).toBe(true);
    expect(otpTable.has(otpKey("partner.otp@example.test", "partner", "forgot_password"))).toBe(false);
  });

  it("rejects expired OTPs and removes expired rows", async () => {
    vi.spyOn(prisma.user, "findFirst").mockResolvedValue(null);

    await invokeApp(app, {
      method: "POST",
      url: "/api/auth/send-otp",
      body: { email: "expired@example.test", role: "customer", purpose: "registration" }
    });
    const otp = sentEmails[0].otp;

    const row = otpTable.get(otpKey("expired@example.test", "customer", "registration"))!;
    row.expiresAt = new Date(Date.now() - 1000);

    const expiredVerify = await invokeApp(app, {
      method: "POST",
      url: "/api/auth/verify-otp",
      body: {
        email: "expired@example.test",
        role: "customer",
        purpose: "registration",
        otp
      }
    });
    expect(expiredVerify.status).toBe(400);
    expect(expiredVerify.body.error.code).toBe("OTP_EXPIRED");
    expect(otpTable.has(otpKey("expired@example.test", "customer", "registration"))).toBe(false);
  });
});
