import {
  DEFAULT_CONSTRUCTION_SITE,
  getDeliveryAddresses,
  saveDeliveryAddresses,
  type DeliveryAddress
} from "./locationStore";

export const GPS_ADDRESS_ID = "device-gps-location";
export const GPS_PROMPT_SEEN_KEY = "etukas_gps_prompt_seen_v1";

export type GpsFailureReason = "gps_off" | "permission_denied" | "timeout" | "unsupported";

export type GpsLocationResult =
  | { ok: true; address: DeliveryAddress }
  | { ok: false; reason: GpsFailureReason };

export type ReverseGeocodePlace = {
  city: string;
  district: string;
  state: string;
  postalCode: string;
  line1: string;
};

const EXCLUDED_STARTUP_PREFIXES = [
  "/location",
  "/login",
  "/register",
  "/partner-hub",
  "/partner-dashboard",
  "/seller",
  "/seller-hub",
  "/admin",
  "/admin-dashboard",
  "/driver",
  "/track"
] as const;

export function classifyGeolocationError(code: number | null | undefined): GpsFailureReason {
  if (code === 1) return "permission_denied";
  if (code === 3) return "timeout";
  return "gps_off";
}

export function shouldRunStartupGpsOnPath(pathname: string): boolean {
  const normalized = pathname.trim().toLowerCase();
  return !EXCLUDED_STARTUP_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

function resolveStorage(
  storage?: Pick<Storage, "getItem" | "setItem"> | null
): Pick<Storage, "getItem" | "setItem"> | null {
  if (storage !== undefined) {
    return storage;
  }
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function hasSeenGpsPrompt(storage?: Pick<Storage, "getItem"> | null): boolean {
  const target = storage !== undefined ? storage : resolveStorage();
  if (!target) {
    return false;
  }
  try {
    return target.getItem(GPS_PROMPT_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markGpsPromptSeen(storage?: Pick<Storage, "setItem"> | null): void {
  const target = storage !== undefined ? storage : resolveStorage();
  if (!target) {
    return;
  }
  try {
    target.setItem(GPS_PROMPT_SEEN_KEY, "1");
  } catch {
    // Ignore storage write failures when cookies/storage are restricted.
  }
}

export function buildGpsDeliveryAddress(
  latitude: number,
  longitude: number,
  place: Partial<ReverseGeocodePlace>,
  existing?: DeliveryAddress
): DeliveryAddress {
  const city = place.city?.trim() || "GPS Location";
  const district = place.district?.trim() || existing?.district || city;
  const state = place.state?.trim() || existing?.state || DEFAULT_CONSTRUCTION_SITE.state || "Andhra Pradesh";
  const postalCode = place.postalCode?.trim() || existing?.postalCode || "";
  const line1 =
    place.line1?.trim() ||
    `${city} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;

  return {
    id: GPS_ADDRESS_ID,
    label: existing?.label ?? "Construction Site",
    recipient: existing?.recipient ?? "Site Contact",
    siteName: "Current GPS Location",
    line1,
    line2: existing?.line2 ?? "",
    landmark: existing?.landmark ?? "",
    city,
    district,
    state,
    postalCode,
    latitude,
    longitude,
    pricingScope: existing?.pricingScope ?? "radius_25km",
    radiusKm: existing?.radiusKm ?? 25
  };
}

export function mergeGpsAddressIntoList(
  addresses: DeliveryAddress[],
  gpsAddress: DeliveryAddress
): DeliveryAddress[] {
  const existingIndex = addresses.findIndex((addr) => addr.id === GPS_ADDRESS_ID);
  if (existingIndex >= 0) {
    return addresses.map((addr, index) => (index === existingIndex ? gpsAddress : addr));
  }
  return [gpsAddress, ...addresses];
}

export async function reverseGeocodeCoords(
  latitude: number,
  longitude: number,
  timeoutMs = 4500
): Promise<ReverseGeocodePlace> {
  const fallback: ReverseGeocodePlace = {
    city: "GPS Location",
    district: "",
    state: "",
    postalCode: "",
    line1: `GPS Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
  };

  if (typeof fetch !== "function") {
    return fallback;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
      { signal: controller.signal }
    );
    if (!response.ok) {
      return fallback;
    }

    const data = (await response.json()) as {
      display_name?: string;
      address?: {
        village?: string;
        suburb?: string;
        town?: string;
        city?: string;
        state_district?: string;
        county?: string;
        state?: string;
        postcode?: string;
      };
    };

    const city =
      data.address?.village ||
      data.address?.suburb ||
      data.address?.town ||
      data.address?.city ||
      data.display_name?.split(",")[0]?.trim() ||
      fallback.city;

    const rawDistrict = data.address?.state_district || data.address?.county || "";
    const district = rawDistrict.replace(" District", "").trim();
    const state = data.address?.state?.trim() || "";
    const postalCode = data.address?.postcode?.trim() || "";
    const line1 =
      data.display_name?.split(",").slice(0, 3).join(",").trim() ||
      `${city} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;

    return { city, district, state, postalCode, line1 };
  } catch {
    return fallback;
  } finally {
    window.clearTimeout(timer);
  }
}

export function detectCurrentGpsLocation(options?: {
  timeoutMs?: number;
}): Promise<GpsLocationResult> {
  const timeoutMs = options?.timeoutMs ?? 7000;

  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ ok: false, reason: "unsupported" });
  }

  return new Promise<GpsLocationResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const place = await reverseGeocodeCoords(coords.latitude, coords.longitude);
        const existingList = getDeliveryAddresses();
        const existingGps = existingList.find((addr) => addr.id === GPS_ADDRESS_ID);
        const gpsAddress = buildGpsDeliveryAddress(
          coords.latitude,
          coords.longitude,
          place,
          existingGps
        );
        const updatedList = mergeGpsAddressIntoList(existingList, gpsAddress);
        saveDeliveryAddresses(updatedList, gpsAddress.id);
        resolve({ ok: true, address: gpsAddress });
      },
      (err) => {
        resolve({ ok: false, reason: classifyGeolocationError(err?.code) });
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 60000
      }
    );
  });
}
