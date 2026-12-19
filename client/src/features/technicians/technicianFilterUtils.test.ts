import { describe, expect, it } from "vitest";
import {
  computeTechnicianBayesianRating,
  computeTechnicianBookingEstimate,
  deriveTimeSlotsForWorkingHours
} from "@etukas/shared";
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
    pricingMode: "HOURLY",
    visitCharge: 199,
    crewSize: 1,
    addressLine1: "Main Road",
    city: "Vijayawada",
    state: "Andhra Pradesh",
    postalCode: "520001",
    latitude: 16.5062,
    longitude: 80.648,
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

describe("technicianFilterUtils & shared helpers", () => {
  it("returns empty option lists when no technicians exist", () => {
    expect(buildDynamicDistanceOptions([])).toEqual([]);
    expect(buildDynamicAvailabilityOptions([])).toEqual([]);
    expect(buildDynamicChargeOptions([])).toEqual([]);
  });

  it("builds dynamic distance thresholds without redundant trailing buckets", () => {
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

  it("uses non-overlapping rate brackets so ₹350/hr only matches ₹350 - ₹500", () => {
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
      { value: "350-500", label: "₹350 - ₹500 / hr", count: 1 },
      { value: "above-500", label: "Above ₹500 / hr", count: 1 },
      { value: "daily-under-2000", label: "Daily: Up to ₹2,000 / day", count: 1 }
    ]);
  });

  it("computes Bayesian rating, booking estimates, and working-hour slots", () => {
    expect(computeTechnicianBayesianRating(5, 0)).toBe(4.1);
    expect(computeTechnicianBayesianRating(5, 5)).toBe(4.55);

    expect(
      computeTechnicianBookingEstimate({
        bookingType: "HOURLY",
        chargePerHour: 350,
        chargePerDay: 1800,
        visitCharge: 199,
        estimatedHours: 3
      })
    ).toBe(1050);
    expect(
      computeTechnicianBookingEstimate({
        bookingType: "DAILY",
        chargePerHour: 350,
        chargePerDay: 1800,
        visitCharge: 199
      })
    ).toBe(1800);
    expect(
      computeTechnicianBookingEstimate({
        bookingType: "VISIT_INSPECTION",
        chargePerHour: 350,
        chargePerDay: 1800,
        visitCharge: 199
      })
    ).toBe(199);

    expect(deriveTimeSlotsForWorkingHours("24/7 (Emergency Available)").some((s) => s.includes("Night"))).toBe(true);
    expect(deriveTimeSlotsForWorkingHours("7:00 AM - 4:00 PM (Early Shift)").some((s) => s.includes("Early"))).toBe(true);
  });
});
