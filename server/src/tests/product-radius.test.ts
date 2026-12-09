import { describe, expect, it } from "vitest";
import {
  calculateDistanceKm,
  evaluateProductDeliveryRange,
  resolveEffectiveDeliveryRadiusKm,
  selectDynamicRadiusListings
} from "../utils/geo.js";

describe("Product Delivery Radius Filtering", () => {
  // Kakinada coordinates
  const kakinadaLat = 16.9891;
  const kakinadaLng = 82.2475;

  // Samalkot (~12 km from Kakinada)
  const samalkotLat = 17.0531;
  const samalkotLng = 82.1695;

  // Rajahmundry (~52 km from Kakinada)
  const rajahmundryLat = 17.0005;
  const rajahmundryLng = 81.804;

  // Hyderabad (~412 km from Kakinada)
  const hyderabadLat = 17.4849;
  const hyderabadLng = 78.4138;

  it("computes accurate Haversine distances in km", () => {
    const distSamalkot = calculateDistanceKm(kakinadaLat, kakinadaLng, samalkotLat, samalkotLng);
    expect(distSamalkot).toBeGreaterThan(8);
    expect(distSamalkot).toBeLessThan(15);

    const distHyderabad = calculateDistanceKm(kakinadaLat, kakinadaLng, hyderabadLat, hyderabadLng);
    expect(distHyderabad).toBeGreaterThan(390);
    expect(distHyderabad).toBeLessThan(430);
  });

  it("prioritizes product-level deliveryRadiusKm over store default serviceRadiusKm and supports 500+ km up to 5000 km", () => {
    expect(resolveEffectiveDeliveryRadiusKm(10, 30)).toBe(10);
    expect(resolveEffectiveDeliveryRadiusKm(80, 25)).toBe(80);
    expect(resolveEffectiveDeliveryRadiusKm(500, 25)).toBe(500);
    expect(resolveEffectiveDeliveryRadiusKm(1000, 25)).toBe(1000);
    expect(resolveEffectiveDeliveryRadiusKm(2000, 25)).toBe(2000);
    expect(resolveEffectiveDeliveryRadiusKm(9999, 25)).toBe(5000);
    expect(resolveEffectiveDeliveryRadiusKm(null, 40)).toBe(40);
    expect(resolveEffectiveDeliveryRadiusKm(undefined, undefined)).toBe(25);
  });

  it("shows product when customer is inside partner-configured radius and hides when outside", () => {
    // Partner in Kakinada sets 15 km radius for bricks
    const nearCustomer = evaluateProductDeliveryRange({
      customerLat: samalkotLat,
      customerLng: samalkotLng,
      storeLat: kakinadaLat,
      storeLng: kakinadaLng,
      productRadiusKm: 15,
      storeRadiusKm: 25
    });
    expect(nearCustomer.isDeliverable).toBe(true);
    expect(nearCustomer.deliveryRadiusKm).toBe(15);
    expect(nearCustomer.distanceKm).toBeLessThanOrEqual(15);

    // Same store, customer in Rajahmundry (~47 km away) should NOT see the 15 km product
    const farCustomer = evaluateProductDeliveryRange({
      customerLat: rajahmundryLat,
      customerLng: rajahmundryLng,
      storeLat: kakinadaLat,
      storeLng: kakinadaLng,
      productRadiusKm: 15,
      storeRadiusKm: 25
    });
    expect(farCustomer.isDeliverable).toBe(false);
    expect(farCustomer.distanceKm).toBeGreaterThan(15);

    // If partner sets 60 km radius on another product (e.g. bulk cement), Rajahmundry customer DOES see it
    const extendedRadius = evaluateProductDeliveryRange({
      customerLat: rajahmundryLat,
      customerLng: rajahmundryLng,
      storeLat: kakinadaLat,
      storeLng: kakinadaLng,
      productRadiusKm: 60,
      storeRadiusKm: 25
    });
    expect(extendedRadius.isDeliverable).toBe(true);
    expect(extendedRadius.deliveryRadiusKm).toBe(60);

    // Hyderabad customer (~412 km) still does not see it
    const veryFarCustomer = evaluateProductDeliveryRange({
      customerLat: hyderabadLat,
      customerLng: hyderabadLng,
      storeLat: kakinadaLat,
      storeLng: kakinadaLng,
      productRadiusKm: 60,
      storeRadiusKm: 25
    });
    expect(veryFarCustomer.isDeliverable).toBe(false);
  });

  it("falls back to city matching for legacy stores missing GPS coordinates", () => {
    const sameCity = evaluateProductDeliveryRange({
      customerLat: kakinadaLat,
      customerLng: kakinadaLng,
      customerCity: "Kakinada",
      storeLat: null,
      storeLng: null,
      storeCity: "Kakinada Rural",
      productRadiusKm: 20
    });
    expect(sameCity.isDeliverable).toBe(true);
    expect(sameCity.distanceKm).toBeNull();

    const differentCity = evaluateProductDeliveryRange({
      customerLat: kakinadaLat,
      customerLng: kakinadaLng,
      customerCity: "Kakinada",
      storeLat: null,
      storeLng: null,
      storeCity: "Hyderabad",
      productRadiusKm: 20
    });
    expect(differentCity.isDeliverable).toBe(false);
  });

  it("progressively expands dynamic radius (25 -> 40 -> 60 -> 100 -> 500+) and always includes 500+ km manufacturers", () => {
    const local12 = { id: "local-12", distanceKm: 12, deliveryRadiusKm: 25 };
    const mid35 = { id: "mid-35", distanceKm: 35, deliveryRadiusKm: 40 };
    const mid55 = { id: "mid-55", distanceKm: 55, deliveryRadiusKm: 60 };
    const far88 = { id: "far-88", distanceKm: 88, deliveryRadiusKm: 100 };
    const mfg650 = { id: "mfg-650", distanceKm: 650, deliveryRadiusKm: 1000 };

    // 1. Local seller within 25 km stops at 25 km tier AND includes 500+ km manufacturer
    const res25 = selectDynamicRadiusListings([local12, mid35, mfg650], true);
    expect(res25.appliedRadiusKm).toBe(25);
    expect(res25.radiusExpanded).toBe(false);
    expect(res25.includesLongRangeManufacturers).toBe(true);
    expect(res25.items.map((i) => i.id)).toEqual(["local-12", "mfg-650"]);

    // 2. No seller within 25 km -> expands to 40 km
    const res40 = selectDynamicRadiusListings([mid35, mid55, mfg650], true);
    expect(res40.appliedRadiusKm).toBe(40);
    expect(res40.radiusExpanded).toBe(true);
    expect(res40.items.map((i) => i.id)).toEqual(["mid-35", "mfg-650"]);

    // 3. No seller within 40 km -> expands to 60 km
    const res60 = selectDynamicRadiusListings([mid55, far88, mfg650], true);
    expect(res60.appliedRadiusKm).toBe(60);
    expect(res60.radiusExpanded).toBe(true);
    expect(res60.items.map((i) => i.id)).toEqual(["mid-55", "mfg-650"]);

    // 4. No seller within 60 km -> expands to 100 km
    const res100 = selectDynamicRadiusListings([far88, mfg650], true);
    expect(res100.appliedRadiusKm).toBe(100);
    expect(res100.radiusExpanded).toBe(true);
    expect(res100.items.map((i) => i.id)).toEqual(["far-88", "mfg-650"]);

    // 5. Only 500+ km manufacturer available -> expands to 1000 km tier and displays it
    const res1000 = selectDynamicRadiusListings([mfg650], true);
    expect(res1000.appliedRadiusKm).toBe(1000);
    expect(res1000.radiusExpanded).toBe(true);
    expect(res1000.items.map((i) => i.id)).toEqual(["mfg-650"]);
  });
});
