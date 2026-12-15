import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Role } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AD_BANNER_MAX_BYTES, AD_BANNER_MAX_SLOTS } from "@etukas/shared";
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
): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: any }> {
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
      const rawHeaders: Record<string, string | string[] | undefined> = {};
      for (const [key, val] of Object.entries(res.getHeaders())) {
        rawHeaders[key.toLowerCase()] = val as string | string[] | undefined;
      }
      resolve({
        status: res.statusCode,
        headers: rawHeaders,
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

// Minimal valid 1x1 PNG buffer encoded as base64
const TINY_VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89
]).toString("base64");

describe("Ad Banners API & Validation", () => {
  const app = createApp();
  const adminToken = signAccessToken({
    id: "admin-1",
    email: "admin@etukas.com",
    roles: [Role.ADMIN]
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("GET /api/v1/banners/ad-banners returns live banners without nickname, sets no-store cache, and supports pageKey filter", async () => {
    const mockBanner = {
      id: "ad-bricks-1",
      pageKey: "bricks-blocks",
      section: 1,
      bannerNumber: 1,
      title: "Clay Bricks Bulk Deal",
      linkUrl: "/products/bricks-blocks",
      imageUrl: null,
      contentType: "image/png",
      sizeBytes: 1200,
      isCurrent: true,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z")
    };
    const findManySpy = vi
      .spyOn(prisma.adBannerImage, "findMany")
      .mockResolvedValue([mockBanner] as any);

    const response = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/banners/ad-banners?pageKey=bricks-blocks"
    });

    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store, max-age=0");
    expect(response.body.ok).toBe(true);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: "ad-bricks-1",
      pageKey: "bricks-blocks",
      title: "Clay Bricks Bulk Deal",
      linkUrl: "/products/bricks-blocks"
    });
    expect(response.body.data[0]).not.toHaveProperty("nickname");

    const findManyArg = findManySpy.mock.calls[0]?.[0] as any;
    expect(findManyArg.where).toEqual({ isCurrent: true, pageKey: "bricks-blocks" });
    expect(findManyArg.select.nickname).toBeUndefined();
  });

  it("GET /api/v1/banners/ad-banners falls back cleanly when DB lacks newer columns (P2022)", async () => {
    const legacyBanner = {
      id: "ad-legacy",
      section: 2,
      bannerNumber: 1,
      imageUrl: null,
      contentType: "image/png",
      sizeBytes: 950,
      isCurrent: true,
      createdAt: new Date("2026-12-10T00:00:00.000Z"),
      updatedAt: new Date("2026-12-10T00:00:00.000Z")
    };
    vi.spyOn(prisma.adBannerImage, "findMany")
      .mockRejectedValueOnce(Object.assign(new Error("Column missing"), { code: "P2022" }))
      .mockResolvedValueOnce([legacyBanner] as any);

    const response = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/banners/ad-banners"
    });

    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.data[0]).toMatchObject({
      id: "ad-legacy",
      pageKey: "home",
      title: null,
      linkUrl: null
    });
  });

  it("POST /api/v1/admin/ad-banners scopes replacement per pageKey and saves admin-only nickname", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const slot = Math.min(6, AD_BANNER_MAX_SLOTS);
    const createdRecord = {
      id: "ad-bricks-slot-6",
      pageKey: "bricks-blocks",
      section: 1,
      bannerNumber: slot,
      nickname: "Monsoon Clay Bricks",
      title: "Bricks Monsoon Promo",
      linkUrl: "/products/bricks-blocks",
      imageUrl: null,
      contentType: "image/png",
      sizeBytes: 33,
      isCurrent: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const txMock = {
      adBannerImage: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue(createdRecord)
      }
    };
    vi.spyOn(prisma, "$transaction").mockImplementation(async (cb: any) => cb(txMock));
    vi.spyOn(prisma.auditLog, "create").mockResolvedValue({ id: "log-1" } as any);

    const response = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "bricks-blocks",
        section: 1,
        bannerNumber: slot,
        contentType: "image/png",
        imageData: TINY_VALID_PNG_BASE64,
        nickname: "Monsoon Clay Bricks",
        title: "Bricks Monsoon Promo",
        linkUrl: "/products/bricks-blocks"
      }
    });

    expect(response.status).toBe(201);
    expect(txMock.adBannerImage.updateMany).toHaveBeenCalledWith({
      where: {
        pageKey: "bricks-blocks",
        section: 1,
        bannerNumber: slot,
        isCurrent: true
      },
      data: { isCurrent: false }
    });
    expect(response.body.data).toMatchObject({
      id: "ad-bricks-slot-6",
      pageKey: "bricks-blocks",
      bannerNumber: slot,
      nickname: "Monsoon Clay Bricks",
      title: "Bricks Monsoon Promo",
      linkUrl: "/products/bricks-blocks"
    });
  });

  it("POST /api/v1/admin/ad-banners rejects unsupported section for category pages, unsafe linkUrl, and oversized images", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const invalidSectionRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "bricks-blocks",
        section: 3,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: TINY_VALID_PNG_BASE64
      }
    });
    expect(invalidSectionRes.status).toBe(400);
    expect(invalidSectionRes.body.error.code).toBe("INVALID_BANNER_SECTION");

    for (const badLink of ["javascript:alert(1)", "//evil.example.com"]) {
      const badLinkRes = await invokeApp(app, {
        method: "POST",
        url: "/api/v1/admin/ad-banners",
        headers: { authorization: `Bearer ${adminToken}` },
        body: {
          pageKey: "home",
          section: 1,
          bannerNumber: 1,
          contentType: "image/png",
          imageData: TINY_VALID_PNG_BASE64,
          linkUrl: badLink
        }
      });
      expect(badLinkRes.status).toBe(400);
      expect(badLinkRes.body.error.code).toBe("INVALID_LINK_URL");
    }

    const oversizedBuffer = Buffer.alloc(AD_BANNER_MAX_BYTES + 16, 0x41);
    oversizedBuffer[0] = 0x89;
    oversizedBuffer[1] = 0x50;
    oversizedBuffer[2] = 0x4e;
    oversizedBuffer[3] = 0x47;
    oversizedBuffer[4] = 0x0d;
    oversizedBuffer[5] = 0x0a;
    oversizedBuffer[6] = 0x1a;
    oversizedBuffer[7] = 0x0a;

    const oversizedRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "home",
        section: 1,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: oversizedBuffer.toString("base64")
      }
    });

    expect(oversizedRes.status).toBe(400);
    expect(oversizedRes.body.error.code).toBe("INVALID_IMAGE");
  });

  it("supports partner-hub and partner-dashboard banners with admin-only nicknames isolated from public responses", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const txMock = {
      adBannerImage: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue({
          id: "ad-partner-dash-1",
          pageKey: "partner-dashboard",
          section: 1,
          bannerNumber: 1,
          nickname: "Partner Bonus Week",
          title: "Zero Commission Week",
          linkUrl: "/partner-dashboard",
          imageUrl: null,
          contentType: "image/png",
          sizeBytes: 33,
          isCurrent: true,
          createdAt: new Date(),
          updatedAt: new Date()
        })
      }
    };
    vi.spyOn(prisma, "$transaction").mockImplementation(async (cb: any) => cb(txMock));
    vi.spyOn(prisma.auditLog, "create").mockResolvedValue({ id: "log-2" } as any);

    const createRes = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "partner-dashboard",
        section: 1,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: TINY_VALID_PNG_BASE64,
        nickname: "Partner Bonus Week",
        title: "Zero Commission Week",
        linkUrl: "/partner-dashboard"
      }
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data).toMatchObject({
      pageKey: "partner-dashboard",
      nickname: "Partner Bonus Week"
    });

    const findManySpy = vi.spyOn(prisma.adBannerImage, "findMany").mockResolvedValue([
      {
        id: "ad-partner-dash-1",
        pageKey: "partner-dashboard",
        section: 1,
        bannerNumber: 1,
        title: "Zero Commission Week",
        linkUrl: "/partner-dashboard",
        imageUrl: null,
        contentType: "image/png",
        sizeBytes: 33,
        isCurrent: true,
        createdAt: new Date(),
        updatedAt: new Date()
      }
    ] as any);

    const publicRes = await invokeApp(app, {
      method: "GET",
      url: "/api/v1/banners/ad-banners?pageKey=partner-dashboard"
    });

    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data[0]).toMatchObject({
      pageKey: "partner-dashboard",
      title: "Zero Commission Week"
    });
    expect(publicRes.body.data[0]).not.toHaveProperty("nickname");
    expect((findManySpy.mock.calls[0]?.[0] as any).where).toEqual({
      isCurrent: true,
      pageKey: "partner-dashboard"
    });
  });

  it("DELETE /api/v1/admin/ad-banners/:id selects minimal columns, deletes banner, and logs audit entry", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const findUniqueSpy = vi
      .spyOn(prisma.adBannerImage, "findUnique")
      .mockResolvedValue({ id: "ad-del-1", imageUrl: null } as any);
    const deleteSpy = vi
      .spyOn(prisma.adBannerImage, "delete")
      .mockResolvedValue({ id: "ad-del-1" } as any);
    const auditSpy = vi
      .spyOn(prisma.auditLog, "create")
      .mockResolvedValue({ id: "log-del-1" } as any);

    const deleteRes = await invokeApp(app, {
      method: "DELETE",
      url: "/api/v1/admin/ad-banners/ad-del-1",
      headers: { authorization: `Bearer ${adminToken}` }
    });

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data).toEqual({ id: "ad-del-1" });
    expect(findUniqueSpy).toHaveBeenCalledWith({
      where: { id: "ad-del-1" },
      select: { id: true, imageUrl: true }
    });
    expect(deleteSpy).toHaveBeenCalledWith({ where: { id: "ad-del-1" } });
    expect(auditSpy).toHaveBeenCalledWith({
      data: {
        actorId: "admin-1",
        action: "AD_BANNER_IMAGE_DELETED",
        target: "ad-del-1"
      }
    });
  });

  it("POST /api/v1/admin/ad-banners returns 503 MIGRATION_REQUIRED on P2022 for non-home pageKey instead of writing to home", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const transactionSpy = vi
      .spyOn(prisma, "$transaction")
      .mockRejectedValueOnce(Object.assign(new Error("Column pageKey missing"), { code: "P2022" }));

    const response = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "bricks-blocks",
        section: 1,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: TINY_VALID_PNG_BASE64
      }
    });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("MIGRATION_REQUIRED");
    expect(transactionSpy).toHaveBeenCalledTimes(1);
  });

  it("POST /api/v1/admin/ad-banners automatically upgrades legacy global slot unique index on P2002 and retries upload", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const createdSandBanner = {
      id: "ad-sand-slot-1",
      pageKey: "sand-aggregates",
      section: 1,
      bannerNumber: 1,
      nickname: "Sand Promo",
      title: null,
      linkUrl: null,
      imageUrl: null,
      contentType: "image/png",
      sizeBytes: 33,
      isCurrent: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const txMock = {
      adBannerImage: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue(createdSandBanner)
      }
    };

    const transactionSpy = vi
      .spyOn(prisma, "$transaction")
      .mockRejectedValueOnce(
        Object.assign(new Error("Unique constraint failed on AdBannerImage_one_current_slot_idx"), {
          code: "P2002"
        })
      )
      .mockImplementationOnce(async (cb: any) => cb(txMock));

    const queryRawSpy = vi
      .spyOn(prisma, "$queryRaw")
      .mockResolvedValueOnce([
        {
          indexdef:
            'CREATE UNIQUE INDEX "AdBannerImage_one_current_slot_idx" ON public."AdBannerImage" USING btree (section, "bannerNumber") WHERE ("isCurrent" = true)'
        }
      ]);

    const executeRawSpy = vi
      .spyOn(prisma, "$executeRawUnsafe")
      .mockResolvedValue(0 as any);

    vi.spyOn(prisma.auditLog, "create").mockResolvedValue({ id: "log-upgrade-1" } as any);

    const response = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "sand-aggregates",
        section: 1,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: TINY_VALID_PNG_BASE64,
        nickname: "Sand Promo"
      }
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      id: "ad-sand-slot-1",
      pageKey: "sand-aggregates",
      bannerNumber: 1
    });
    expect(transactionSpy).toHaveBeenCalledTimes(2);
    expect(queryRawSpy).toHaveBeenCalledTimes(1);
    expect(executeRawSpy).toHaveBeenCalledTimes(2);
    expect(executeRawSpy.mock.calls[0]?.[0]).toContain("DROP INDEX IF EXISTS");
    expect(executeRawSpy.mock.calls[1]?.[0]).toContain('("pageKey", "section", "bannerNumber")');
  });

  it("POST /api/v1/admin/ad-banners returns 503 MIGRATION_REQUIRED when legacy index upgrade fails on P2002", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    vi.spyOn(prisma, "$transaction").mockRejectedValueOnce(
      Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
    );
    vi.spyOn(prisma, "$queryRaw").mockResolvedValueOnce([
      {
        indexdef:
          'CREATE UNIQUE INDEX "AdBannerImage_one_current_slot_idx" ON public."AdBannerImage" USING btree (section, "bannerNumber") WHERE ("isCurrent" = true)'
      }
    ]);
    vi.spyOn(prisma, "$executeRawUnsafe").mockRejectedValueOnce(
      new Error("permission denied for index AdBannerImage_one_current_slot_idx")
    );

    const response = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "sand-aggregates",
        section: 1,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: TINY_VALID_PNG_BASE64
      }
    });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe("MIGRATION_REQUIRED");
  });

  it("POST /api/v1/admin/ad-banners converts valid PNG uploads to image/webp before storing in DB", async () => {
    vi.spyOn(prisma.user, "findUnique").mockResolvedValue({
      id: "admin-1",
      email: "admin@etukas.com",
      roles: [Role.ADMIN],
      isActive: true
    } as any);

    const { default: sharp } = await import("sharp");
    const realPngBuffer = await sharp({
      create: {
        width: 32,
        height: 16,
        channels: 3,
        background: { r: 197, g: 34, b: 40 }
      }
    })
      .png()
      .toBuffer();

    const createSpy = vi.fn().mockImplementation(async ({ data }: any) => ({
      id: "ad-webp-converted",
      pageKey: data.pageKey,
      section: data.section,
      bannerNumber: data.bannerNumber,
      nickname: data.nickname,
      title: data.title,
      linkUrl: data.linkUrl,
      imageUrl: null,
      contentType: data.contentType,
      sizeBytes: data.sizeBytes,
      isCurrent: true,
      createdAt: new Date(),
      updatedAt: new Date()
    }));

    vi.spyOn(prisma, "$transaction").mockImplementation(async (cb: any) =>
      cb({
        adBannerImage: {
          updateMany: vi.fn().mockResolvedValue({ count: 0 }),
          create: createSpy
        }
      })
    );
    vi.spyOn(prisma.auditLog, "create").mockResolvedValue({ id: "log-webp-1" } as any);

    const response = await invokeApp(app, {
      method: "POST",
      url: "/api/v1/admin/ad-banners",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        pageKey: "home",
        section: 1,
        bannerNumber: 1,
        contentType: "image/png",
        imageData: realPngBuffer.toString("base64")
      }
    });

    expect(response.status).toBe(201);
    expect(createSpy).toHaveBeenCalledTimes(1);
    const savedData = createSpy.mock.calls[0]?.[0]?.data;
    expect(savedData.contentType).toBe("image/webp");
    expect(Buffer.isBuffer(savedData.imageData)).toBe(true);
    expect(savedData.imageData.toString("ascii", 0, 4)).toBe("RIFF");
    expect(savedData.imageData.toString("ascii", 8, 12)).toBe("WEBP");
    expect(response.body.data.contentType).toBe("image/webp");
  });
});
