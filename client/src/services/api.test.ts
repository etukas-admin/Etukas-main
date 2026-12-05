import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  normalizeApiBase,
  parseJsonResponse,
  ApiError,
  marketplaceApi,
  setSession,
  getStoredUser,
  clearSession
} from "./api";

describe("api service", () => {
  describe("normalizeApiBase", () => {
    it("defaults to /api/v1 when undefined or empty string", () => {
      expect(normalizeApiBase(undefined)).toBe("/api/v1");
      expect(normalizeApiBase("")).toBe("/api/v1");
      expect(normalizeApiBase("   ")).toBe("/api/v1");
    });

    it("normalizes relative paths to end with /api/v1", () => {
      expect(normalizeApiBase("/api/v1")).toBe("/api/v1");
      expect(normalizeApiBase("/api/v1/")).toBe("/api/v1");
      expect(normalizeApiBase("/api")).toBe("/api/v1");
      expect(normalizeApiBase("/api/")).toBe("/api/v1");
    });

    it("normalizes absolute URLs to include /api/v1", () => {
      expect(normalizeApiBase("https://backend.vercel.app")).toBe("https://backend.vercel.app/api/v1");
      expect(normalizeApiBase("https://backend.vercel.app/")).toBe("https://backend.vercel.app/api/v1");
      expect(normalizeApiBase("https://backend.vercel.app/api")).toBe("https://backend.vercel.app/api/v1");
      expect(normalizeApiBase("https://backend.vercel.app/api/")).toBe("https://backend.vercel.app/api/v1");
      expect(normalizeApiBase("https://backend.vercel.app/api/v1")).toBe("https://backend.vercel.app/api/v1");
      expect(normalizeApiBase("https://backend.vercel.app/api/v1/")).toBe("https://backend.vercel.app/api/v1");
    });
  });

  describe("parseJsonResponse", () => {
    it("parses valid JSON response", async () => {
      const mockResponse = new Response(JSON.stringify({ ok: true, data: { status: "ok" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });

      const result = await parseJsonResponse(mockResponse, "https://example.com/api/v1/health");
      expect(result).toEqual({ ok: true, data: { status: "ok" } });
    });

    it("detects HTML responses and throws diagnostic ApiError instead of syntax error", async () => {
      const htmlBody = `<!doctype html>
<html>
  <head><title>Etukas Marketplace</title></head>
  <body><div id="root"></div></body>
</html>`;

      const makeHtmlResponse = () =>
        new Response(htmlBody, {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" }
        });

      await expect(
        parseJsonResponse(makeHtmlResponse(), "https://frontend.vercel.app/api/v1/auth/login")
      ).rejects.toThrowError(
        /Backend API returned an HTML page \(HTTP 200\) instead of JSON/
      );

      let caughtError: unknown;
      try {
        await parseJsonResponse(makeHtmlResponse(), "https://frontend.vercel.app/api/v1/auth/login");
      } catch (err) {
        caughtError = err;
      }
      expect(caughtError).toBeInstanceOf(ApiError);
      const apiErr = caughtError as ApiError;
      expect(apiErr.code).toBe("NON_JSON_RESPONSE");
      expect(apiErr.status).toBe(200);
      expect(apiErr.message).toContain("VITE_API_URL");
    });

    it("reports HTTP status when a non-JSON error page is returned", async () => {
      const mockResponse = new Response("404 Not Found", {
        status: 404,
        headers: { "Content-Type": "text/plain" }
      });

      await expect(
        parseJsonResponse(mockResponse, "https://backend.vercel.app/api/v1/unknown")
      ).rejects.toThrowError(/Invalid JSON response \(HTTP 404\)/);
    });
  });

  describe("login error handling", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
      if (typeof localStorage !== "undefined") localStorage.clear();
    });

    it("handles HTML responses during login with informative error message", async () => {
      // Mock fetch returning HTML (e.g. frontend SPA rewrite)
      vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response("<!doctype html><html><body>Frontend SPA</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" }
        })
      );

      await expect(
        marketplaceApi.login({ identifier: "seller.demo@etukas.local", password: "Password@123" })
      ).rejects.toThrowError(/Backend API returned an HTML page/);
    });
  });

  describe("AbortSignal and request cancellation", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("immediately rejects with AbortError when signal is pre-aborted", async () => {
      const controller = new AbortController();
      controller.abort();

      await expect(
        marketplaceApi.categories({ signal: controller.signal })
      ).rejects.toThrowError(/aborted/);
    });

    it("forwards AbortSignal to fetch and propagates AbortError when aborted in-flight", async () => {
      const controller = new AbortController();

      vi.spyOn(globalThis, "fetch").mockImplementation((_url, init) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("The operation was aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      });

      const promise = marketplaceApi.products(undefined, { signal: controller.signal });
      controller.abort();

      await expect(promise).rejects.toThrowError(/aborted/);
    });
  });

  describe("automatic token refresh and expired session cleanup", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
      clearSession();
    });

    it("refreshes access token on 401 and retries the original request", async () => {
      const storage = new Map<string, string>();
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
        removeItem: (k: string) => storage.delete(k),
        clear: () => storage.clear()
      });

      setSession("expired-access-token", "csrf-1", {
        id: "u-1",
        name: "Test User",
        email: "test@example.com",
        roles: ["CUSTOMER"]
      });

      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ ok: false, error: { code: "UNAUTHENTICATED", message: "Expired" } }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ ok: true, data: { accessToken: "fresh-access-token", csrfToken: "csrf-2" } }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              ok: true,
              data: { id: "u-1", name: "Test User", email: "test@example.com", roles: ["CUSTOMER"] }
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );

      const me = await marketplaceApi.me();
      expect(me.id).toBe("u-1");
      expect(fetchSpy).toHaveBeenCalledTimes(3);
      expect(String(fetchSpy.mock.calls[1][0])).toContain("/auth/refresh");
      const retryHeaders = new Headers(fetchSpy.mock.calls[2][1]?.headers);
      expect(retryHeaders.get("Authorization")).toBe("Bearer fresh-access-token");
    });

    it("clears stored user and tokens when refresh fails on 401", async () => {
      const storage = new Map<string, string>();
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => storage.set(k, v),
        removeItem: (k: string) => storage.delete(k),
        clear: () => storage.clear()
      });
      vi.stubGlobal("window", {
        localStorage: {
          getItem: (k: string) => storage.get(k) ?? null,
          setItem: (k: string, v: string) => storage.set(k, v),
          removeItem: (k: string) => storage.delete(k),
          clear: () => storage.clear()
        },
        dispatchEvent: vi.fn()
      });

      setSession("expired-access-token", "csrf-1", {
        id: "u-1",
        name: "Test User",
        email: "test@example.com",
        roles: ["CUSTOMER"]
      });
      expect(getStoredUser()?.id).toBe("u-1");

      vi.spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ ok: false, error: { code: "UNAUTHENTICATED", message: "Expired" } }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ ok: false, error: { code: "UNAUTHENTICATED", message: "Refresh invalid" } }),
            { status: 401, headers: { "Content-Type": "application/json" } }
          )
        );

      await expect(marketplaceApi.me()).rejects.toThrow();
      expect(getStoredUser()).toBeNull();
      expect(storage.get("etukas_access_token")).toBeUndefined();
    });
  });
});
