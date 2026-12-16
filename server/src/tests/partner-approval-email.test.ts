import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role, VerificationStatus } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../express-app.js";
import { prisma } from "../config/prisma.js";
import { signAccessToken } from "../middleware/auth.js";
import {
  buildPartnerApprovalEmailContent,
  emailService
} from "../services/email.service.js";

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

    res.write = ((chunk: any, enc?: any, cb?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
      return origWrite(chunk, enc, cb);
    }) as typeof res.write;

    res.end = ((chunk?: any, enc?: any, cb?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc));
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

describe("Partner Approval Automatic Wish Mail", () => {
  const app = createApp();
  const adminToken = signAccessToken({
    id: "admin-1",
    email: "admin@etukas.com",
    roles: [Role.ADMIN]
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds the partner approval email from the Etukas draft and escapes HTML values", () => {
    const content = buildPartnerApprovalEmailContent({
      to: "owner@srilakshmi.example",
      partnerName: "Rajesh <Owner>",
      partnerId: "ETP1024",
      businessName: "Sri Lakshmi & Co"
    });

    expect(content.subject).toBe("Welcome to Etukas – Your Partner Account is Approved!");
    expect(content.text).toContain("Dear Partner (Rajesh <Owner>),");
    expect(content.text).toContain(
      "Congratulations and a warm welcome to Etukas! We are pleased to inform you that your seller registration request has been approved."
    );
    expect(content.text).toContain("Thank you for partnering with etukas.com.");
    expect(content.text).toContain("Seller Dashboard");
    expect(content.text).toContain("Partner Hub");
    expect(content.text).toContain("Wishing you great success and steady growth with Etukas!");
    expect(content.text).toContain("Best regards,\nEtukas Support Team.");

    expect(content.html).toContain("Dear Partner (Rajesh &lt;Owner&gt;),");
    expect(content.html).toContain("Sri Lakshmi &amp; Co");
    expect(content.html).toContain("ETP1024");
    expect(content.html).toContain("https://www.etukas.com/partner-dashboard");
    expect(content.html).toContain("https://www.etukas.com/partner-hub");
    expect(content.html).toContain("Etukas Support Team.");
  });

  it("sends approval welcome email when admin transitions a seller from PENDING to APPROVED", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "sp-101",
      sellerId: "ETP9001",
      userId: "user-seller-1",
      contactPerson: "Suresh Babu",
      businessName: "Balaji Cement Depot",
      verificationStatus: VerificationStatus.PENDING,
      user: {
        id: "user-seller-1",
        name: "Suresh Babu",
        email: "suresh@balajicement.example",
        mobile: "9876543210"
      },
      stores: [{ id: "st-1", phone: "9876543210" }]
    } as any);

    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      const tx = {
        sellerProfile: {
          update: vi.fn().mockResolvedValue({
            id: "sp-101",
            sellerId: "ETP9001",
            contactPerson: "Suresh Babu",
            businessName: "Balaji Cement Depot",
            verificationStatus: VerificationStatus.APPROVED,
            rejectionReason: null
          })
        },
        store: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        storeProduct: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
        auditLog: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) }
      };
      return fn(tx);
    }) as any);

    const sendApprovalSpy = vi
      .spyOn(emailService, "sendPartnerApprovalEmail")
      .mockResolvedValue(undefined);

    const response = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/admin/sellers/sp-101/status",
      headers: { authorization: `Bearer ${adminToken}` },
      body: { status: VerificationStatus.APPROVED }
    });

    expect(response.status).toBe(200);
    expect(response.body.data.verificationStatus).toBe("APPROVED");
    expect(response.body.data.approvalEmailSent).toBe(true);
    expect(sendApprovalSpy).toHaveBeenCalledTimes(1);
    expect(sendApprovalSpy).toHaveBeenCalledWith({
      to: "suresh@balajicement.example",
      partnerName: "Suresh Babu",
      partnerId: "ETP9001",
      businessName: "Balaji Cement Depot"
    });
  });

  it("does not send a duplicate approval email when the seller is already APPROVED", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "sp-102",
      sellerId: "ETP9002",
      userId: "user-seller-2",
      contactPerson: "Ramesh",
      businessName: "Ramesh Bricks",
      verificationStatus: VerificationStatus.APPROVED,
      user: {
        id: "user-seller-2",
        name: "Ramesh",
        email: "ramesh@bricks.example",
        mobile: "9876543211"
      },
      stores: []
    } as any);

    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      const tx = {
        sellerProfile: {
          update: vi.fn().mockResolvedValue({
            id: "sp-102",
            sellerId: "ETP9002",
            verificationStatus: VerificationStatus.APPROVED,
            rejectionReason: null
          })
        },
        store: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        storeProduct: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
        auditLog: { create: vi.fn().mockResolvedValue({ id: "audit-2" }) }
      };
      return fn(tx);
    }) as any);

    const sendApprovalSpy = vi
      .spyOn(emailService, "sendPartnerApprovalEmail")
      .mockResolvedValue(undefined);

    const response = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/admin/sellers/sp-102/status",
      headers: { authorization: `Bearer ${adminToken}` },
      body: { status: VerificationStatus.APPROVED }
    });

    expect(response.status).toBe(200);
    expect(response.body.data.approvalEmailSent).toBe(false);
    expect(sendApprovalSpy).not.toHaveBeenCalled();
  });

  it("does not send an approval email when rejecting a seller request", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "sp-103",
      sellerId: "ETP9003",
      userId: "user-seller-3",
      contactPerson: "Kiran",
      businessName: "Kiran Hardware",
      verificationStatus: VerificationStatus.PENDING,
      user: {
        id: "user-seller-3",
        name: "Kiran",
        email: "kiran@hardware.example",
        mobile: "9876543212"
      },
      stores: []
    } as any);

    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      const tx = {
        sellerProfile: {
          update: vi.fn().mockResolvedValue({
            id: "sp-103",
            sellerId: "ETP9003",
            verificationStatus: VerificationStatus.REJECTED,
            rejectionReason: "Incomplete GST details"
          })
        },
        store: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        storeProduct: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
        auditLog: { create: vi.fn().mockResolvedValue({ id: "audit-3" }) }
      };
      return fn(tx);
    }) as any);

    const sendApprovalSpy = vi
      .spyOn(emailService, "sendPartnerApprovalEmail")
      .mockResolvedValue(undefined);

    const response = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/admin/sellers/sp-103/status",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        status: VerificationStatus.REJECTED,
        rejectionReason: "Incomplete GST details"
      }
    });

    expect(response.status).toBe(200);
    expect(response.body.data.verificationStatus).toBe("REJECTED");
    expect(response.body.data.approvalEmailSent).toBe(false);
    expect(sendApprovalSpy).not.toHaveBeenCalled();
  });

  it("still completes seller approval cleanly if SMTP delivery fails", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    vi.spyOn(prisma.sellerProfile, "findFirst").mockResolvedValue({
      id: "sp-104",
      sellerId: "ETP9004",
      userId: "user-seller-4",
      contactPerson: "Mahesh",
      businessName: "Mahesh Tiles",
      verificationStatus: VerificationStatus.PENDING,
      user: {
        id: "user-seller-4",
        name: "Mahesh",
        email: "mahesh@tiles.example",
        mobile: "9876543213"
      },
      stores: []
    } as any);

    vi.spyOn(prisma, "$transaction").mockImplementation((async (fn: any) => {
      const tx = {
        sellerProfile: {
          update: vi.fn().mockResolvedValue({
            id: "sp-104",
            sellerId: "ETP9004",
            verificationStatus: VerificationStatus.APPROVED,
            rejectionReason: null
          })
        },
        store: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        storeProduct: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
        auditLog: { create: vi.fn().mockResolvedValue({ id: "audit-4" }) }
      };
      return fn(tx);
    }) as any);

    vi.spyOn(emailService, "sendPartnerApprovalEmail").mockRejectedValueOnce(
      new Error("Brevo SMTP unavailable")
    );

    const response = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/admin/sellers/sp-104/status",
      headers: { authorization: `Bearer ${adminToken}` },
      body: { status: VerificationStatus.APPROVED }
    });

    expect(response.status).toBe(200);
    expect(response.body.data.verificationStatus).toBe("APPROVED");
    expect(response.body.data.approvalEmailSent).toBe(false);
  });
});
