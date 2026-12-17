import { z } from "zod";

export const ANALYTICS_CATEGORY_KEYS = [
  "cement",
  "tmt-steel",
  "tiles-flooring",
  "electricals",
  "bricks-blocks",
  "sand-aggregates",
  "stones-aggregates",
  "stores",
  "technicians",
  "home",
  "general"
] as const;

export type AnalyticsCategoryKey = (typeof ANALYTICS_CATEGORY_KEYS)[number];

export const ANALYTICS_CATEGORY_LABELS: Record<AnalyticsCategoryKey, string> = {
  cement: "Cement",
  "tmt-steel": "TMT Steel",
  "tiles-flooring": "Tiles & Marbles",
  electricals: "Electricals",
  "bricks-blocks": "Bricks & Blocks",
  "sand-aggregates": "Sand & River Sand",
  "stones-aggregates": "Crushed Stone & Aggregates",
  stores: "Local Stores",
  technicians: "Technicians & Services",
  home: "Home / Storefront",
  general: "General Browsing"
};

export const ANALYTICS_IGNORED_PATH_PREFIXES = [
  "/admin-dashboard",
  "/admin",
  "/driver",
  "/track"
] as const;

export function shouldTrackAnalyticsPath(rawPath: string): boolean {
  const pathname = (rawPath || "/").split("?")[0].trim().toLowerCase() || "/";
  return !ANALYTICS_IGNORED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function classifyAnalyticsCategory(rawPath: string): AnalyticsCategoryKey {
  const normalized = (rawPath || "/").trim().toLowerCase();
  const [pathnameRaw, queryRaw = ""] = normalized.split("?");
  const pathname = pathnameRaw || "/";

  if (pathname === "/" || pathname === "") {
    return "home";
  }

  const combined = `${pathname} ${queryRaw}`;

  if (
    pathname.startsWith("/products/cement") ||
    pathname.startsWith("/categories/cement") ||
    /\bcategory=cement\b/i.test(combined) ||
    /cement/.test(queryRaw)
  ) {
    return "cement";
  }

  if (
    pathname.startsWith("/categories/tmt-steel") ||
    pathname.startsWith("/guides/tmt-bars") ||
    /\bcategory=tmt\b/i.test(combined) ||
    /tmt-steel|tmt_steel|\btmt\b/.test(combined)
  ) {
    return "tmt-steel";
  }

  if (
    pathname.startsWith("/products/tiles-flooring") ||
    pathname.startsWith("/products/tiles-marbles") ||
    pathname.startsWith("/categories/tiles-flooring") ||
    pathname.startsWith("/categories/tiles-marbles") ||
    /tiles|marble|granite|sanitary/.test(combined)
  ) {
    return "tiles-flooring";
  }

  if (
    pathname.startsWith("/products/electricals") ||
    pathname.startsWith("/categories/electricals") ||
    /electrical|wiring|switchgear|cables|lighting/.test(combined)
  ) {
    return "electricals";
  }

  if (
    pathname.startsWith("/products/bricks-blocks") ||
    pathname.startsWith("/categories/bricks-blocks") ||
    /bricks|blocks|aac/.test(combined)
  ) {
    return "bricks-blocks";
  }

  if (
    pathname.startsWith("/products/sand-aggregates") ||
    pathname.startsWith("/categories/sand-aggregates") ||
    /\bsand\b|m-sand|p-sand|river-sand/.test(combined)
  ) {
    return "sand-aggregates";
  }

  if (
    pathname.startsWith("/products/stones-aggregates") ||
    pathname.startsWith("/categories/stones-aggregates") ||
    /stone|aggregate|metal|jelly|grit/.test(combined)
  ) {
    return "stones-aggregates";
  }

  if (pathname.startsWith("/stores")) {
    return "stores";
  }

  if (pathname.startsWith("/technicians")) {
    return "technicians";
  }

  return "general";
}

const optionalLocationText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

export const analyticsVisitSchema = z.object({
  sessionKey: z.string().trim().min(8).max(80),
  visitorId: z.string().trim().min(8).max(80),
  path: z.string().trim().min(1).max(300),
  pageTitle: optionalLocationText(180),
  referrer: optionalLocationText(300),
  deviceType: z.enum(["mobile", "tablet", "desktop"]).default("desktop"),
  platform: z.enum(["web", "android", "ios", "pwa"]).default("web"),
  city: optionalLocationText(120),
  district: optionalLocationText(120),
  state: optionalLocationText(120),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable()
});

export type AnalyticsVisitInput = z.infer<typeof analyticsVisitSchema>;

export const analyticsHeartbeatSchema = z.object({
  sessionKey: z.string().trim().min(8).max(80),
  visitorId: z.string().trim().min(8).max(80),
  pageViewId: z.string().trim().min(1).max(80).optional().nullable(),
  path: z.string().trim().min(1).max(300).optional(),
  deltaSeconds: z.number().int().min(0).max(1800),
  city: optionalLocationText(120),
  district: optionalLocationText(120),
  state: optionalLocationText(120),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  isEnding: z.boolean().optional()
});

export type AnalyticsHeartbeatInput = z.infer<typeof analyticsHeartbeatSchema>;

export const analyticsRangeSchema = z.enum(["7d", "30d", "90d", "all"]).default("30d");
export type AdminAnalyticsRange = z.infer<typeof analyticsRangeSchema>;

export type AdminCustomerLocation = {
  city: string | null;
  district: string | null;
  state: string | null;
  postalCode: string | null;
  label: string | null;
  latitude: number | null;
  longitude: number | null;
  source: "address" | "signup" | "order" | "visit" | "unknown";
};

export type AdminCustomerRecord = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  isActive: boolean;
  joinedAt: string;
  lastActiveAt: string | null;
  location: AdminCustomerLocation;
  savedAddressesCount: number;
  visitsCount: number;
  totalTimeSpentSeconds: number;
  lastBrowsedCategory: string | null;
  ordersCount: number;
  totalSpendMinor: number;
  lastOrderAt: string | null;
};

