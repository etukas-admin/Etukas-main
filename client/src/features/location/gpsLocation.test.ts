import { describe, expect, it } from "vitest";
import {
  buildGpsDeliveryAddress,
  classifyGeolocationError,
  GPS_ADDRESS_ID,
  GPS_PROMPT_SEEN_KEY,
  hasSeenGpsPrompt,
  markGpsPromptSeen,
  mergeGpsAddressIntoList,
  shouldRunStartupGpsOnPath
} from "./gpsLocation";
import { DEFAULT_CONSTRUCTION_SITE, type DeliveryAddress } from "./locationStore";

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    }
  };
}

describe("startup GPS location helpers", () => {
  it("classifies standard GeolocationPositionError codes", () => {
    expect(classifyGeolocationError(1)).toBe("permission_denied");
    expect(classifyGeolocationError(2)).toBe("gps_off");
    expect(classifyGeolocationError(3)).toBe("timeout");
    expect(classifyGeolocationError(undefined)).toBe("gps_off");
  });

  it("runs startup GPS only on customer-facing routes", () => {
    expect(shouldRunStartupGpsOnPath("/")).toBe(true);
    expect(shouldRunStartupGpsOnPath("/products")).toBe(true);
    expect(shouldRunStartupGpsOnPath("/products/cement")).toBe(true);
    expect(shouldRunStartupGpsOnPath("/about")).toBe(true);

    expect(shouldRunStartupGpsOnPath("/location")).toBe(false);
    expect(shouldRunStartupGpsOnPath("/login")).toBe(false);
    expect(shouldRunStartupGpsOnPath("/register")).toBe(false);
    expect(shouldRunStartupGpsOnPath("/partner-hub")).toBe(false);
    expect(shouldRunStartupGpsOnPath("/partner-dashboard")).toBe(false);
    expect(shouldRunStartupGpsOnPath("/admin-dashboard/overview")).toBe(false);
    expect(shouldRunStartupGpsOnPath("/track/order-123")).toBe(false);
  });

  it("tracks first-time GPS prompt dismissal in storage", () => {
    const storage = createMemoryStorage();
    expect(hasSeenGpsPrompt(storage)).toBe(false);

    markGpsPromptSeen(storage);
    expect(storage.getItem(GPS_PROMPT_SEEN_KEY)).toBe("1");
    expect(hasSeenGpsPrompt(storage)).toBe(true);
  });

  it("builds a GPS address and merges it without losing existing saved addresses", () => {
    const existingGps: DeliveryAddress = {
      ...DEFAULT_CONSTRUCTION_SITE,
      id: GPS_ADDRESS_ID,
      pricingScope: "district",
      radiusKm: 50
    };

    const nextGps = buildGpsDeliveryAddress(
      17.385,
      78.4867,
      {
        city: "Madhapur",
        district: "Hyderabad",
        state: "Telangana",
        postalCode: "500081",
        line1: "Madhapur, Hyderabad"
      },
      existingGps
    );

    expect(nextGps.id).toBe(GPS_ADDRESS_ID);
    expect(nextGps.city).toBe("Madhapur");
    expect(nextGps.district).toBe("Hyderabad");
    expect(nextGps.state).toBe("Telangana");
    expect(nextGps.pricingScope).toBe("district");
    expect(nextGps.radiusKm).toBe(50);

    const prepended = mergeGpsAddressIntoList([DEFAULT_CONSTRUCTION_SITE], nextGps);
    expect(prepended).toHaveLength(2);
    expect(prepended[0].id).toBe(GPS_ADDRESS_ID);

    const updatedInPlace = mergeGpsAddressIntoList([DEFAULT_CONSTRUCTION_SITE, existingGps], nextGps);
    expect(updatedInPlace).toHaveLength(2);
    expect(updatedInPlace[1].city).toBe("Madhapur");
  });
});
