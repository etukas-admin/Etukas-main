export const NETWORK_ERROR_EVENT = "etukas:network-error";
export const NETWORK_RECOVERED_EVENT = "etukas:network-recovered";

export type NetworkErrorDetail = {
  url?: string;
  message?: string;
};

const NETWORK_ERROR_MESSAGE_PATTERN =
  /failed to fetch|networkerror|load failed|network request failed|internet disconnected|err_internet_disconnected|offline/i;

export function notifyNetworkError(detail: NetworkErrorDetail = {}): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  try {
    if (typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent(NETWORK_ERROR_EVENT, { detail }));
    } else if (typeof Event === "function") {
      window.dispatchEvent(new Event(NETWORK_ERROR_EVENT));
    }
  } catch {
    // Ignore dispatch errors in non-DOM environments
  }
}

export function notifyNetworkRecovered(): void {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") {
    return;
  }
  try {
    window.dispatchEvent(new Event(NETWORK_RECOVERED_EVENT));
  } catch {
    // Ignore dispatch errors in non-DOM environments
  }
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (err instanceof Error && err.name === "AbortError") {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (err instanceof TypeError) {
    return true;
  }
  if (err instanceof Error && err.name !== "ApiError") {
    return NETWORK_ERROR_MESSAGE_PATTERN.test(err.message);
  }
  if (err && typeof err === "object" && "message" in err && !("status" in err)) {
    const msg = String((err as { message?: unknown }).message ?? "");
    return NETWORK_ERROR_MESSAGE_PATTERN.test(msg);
  }
  return false;
}

export async function checkApiConnectivity(
  healthUrl: string,
  timeoutMs = 4500
): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }
  if (typeof fetch !== "function") {
    return false;
  }

  const controller = typeof AbortController === "function" ? new AbortController() : undefined;
  const timer =
    controller && typeof globalThis.setTimeout === "function"
      ? globalThis.setTimeout(() => controller.abort(), timeoutMs)
      : undefined;

  try {
    const response = await fetch(healthUrl, {
      method: "GET",
      cache: "no-store",
      signal: controller?.signal
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    if (timer !== undefined && typeof globalThis.clearTimeout === "function") {
      globalThis.clearTimeout(timer);
    }
  }
}
