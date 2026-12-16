import { describe, expect, it } from "vitest";
import type { Technician } from "../../services/api";
import {
  buildDynamicAvailabilityOptions,
  buildDynamicChargeOptions,
  buildDynamicDistanceOptions
} from "./technicianFilterUtils";

function makeTechnician(overrides: Partial<Technician> & Pick<Technician, "id">): Technician {
  return {
    partnerId: `TECH-${overrides.id}`,
    name: `Technician ${overrides.id}`,
    mobile: "9876543210",
    email: `${overrides.id}@example.com`,
    businessName: `Business ${overrides.id}`,
    primaryCategory: "plumber",
    categories: ["Plumber"],
    tagline: "Reliable service",
    addressLine1: "Main Road",
    city: "Kakinada",
    state: "Andhra Pradesh",
    postalCode: "533001",
    latitude: 16.9891,
    longitude: 82.2475,
    serviceRadiusKm: 25,
    distanceKm: 2,
    workingHours: "8:00 AM - 7:00 PM",
    availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    isAvailableToday: true,
    chargePerHour: 350,
    chargePerDay: 1800,
    avatar: "/images/technicians/plumber.webp",
    experienceYears: 5,
    rating: 4.8,
    reviewCount: 40,
    isAssured: true,
    createdAt: "2026-12-01T10:00:00.000Z",
    ...overrides
  };
}

describe("technicianFilterUtils", () => {
  it("returns empty option lists when no technicians exist", () => {
    expect(buildDynamicDistanceOptions([])).toEqual([]);
    expect(buildDynamicAvailabilityOptions([])).toEqual([]);
    expect(buildDynamicChargeOptions([])).toEqual([]);
  });

  it("builds dynamic distance thresholds without redundant trailing buckets", () => {
    const singleNearby = [makeTechnician({ id: "t1", distanceKm: 0.5, serviceRadiusKm: 25 })];
    expect(buildDynamicDistanceOptions(singleNearby)).toEqual([
      { value: 5, label: "Within 5 km", count: 1 }
    ]);

    const mixedDistances = [
      makeTechnician({ id: "t1", distanceKm: 3, serviceRadiusKm: 25 }),
      makeTechnician({ id: "t2", distanceKm: 12, serviceRadiusKm: 25 }),
      makeTechnician({ id: "t3", distanceKm: 34, serviceRadiusKm: 50 })
    ];
    expect(buildDynamicDistanceOptions(mixedDistances)).toEqual([
      { value: 5, label: "Within 5 km", count: 1 },
      { value: 15, label: "Within 15 km", count: 2 },
      { value: 40, label: "Within 40 km", count: 3 }
    ]);
  });

  it("builds dynamic availability and charge brackets from live technician schedules and rates", () => {
    const technicians = [
      makeTechnician({
        id: "t1",
        isAvailableToday: true,
        availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        chargePerHour: 350,
        chargePerDay: 1800
      }),
      makeTechnician({
        id: "t2",
        isAvailableToday: false,
        availableDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        chargePerHour: 600,
        chargePerDay: 2500
      })
    ];

    expect(buildDynamicAvailabilityOptions(technicians)).toEqual([
      { value: "today", label: "Available Today", count: 1 },
      { value: "mon-sat", label: "Mon - Sat Working", count: 2 },
      { value: "all-days", label: "All 7 Days (Incl. Sun)", count: 1 }
    ]);

    expect(buildDynamicChargeOptions(technicians)).toEqual([
      { value: "under-350", label: "Under ₹350 / hr", count: 1 },
      { value: "350-500", label: "₹350 - ₹500 / hr", count: 1 },
      { value: "above-500", label: "Above ₹500 / hr", count: 1 },
      { value: "daily-under-2000", label: "Daily: Under ₹2,000 / day", count: 1 }
    ]);
  });
});
