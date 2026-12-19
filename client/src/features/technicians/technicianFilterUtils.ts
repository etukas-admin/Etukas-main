import {
  matchesTechnicianRateBracket,
  TECHNICIAN_RATE_BRACKETS,
  type TechnicianRateBracketValue
} from "@etukas/shared";
import type { Technician } from "../../services/api";

export type DynamicFilterOption<T extends string | number = string> = {
  value: T;
  label: string;
  count: number;
};

const BASE_DISTANCE_THRESHOLDS = [5, 10, 15, 25, 40] as const;

export function buildDynamicDistanceOptions(
  technicians: readonly Technician[]
): DynamicFilterOption<number>[] {
  if (!technicians || technicians.length === 0) return [];

  const withCoords = technicians.filter((t) => typeof t.distanceKm === "number" && Number.isFinite(t.distanceKm));
  if (withCoords.length === 0) return [];

  const candidateSet = new Set<number>(BASE_DISTANCE_THRESHOLDS);
  for (const tech of withCoords) {
    if (typeof tech.serviceRadiusKm === "number" && Number.isFinite(tech.serviceRadiusKm) && tech.serviceRadiusKm > 40) {
      candidateSet.add(Math.round(tech.serviceRadiusKm));
    }
  }

  const sortedThresholds = Array.from(candidateSet).sort((a, b) => a - b);
  const options: DynamicFilterOption<number>[] = [];
  let prevCount = 0;

  for (const radius of sortedThresholds) {
    const count = withCoords.filter((t) => (t.distanceKm as number) <= radius).length;
    if (count === 0 || count === prevCount) continue;
    options.push({ value: radius, label: `Within ${radius} km`, count });
    prevCount = count;
  }

  return options;
}

export function buildDynamicAvailabilityOptions(
  technicians: readonly Technician[]
): DynamicFilterOption<"today" | "mon-sat" | "all-days">[] {
  if (!technicians || technicians.length === 0) return [];

  const candidates: Array<{
    value: "today" | "mon-sat" | "all-days";
    label: string;
    predicate: (tech: Technician) => boolean;
  }> = [
    { value: "today", label: "Available Today", predicate: (t) => Boolean(t.isAvailableToday) },
    {
      value: "mon-sat",
      label: "Mon - Sat Working",
      predicate: (t) => Array.isArray(t.availableDays) && t.availableDays.includes("Sat")
    },
    {
      value: "all-days",
      label: "All 7 Days (Incl. Sun)",
      predicate: (t) =>
        Array.isArray(t.availableDays) && (t.availableDays.length >= 7 || t.availableDays.includes("Sun"))
    }
  ];

  return candidates
    .map((c) => ({ value: c.value, label: c.label, count: technicians.filter(c.predicate).length }))
    .filter((o) => o.count > 0);
}

/**
 * Uses shared non-overlapping rate brackets (< 350, 350..500, > 500, daily <= 2000).
 */
export function buildDynamicChargeOptions(
  technicians: readonly Technician[]
): DynamicFilterOption<TechnicianRateBracketValue>[] {
  if (!technicians || technicians.length === 0) return [];

  return TECHNICIAN_RATE_BRACKETS.map((bracket) => ({
    value: bracket.value,
    label: bracket.label,
    count: technicians.filter((t) => matchesTechnicianRateBracket(t, bracket.value)).length
  })).filter((o) => o.count > 0);
}
