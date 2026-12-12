import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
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

describe("POST /api/v1/auth/change-password", () => {
  const app = createApp();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/change-password",
      headers: {
        cookie: "etukas_csrf=test-csrf-token",
        "x-csrf-token": "test-csrf-token"
      },
      body: { currentPassword: "OldPassword1!", newPassword: "NewPassword1!" }
    });
    expect(res.status).toBe(401);
  });

  it("validates current password and updates partner passwordHash without invalidating refresh session", async () => {
    const oldHash = await bcrypt.hash("OldSecret123", 10);
    const partnerUser = {
      id: "partner-u-1",
      name: "Ragava Partner",
      mobile: "9848000011",
      email: "partner@test.local",
      passwordHash: oldHash,
      roles: [Role.SELLER],
      isActive: true
    };
    const token = signAccessToken({
      id: partnerUser.id,
      email: partnerUser.email,
      roles: partnerUser.roles
    });

    vi.spyOn(prisma.user, "findUnique").mockResolvedValue(partnerUser as any);
    const updateSpy = vi
      .spyOn(prisma.user, "update")
      .mockResolvedValue({ ...partnerUser } as any);

    // 1. Same password -> 400 validation error
    const sameRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/change-password",
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: "OldSecret123", newPassword: "OldSecret123" }
    });
    expect(sameRes.status).toBe(400);

    // 2. Wrong current password -> 401
    const wrongRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/change-password",
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: "WrongPassword!", newPassword: "NewSecret456" }
    });
    expect(wrongRes.status).toBe(401);
    expect(wrongRes.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(updateSpy).not.toHaveBeenCalled();

    // 3. Valid change password -> 200 and preserves refreshTokenHash (not cleared)
    const okRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/auth/change-password",
      headers: { Authorization: `Bearer ${token}` },
      body: { currentPassword: "OldSecret123", newPassword: "NewSecret456" }
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.message).toContain("Password updated");
    expect(updateSpy).toHaveBeenCalledTimes(1);
    const updateArg = updateSpy.mock.calls[0][0];
    expect(updateArg.where).toEqual({ id: "partner-u-1" });
    expect(updateArg.data.passwordHash).toBeTypeOf("string");
    expect("refreshTokenHash" in updateArg.data).toBe(false);
    expect(await bcrypt.compare("NewSecret456", updateArg.data.passwordHash as string)).toBe(true);
  });
});
