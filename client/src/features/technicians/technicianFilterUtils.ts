import type { Technician } from "../../services/api";

export type DynamicFilterOption<T extends string | number = string> = {
  value: T;
  label: string;
  count: number;
};

const BASE_DISTANCE_THRESHOLDS = [5, 10, 15, 25, 40] as const;

/**
 * Builds distance filter thresholds dynamically from the fetched technicians list,
 * keeping thresholds that cover at least 1 technician and trimming redundant trailing thresholds.
 */
export function buildDynamicDistanceOptions(
  technicians: readonly Technician[]
): DynamicFilterOption<number>[] {
  if (!technicians || technicians.length === 0) {
    return [];
  }

  const candidateSet = new Set<number>(BASE_DISTANCE_THRESHOLDS);
  for (const tech of technicians) {
    if (
      typeof tech.serviceRadiusKm === "number" &&
      Number.isFinite(tech.serviceRadiusKm) &&
      tech.serviceRadiusKm > 40
    ) {
      candidateSet.add(Math.round(tech.serviceRadiusKm));
    }
  }

  const sortedThresholds = Array.from(candidateSet).sort((a, b) => a - b);
  const options: DynamicFilterOption<number>[] = [];
  let prevCount = 0;

  for (const radius of sortedThresholds) {
    const count = technicians.filter((t) => (t.distanceKm ?? 0) <= radius).length;
    if (count === 0 || count === prevCount) continue;
    options.push({
      value: radius,
      label: `Within ${radius} km`,
      count
    });
    prevCount = count;
  }

  return options;
}

/**
 * Builds availability filter options dynamically based on technician schedules present.
 */
export function buildDynamicAvailabilityOptions(
  technicians: readonly Technician[]
): DynamicFilterOption<"today" | "mon-sat" | "all-days">[] {
  if (!technicians || technicians.length === 0) {
    return [];
  }

  const candidates: Array<{
    value: "today" | "mon-sat" | "all-days";
    label: string;
    predicate: (tech: Technician) => boolean;
  }> = [
    {
      value: "today",
      label: "Available Today",
      predicate: (t) => Boolean(t.isAvailableToday)
    },
    {
      value: "mon-sat",
      label: "Mon - Sat Working",
      predicate: (t) => Array.isArray(t.availableDays) && t.availableDays.includes("Sat")
    },
    {
      value: "all-days",
      label: "All 7 Days (Incl. Sun)",
      predicate: (t) =>
        Array.isArray(t.availableDays) &&
        (t.availableDays.length >= 7 || t.availableDays.includes("Sun"))
    }
  ];

  const options: DynamicFilterOption<"today" | "mon-sat" | "all-days">[] = [];
  for (const candidate of candidates) {
    const count = technicians.filter(candidate.predicate).length;
    if (count > 0) {
      options.push({
        value: candidate.value,
        label: candidate.label,
        count
      });
    }
  }

  return options;
}

/**
 * Builds hourly/daily charge brackets dynamically from live technician rates.
 */
export function buildDynamicChargeOptions(
  technicians: readonly Technician[]
): DynamicFilterOption<"under-350" | "350-500" | "above-500" | "daily-under-2000">[] {
  if (!technicians || technicians.length === 0) {
    return [];
  }

  const candidates: Array<{
    value: "under-350" | "350-500" | "above-500" | "daily-under-2000";
    label: string;
    predicate: (tech: Technician) => boolean;
  }> = [
    {
      value: "under-350",
      label: "Under ₹350 / hr",
      predicate: (t) => t.chargePerHour <= 350
    },
    {
      value: "350-500",
      label: "₹350 - ₹500 / hr",
      predicate: (t) => t.chargePerHour >= 350 && t.chargePerHour <= 500
    },
    {
      value: "above-500",
      label: "Above ₹500 / hr",
      predicate: (t) => t.chargePerHour > 500
    },
    {
      value: "daily-under-2000",
      label: "Daily: Under ₹2,000 / day",
      predicate: (t) => t.chargePerDay <= 2000
    }
  ];

  const options: DynamicFilterOption<
    "under-350" | "350-500" | "above-500" | "daily-under-2000"
  >[] = [];

  for (const candidate of candidates) {
    const count = technicians.filter(candidate.predicate).length;
    if (count > 0) {
      options.push({
        value: candidate.value,
        label: candidate.label,
        count
      });
    }
  }

  return options;
}
