import { TECHNICIAN_TRADES } from "@etukas/shared";

export type TechnicianAvatar = {
  id: string;
  label: string;
  category: string;
  url: string;
  badge: string;
  bgColor: string;
};

// Derived from the single source of truth in @etukas/shared (unique avatars shown for picker)
export const TECHNICIAN_AVATARS: TechnicianAvatar[] = Array.from(
  new Map(
    TECHNICIAN_TRADES.map((t) => [
      t.avatar,
      {
        id: t.slug,
        label: t.avatarLabel,
        category: t.name,
        url: t.avatar,
        badge: t.badge,
        bgColor: t.bgColor
      }
    ])
  ).values()
);

export const AVAILABLE_SKILLS: string[] = [
  ...TECHNICIAN_TRADES.filter((t) => t.slug !== "others").map((t) => t.name),
  "Demolition & Core Cutting",
  "Construction Supervisor",
  "Fabrication Worker",
  "AC & Appliance Repair",
  "Others"
];

export const DISTANCE_OPTIONS = [
  { value: 10, label: "10 km (Local Area)" },
  { value: 25, label: "25 km (Standard City)" },
  { value: 40, label: "40 km (Extended District)" },
  { value: 60, label: "60 km (Cross-District)" }
];

export const WORKING_HOUR_OPTIONS = [
  "8:00 AM - 6:00 PM (Standard)",
  "9:00 AM - 8:00 PM (Extended Hours)",
  "7:00 AM - 4:00 PM (Early Shift)",
  "24/7 (Emergency Available)"
];

export const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
