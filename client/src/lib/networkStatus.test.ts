import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkApiConnectivity,
  isLikelyNetworkError,
  NETWORK_ERROR_EVENT,
  NETWORK_RECOVERED_EVENT,
  notifyNetworkError,
  notifyNetworkRecovered
} from "./networkStatus";

describe("networkStatus", () => {
  const originalWindow = (globalThis as any).window;
  const originalNavigator = (globalThis as any).navigator;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: true },
      configurable: true
    });
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true
      });
    }
    if (originalNavigator === undefined) {
      delete (globalThis as any).navigator;
    } else {
      Object.defineProperty(globalThis, "navigator", {
        value: originalNavigator,
        configurable: true
      });
    }
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("identifies fetch failures and offline states while excluding AbortError and API HTTP errors", () => {
    const abortErr = new Error("Request was aborted");
    abortErr.name = "AbortError";
    expect(isLikelyNetworkError(abortErr)).toBe(false);

    const apiHttpErr = Object.assign(new Error("Unauthorized"), {
      name: "ApiError",
      status: 401
    });
    expect(isLikelyNetworkError(apiHttpErr)).toBe(false);

    expect(isLikelyNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isLikelyNetworkError(new Error("NetworkError when attempting to fetch resource."))).toBe(true);
    expect(isLikelyNetworkError(new Error("Load failed"))).toBe(true);
    expect(isLikelyNetworkError(new Error("Validation failed"))).toBe(false);

    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      configurable: true
    });
    expect(isLikelyNetworkError(new Error("Anything"))).toBe(true);
  });

  it("dispatches network error and recovery events on window", () => {
    const dispatched: string[] = [];
    Object.defineProperty(globalThis, "window", {
      value: {
        dispatchEvent: (event: Event) => {
          dispatched.push(event.type);
          return true;
        }
      },
      configurable: true
    });

    notifyNetworkError({ url: "/api/v1/products", message: "Failed to fetch" });
    notifyNetworkRecovered();

    expect(dispatched).toEqual([NETWORK_ERROR_EVENT, NETWORK_RECOVERED_EVENT]);
  });

  it("checks API connectivity accurately for offline, ok, and rejected fetch cases", async () => {
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      configurable: true
    });
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    expect(await checkApiConnectivity("https://example.test/api/v1/health")).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: true },
      configurable: true
    });
    fetchSpy.mockResolvedValueOnce({ ok: true });
    expect(await checkApiConnectivity("https://example.test/api/v1/health")).toBe(true);

    fetchSpy.mockResolvedValueOnce({ ok: false });
    expect(await checkApiConnectivity("https://example.test/api/v1/health")).toBe(false);

    fetchSpy.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    expect(await checkApiConnectivity("https://example.test/api/v1/health")).toBe(false);
  });
});