export type AdminCustomersSummary = {
  totalCustomers: number;
  newLast7Days: number;
  activeLast30Days: number;
  customersWithLocation: number;
  customersWithOrders: number;
};

export type AdminCustomersResponse = {
  summary: AdminCustomersSummary;
  customers: AdminCustomerRecord[];
};

export type AdminAnalyticsSummary = {
  totalVisits: number;
  uniqueVisitors: number;
  returningVisitors: number;
  totalPageViews: number;
  avgTimeSpentSeconds: number;
  totalTimeSpentSeconds: number;
  avgPagesPerVisit: number;
  activeVisitorsNow: number;
  customerSignupsInRange: number;
  totalRegisteredCustomers: number;
  signupConversionPct: number;
};

export type AdminDailyTrafficPoint = {
  date: string;
  label: string;
  visits: number;
  uniqueVisitors: number;
  pageViews: number;
  avgTimeSeconds: number;
  signups: number;
};

export type AdminHourlyTrafficPoint = {
  hour: number;
  label: string;
  visits: number;
  avgTimeSeconds: number;
};

export type AdminCategoryAnalyticsItem = {
  categoryKey: string;
  categoryLabel: string;
  visits: number;
  uniqueVisitors: number;
  pageViews: number;
  totalTimeSeconds: number;
  avgTimeSeconds: number;
  sharePct: number;
};

export type AdminLocationAnalyticsItem = {
  city: string;
  state: string | null;
  visits: number;
  uniqueVisitors: number;
  avgTimeSeconds: number;
  sharePct: number;
};

export type AdminDeviceAnalyticsItem = {
  deviceType: string;
  visits: number;
  sharePct: number;
  avgTimeSeconds: number;
};

export type AdminTopPageItem = {
  path: string;
  categoryKey: string;
  categoryLabel: string;
  views: number;
  avgTimeSeconds: number;
};

export type AdminRecentVisitItem = {
  id: string;
  visitorId: string;
  isAuthenticated: boolean;
  customerName: string | null;
  customerMobile: string | null;
  customerEmail: string | null;
  city: string | null;
  state: string | null;
  entryPath: string;
  lastPath: string;
  categoryInterest: string;
  categoryLabel: string;
  deviceType: string;
  platform: string;
  pageViewsCount: number;
  durationSeconds: number;
  startedAt: string;
  lastSeenAt: string;
  isLive: boolean;
};

export type AdminAnalyticsResponse = {
  range: AdminAnalyticsRange;
  generatedAt: string;
  summary: AdminAnalyticsSummary;
  dailyTraffic: AdminDailyTrafficPoint[];
  hourlyDistribution: AdminHourlyTrafficPoint[];
  categoryBreakdown: AdminCategoryAnalyticsItem[];
  topLocations: AdminLocationAnalyticsItem[];
  deviceBreakdown: AdminDeviceAnalyticsItem[];
  topPages: AdminTopPageItem[];
  recentVisits: AdminRecentVisitItem[];
};
