import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../config/prisma.js";
import { createApp } from "../express-app.js";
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

describe("Customer Feedback API", () => {
  const app = createApp();
  const buyerToken = signAccessToken({
    id: "cust-fb-1",
    email: "buyer@test.local",
    roles: [Role.CUSTOMER]
  });
  const adminToken = signAccessToken({
    id: "admin-fb-1",
    email: "admin@test.local",
    roles: [Role.ADMIN]
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated feedback submissions with 401", async () => {
    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/feedback",
      headers: {
        cookie: "etukas_csrf=test-csrf",
        "x-csrf-token": "test-csrf"
      },
      body: { message: "Great experience ordering bricks!" }
    });
    expect(res.status).toBe(401);
  });

  it("saves customer feedback with customer contact details and validates message length", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "cust-fb-1",
      name: "Ramesh Varma",
      email: "buyer@test.local",
      mobile: "9848011223",
      roles: [Role.CUSTOMER],
      isActive: true
    } as any);

    const tooShort = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/feedback",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { message: "hi" }
    });
    expect(tooShort.status).toBe(400);

    const now = new Date("2026-12-22T00:00:00.000Z");
    const createSpy = vi.spyOn(prisma.customerFeedback, "create").mockResolvedValue({
      id: "fb-1",
      userId: "cust-fb-1",
      customerName: "Ramesh Varma",
      customerEmail: "buyer@test.local",
      customerMobile: "9848011223",
      message: "Love the live delivery tracking!",
      status: "NEW",
      createdAt: now,
      updatedAt: now
    } as any);

    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/feedback",
      headers: { Authorization: `Bearer ${buyerToken}` },
      body: { message: "Love the live delivery tracking!" }
    });
    expect(res.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "cust-fb-1",
          customerName: "Ramesh Varma",
          customerEmail: "buyer@test.local",
          customerMobile: "9848011223",
          message: "Love the live delivery tracking!",
          status: "NEW"
        })
      })
    );
    expect(res.body.data.status).toBe("NEW");
  });

  it("allows admins to list feedbacks with summary and blocks non-admins", async () => {
    vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: any) => {
      if (args?.where?.id === "admin-fb-1") {
        return { id: "admin-fb-1", email: "admin@test.local", roles: [Role.ADMIN], isActive: true };
      }
      return { id: "cust-fb-1", email: "buyer@test.local", roles: [Role.CUSTOMER], isActive: true };
    }) as any);

    const forbidden = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/feedbacks",
      headers: { Authorization: `Bearer ${buyerToken}` }
    });
    expect(forbidden.status).toBe(403);

    const now = new Date("2026-12-22T00:00:00.000Z");
    vi.spyOn(prisma.customerFeedback, "findMany").mockResolvedValue([
      {
        id: "fb-1",
        userId: "cust-fb-1",
        customerName: "Ramesh Varma",
        customerEmail: "buyer@test.local",
        customerMobile: "9848011223",
        message: "Love the app!",
        status: "NEW",
        createdAt: now,
        updatedAt: now
      },
      {
        id: "fb-2",
        userId: "cust-fb-2",
        customerName: "Sita Devi",
        customerEmail: "sita@test.local",
        customerMobile: "9848011224",
        message: "Add more tile sizes",
        status: "REVIEWED",
        createdAt: now,
        updatedAt: now
      }
    ] as any);

    const res = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/admin/feedbacks",
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    expect(res.status).toBe(200);
    expect(res.body.data.feedbacks).toHaveLength(2);
    expect(res.body.data.summary).toEqual({ total: 2, newCount: 1, reviewedCount: 1 });
  });

  it("lets admins mark a customer feedback as REVIEWED", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-fb-1",
      email: "admin@test.local",
      roles: [Role.ADMIN],
      isActive: true
    } as any);
    vi.spyOn(prisma.customerFeedback, "findUnique").mockResolvedValue({ id: "fb-1" } as any);
    const now = new Date("2026-12-22T00:00:00.000Z");
    vi.spyOn(prisma.customerFeedback, "update").mockResolvedValue({
      id: "fb-1",
      userId: "cust-fb-1",
      customerName: "Ramesh Varma",
      customerEmail: "buyer@test.local",
      customerMobile: "9848011223",
      message: "Love the app!",
      status: "REVIEWED",
      createdAt: now,
      updatedAt: now
    } as any);

    const res = await invokeApp(app, {
      method: "PATCH",
      url: "/api/v1/admin/feedbacks/fb-1/status",
      headers: { Authorization: `Bearer ${adminToken}` },
      body: { status: "REVIEWED" }
    });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("REVIEWED");
  });
});
