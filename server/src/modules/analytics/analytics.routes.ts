import { Router } from "express";
import { Role } from "@prisma/client";
import {
  ANALYTICS_CATEGORY_LABELS,
  analyticsHeartbeatSchema,
  analyticsRangeSchema,
  analyticsVisitSchema,
  classifyAnalyticsCategory,
  shouldTrackAnalyticsPath,
  type AdminAnalyticsRange,
  type AdminAnalyticsResponse,
  type AdminCategoryAnalyticsItem,
  type AdminCustomerLocation,
  type AdminCustomerRecord,
  type AdminCustomersResponse,
  type AdminDailyTrafficPoint,
  type AdminDeviceAnalyticsItem,
  type AdminHourlyTrafficPoint,
  type AdminLocationAnalyticsItem,
  type AdminRecentVisitItem,
  type AdminTopPageItem,
  type AnalyticsCategoryKey
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { optionalAuth } from "../../middleware/auth.js";
import { sendOk } from "../../utils/http.js";

export const analyticsRouter = Router();
export const adminAnalyticsRouter = Router();

const MAX_SESSION_DURATION_SECONDS = 14_400; // 4 hours cap per session
const MAX_HEARTBEAT_DELTA_SECONDS = 1800;
const LIVE_VISITOR_WINDOW_MS = 5 * 60 * 1000;

function isSchemaMissingError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === "P2021" || code === "P2022";
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function normalizeOptionalText(value?: string | null): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed.length > 0 ? trimmed : null;
}

function getCategoryLabel(categoryKey: string): string {
  return (
    ANALYTICS_CATEGORY_LABELS[categoryKey as AnalyticsCategoryKey] ||
    categoryKey
      .split("-")
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
      .join(" ") ||
    "General Browsing"
  );
}

function pickHigherPriorityCategory(existingCategory: string, nextCategory: string): string {
  const lowPriority = new Set(["home", "general"]);
  if (lowPriority.has(nextCategory) && !lowPriority.has(existingCategory)) {
    return existingCategory;
  }
  return nextCategory;
}

function getRangeWindowStart(range: AdminAnalyticsRange, now: Date): Date | null {
  const dayMs = 24 * 60 * 60 * 1000;
  if (range === "7d") return new Date(now.getTime() - 6 * dayMs);
  if (range === "30d") return new Date(now.getTime() - 29 * dayMs);
  if (range === "90d") return new Date(now.getTime() - 89 * dayMs);
  return null;
}

function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatShortDayLabel(dateKey: string): string {
  const parsed = new Date(`${dateKey}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  });
}

async function syncAuthenticatedCustomerActivity(params: {
  userId: string;
  city: string | null;
  district: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
}) {
  try {
    const existing = await prisma.customerProfile.findUnique({
      where: { userId: params.userId },
      select: {
        id: true,
        city: true,
        district: true,
        state: true,
        latitude: true,
        longitude: true
      }
    });

    if (!existing) {
      await prisma.customerProfile.create({
        data: {
          userId: params.userId,
          city: params.city,
          district: params.district,
          state: params.state,
          latitude: params.latitude,
          longitude: params.longitude,
          lastActiveAt: new Date()
        }
      });
      return;
    }

    await prisma.customerProfile.update({
      where: { userId: params.userId },
      data: {
        lastActiveAt: new Date(),
        ...(existing.city ? {} : params.city ? { city: params.city } : {}),
        ...(existing.district ? {} : params.district ? { district: params.district } : {}),
        ...(existing.state ? {} : params.state ? { state: params.state } : {}),
        ...(existing.latitude !== null ? {} : params.latitude !== null ? { latitude: params.latitude } : {}),
        ...(existing.longitude !== null ? {} : params.longitude !== null ? { longitude: params.longitude } : {})
      }
    });
  } catch {
    // Non-blocking: analytics tracking should never fail user browsing
  }
}

export type RawCustomerRow = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  isActive: boolean;
  createdAt: Date | string;
  customerProfile?: {
    city?: string | null;
    district?: string | null;
    state?: string | null;
    postalCode?: string | null;
    locationLabel?: string | null;
    latitude?: unknown;
    longitude?: unknown;
    lastActiveAt?: Date | string | null;
  } | null;
  addresses?: Array<{
    label?: string | null;
    line1?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    latitude?: unknown;
    longitude?: unknown;
    isDefault?: boolean;
  }>;
  orders?: Array<{
    status?: string | null;
    totalMinor?: number | null;
    createdAt?: Date | string;
    address?: {
      label?: string | null;
      line1?: string | null;
      city?: string | null;
      state?: string | null;
      postalCode?: string | null;
      latitude?: unknown;
      longitude?: unknown;
    } | null;
  }>;
  siteVisitSessions?: Array<{
    durationSeconds?: number | null;
    categoryInterest?: string | null;
    city?: string | null;
    district?: string | null;
    state?: string | null;
    latitude?: unknown;
    longitude?: unknown;
    lastSeenAt?: Date | string;
    startedAt?: Date | string;
  }>;
};

function resolveCustomerLocation(user: RawCustomerRow): AdminCustomerLocation {
  const primaryAddress =
    user.addresses?.find((addr) => addr.isDefault) || user.addresses?.[0];
  if (primaryAddress && (primaryAddress.city || primaryAddress.line1 || primaryAddress.state)) {
    return {
      city: normalizeOptionalText(primaryAddress.city),
      district: null,
      state: normalizeOptionalText(primaryAddress.state),
      postalCode: normalizeOptionalText(primaryAddress.postalCode),
      label:
        normalizeOptionalText(primaryAddress.line1) ||
        normalizeOptionalText(primaryAddress.label),
      latitude: toFiniteNumber(primaryAddress.latitude),
      longitude: toFiniteNumber(primaryAddress.longitude),
      source: "address"
    };
  }

  const profile = user.customerProfile;
  if (
    profile &&
    (profile.city || profile.district || profile.state || profile.locationLabel || profile.postalCode)
  ) {
    return {
      city: normalizeOptionalText(profile.city),
      district: normalizeOptionalText(profile.district),
      state: normalizeOptionalText(profile.state),
      postalCode: normalizeOptionalText(profile.postalCode),
      label: normalizeOptionalText(profile.locationLabel),
      latitude: toFiniteNumber(profile.latitude),
      longitude: toFiniteNumber(profile.longitude),
      source: "signup"
    };
  }

  const latestOrderAddress = user.orders?.find((ord) => ord.address)?.address;
  if (latestOrderAddress && (latestOrderAddress.city || latestOrderAddress.line1 || latestOrderAddress.state)) {
    return {
      city: normalizeOptionalText(latestOrderAddress.city),
      district: null,
      state: normalizeOptionalText(latestOrderAddress.state),
      postalCode: normalizeOptionalText(latestOrderAddress.postalCode),
      label: normalizeOptionalText(latestOrderAddress.line1),
      latitude: toFiniteNumber(latestOrderAddress.latitude),
      longitude: toFiniteNumber(latestOrderAddress.longitude),
      source: "order"
    };
  }

  const latestVisitWithLoc = user.siteVisitSessions?.find((s) => s.city || s.state || s.district);
  if (latestVisitWithLoc) {
    return {
      city: normalizeOptionalText(latestVisitWithLoc.city),
      district: normalizeOptionalText(latestVisitWithLoc.district),
      state: normalizeOptionalText(latestVisitWithLoc.state),
      postalCode: null,
      label: null,
      latitude: toFiniteNumber(latestVisitWithLoc.latitude),
      longitude: toFiniteNumber(latestVisitWithLoc.longitude),
      source: "visit"
    };
  }

  return {
    city: null,
    district: null,
    state: null,
    postalCode: null,
    label: null,
    latitude: null,
    longitude: null,
    source: "unknown"
  };
}

export function buildAdminCustomersResponse(
  rawCustomers: readonly RawCustomerRow[],
  now = new Date()
): AdminCustomersResponse {
  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;

  let newLast7Days = 0;
  let activeLast30Days = 0;
  let customersWithLocation = 0;
  let customersWithOrders = 0;

  const customers: AdminCustomerRecord[] = rawCustomers.map((user) => {
    const joinedDate = new Date(user.createdAt);
    const joinedMs = Number.isNaN(joinedDate.getTime()) ? 0 : joinedDate.getTime();
    if (joinedMs >= sevenDaysAgoMs) {
      newLast7Days += 1;
    }

    const sessions = user.siteVisitSessions ?? [];
    const orders = user.orders ?? [];

    let totalTimeSpentSeconds = 0;
    let latestVisitMs = 0;
    let lastBrowsedCategory: string | null = null;
    for (const session of sessions) {
      totalTimeSpentSeconds += Math.max(0, Number(session.durationSeconds || 0));
      const seenMs = new Date(session.lastSeenAt || session.startedAt || 0).getTime();
      if (Number.isFinite(seenMs) && seenMs >= latestVisitMs) {
        latestVisitMs = seenMs;
        if (session.categoryInterest) {
          lastBrowsedCategory = getCategoryLabel(session.categoryInterest);
        }
      }
    }

    let totalSpendMinor = 0;
    let lastOrderMs = 0;
    for (const ord of orders) {
      const status = String(ord.status || "").toUpperCase();
      if (status !== "CANCELLED" && status !== "REJECTED") {
        totalSpendMinor += Number(ord.totalMinor || 0);
      }
      const ordMs = new Date(ord.createdAt || 0).getTime();
      if (Number.isFinite(ordMs) && ordMs > lastOrderMs) {
        lastOrderMs = ordMs;
      }
    }

    const profileLastActiveMs = user.customerProfile?.lastActiveAt
      ? new Date(user.customerProfile.lastActiveAt).getTime()
      : 0;
    const effectiveLastActiveMs = Math.max(latestVisitMs, profileLastActiveMs, lastOrderMs);

    if (effectiveLastActiveMs >= thirtyDaysAgoMs) {
      activeLast30Days += 1;
    }

    const location = resolveCustomerLocation(user);
    if (location.city || location.state || location.label || location.postalCode) {
      customersWithLocation += 1;
    }
    if (orders.length > 0) {
      customersWithOrders += 1;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      isActive: Boolean(user.isActive),
      joinedAt: joinedDate.toISOString(),
      lastActiveAt:
        effectiveLastActiveMs > 0 ? new Date(effectiveLastActiveMs).toISOString() : null,
      location,
      savedAddressesCount: user.addresses?.length ?? 0,
      visitsCount: sessions.length,
      totalTimeSpentSeconds,
      lastBrowsedCategory,
      ordersCount: orders.length,
      totalSpendMinor,
      lastOrderAt: lastOrderMs > 0 ? new Date(lastOrderMs).toISOString() : null
    };
  });

  return {
    summary: {
      totalCustomers: customers.length,
      newLast7Days,
      activeLast30Days,
      customersWithLocation,
      customersWithOrders
    },
    customers
  };
}

export type RawVisitSessionRow = {
  id: string;
  visitorId: string;
  userId?: string | null;
  entryPath: string;
  lastPath: string;
  categoryInterest: string;
  deviceType: string;
  platform: string;
  city?: string | null;
  state?: string | null;
  pageViewsCount: number;
  durationSeconds: number;
  isAuthenticated: boolean;
  startedAt: Date | string;
  lastSeenAt: Date | string;
  user?: {
    name: string;
    mobile: string;
    email: string;
  } | null;
};

export type RawPageViewRow = {
  path: string;
  categoryKey: string;
  durationSeconds: number;
  visitorId: string;
  sessionId: string;
};

export function buildAdminAnalyticsResponse(params: {
  range: AdminAnalyticsRange;
  sessions: readonly RawVisitSessionRow[];
  pageViews: readonly RawPageViewRow[];
  signupDates: readonly (Date | string)[];
  totalRegisteredCustomers: number;
  activeVisitorsNow: number;
  now?: Date;
}): AdminAnalyticsResponse {
  const now = params.now ?? new Date();
  const liveCutoffMs = now.getTime() - LIVE_VISITOR_WINDOW_MS;
  const totalVisits = params.sessions.length;

  const visitorCounts = new Map<string, number>();
  let totalPageViewsFromSessions = 0;
  let totalTimeSpentSeconds = 0;

  for (const session of params.sessions) {
    visitorCounts.set(session.visitorId, (visitorCounts.get(session.visitorId) ?? 0) + 1);
    totalPageViewsFromSessions += Math.max(1, Number(session.pageViewsCount || 1));
    totalTimeSpentSeconds += Math.max(0, Number(session.durationSeconds || 0));
  }

  const totalPageViews = Math.max(totalPageViewsFromSessions, params.pageViews.length);
  const uniqueVisitors = visitorCounts.size;
  let returningVisitors = 0;
  for (const count of visitorCounts.values()) {
    if (count > 1) returningVisitors += 1;
  }

  const avgTimeSpentSeconds = totalVisits > 0 ? Math.round(totalTimeSpentSeconds / totalVisits) : 0;
  const avgPagesPerVisit =
    totalVisits > 0 ? Number((totalPageViews / totalVisits).toFixed(1)) : 0;
  const customerSignupsInRange = params.signupDates.length;
  const signupConversionPct =
    uniqueVisitors > 0
      ? Number(((customerSignupsInRange / uniqueVisitors) * 100).toFixed(1))
      : 0;

  // Daily traffic buckets (continuous gap-free series)
  const dailyMap = new Map<
    string,
    {
      visits: number;
      visitors: Set<string>;
      pageViews: number;
      durationSum: number;
      signups: number;
    }
  >();

  const ensureDay = (dateKey: string) => {
    let entry = dailyMap.get(dateKey);
    if (!entry) {
      entry = {
        visits: 0,
        visitors: new Set<string>(),
        pageViews: 0,
        durationSum: 0,
        signups: 0
      };
      dailyMap.set(dateKey, entry);
    }
    return entry;
  };

  const windowStart = getRangeWindowStart(params.range, now);
  if (windowStart) {
    const cursor = new Date(
      Date.UTC(windowStart.getUTCFullYear(), windowStart.getUTCMonth(), windowStart.getUTCDate())
    );
    const endUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    while (cursor <= endUtc) {
      ensureDay(toUtcDateKey(cursor));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  // 24-hour distribution (IST-aligned +05:30 for Indian market readability)
  const hourlyBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    visits: 0,
    durationSum: 0
  }));

  const categoryMap = new Map<
    string,
    {
      visits: number;
      visitors: Set<string>;
      pageViews: number;
      totalTimeSeconds: number;
    }
  >();

  const locationMap = new Map<
    string,
    {
      city: string;
      state: string | null;
      visits: number;
      visitors: Set<string>;
      totalTimeSeconds: number;
    }
  >();

  const deviceMap = new Map<string, { visits: number; totalTimeSeconds: number }>();

  for (const session of params.sessions) {
    const started = new Date(session.startedAt);
    if (!Number.isNaN(started.getTime())) {
      const dateKey = toUtcDateKey(started);
      const dayEntry = ensureDay(dateKey);
      dayEntry.visits += 1;
      dayEntry.visitors.add(session.visitorId);
      dayEntry.pageViews += Math.max(1, Number(session.pageViewsCount || 1));
      dayEntry.durationSum += Math.max(0, Number(session.durationSeconds || 0));

      // Shift to IST (+05:30) for peak shopping hour chart
      const istTime = new Date(started.getTime() + 330 * 60 * 1000);
      const hourIdx = istTime.getUTCHours();
      hourlyBuckets[hourIdx].visits += 1;
      hourlyBuckets[hourIdx].durationSum += Math.max(0, Number(session.durationSeconds || 0));
    }

    const catKey = session.categoryInterest || "general";
    let catEntry = categoryMap.get(catKey);
    if (!catEntry) {
      catEntry = {
        visits: 0,
        visitors: new Set<string>(),
        pageViews: 0,
        totalTimeSeconds: 0
      };
      categoryMap.set(catKey, catEntry);
    }
    catEntry.visits += 1;
    catEntry.visitors.add(session.visitorId);
    catEntry.pageViews += Math.max(1, Number(session.pageViewsCount || 1));
    catEntry.totalTimeSeconds += Math.max(0, Number(session.durationSeconds || 0));

    const cityName = normalizeOptionalText(session.city) || "Unknown / GPS Not Shared";
    const stateName = normalizeOptionalText(session.state);
    const locKey = `${cityName.toLowerCase()}::${(stateName || "").toLowerCase()}`;
    let locEntry = locationMap.get(locKey);
    if (!locEntry) {
      locEntry = {
        city: cityName,
        state: stateName,
        visits: 0,
        visitors: new Set<string>(),
        totalTimeSeconds: 0
      };
      locationMap.set(locKey, locEntry);
    }
    locEntry.visits += 1;
    locEntry.visitors.add(session.visitorId);
    locEntry.totalTimeSeconds += Math.max(0, Number(session.durationSeconds || 0));

    const device = (session.deviceType || "desktop").toLowerCase();
    const devEntry = deviceMap.get(device) ?? { visits: 0, totalTimeSeconds: 0 };
    devEntry.visits += 1;
    devEntry.totalTimeSeconds += Math.max(0, Number(session.durationSeconds || 0));
    deviceMap.set(device, devEntry);
  }

  for (const signupAt of params.signupDates) {
    const dt = new Date(signupAt);
    if (!Number.isNaN(dt.getTime())) {
      ensureDay(toUtcDateKey(dt)).signups += 1;
    }
  }

  const dailyTraffic: AdminDailyTrafficPoint[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entry]) => ({
      date,
      label: formatShortDayLabel(date),
      visits: entry.visits,
      uniqueVisitors: entry.visitors.size,
      pageViews: entry.pageViews,
      avgTimeSeconds: entry.visits > 0 ? Math.round(entry.durationSum / entry.visits) : 0,
      signups: entry.signups
    }));

  const hourlyDistribution: AdminHourlyTrafficPoint[] = hourlyBuckets.map((bucket) => ({
    hour: bucket.hour,
    label: bucket.label,
    visits: bucket.visits,
    avgTimeSeconds: bucket.visits > 0 ? Math.round(bucket.durationSum / bucket.visits) : 0
  }));

  const categoryBreakdown: AdminCategoryAnalyticsItem[] = Array.from(categoryMap.entries())
    .map(([categoryKey, entry]) => ({
      categoryKey,
      categoryLabel: getCategoryLabel(categoryKey),
      visits: entry.visits,
      uniqueVisitors: entry.visitors.size,
      pageViews: entry.pageViews,
      totalTimeSeconds: entry.totalTimeSeconds,
      avgTimeSeconds: entry.visits > 0 ? Math.round(entry.totalTimeSeconds / entry.visits) : 0,
      sharePct: totalVisits > 0 ? Number(((entry.visits / totalVisits) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.visits - a.visits || b.totalTimeSeconds - a.totalTimeSeconds);

  const topLocations: AdminLocationAnalyticsItem[] = Array.from(locationMap.values())
    .map((entry) => ({
      city: entry.city,
      state: entry.state,
      visits: entry.visits,
      uniqueVisitors: entry.visitors.size,
      avgTimeSeconds: entry.visits > 0 ? Math.round(entry.totalTimeSeconds / entry.visits) : 0,
      sharePct: totalVisits > 0 ? Number(((entry.visits / totalVisits) * 100).toFixed(1)) : 0
    }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 12);

  const deviceBreakdown: AdminDeviceAnalyticsItem[] = Array.from(deviceMap.entries())
    .map(([deviceType, entry]) => ({
      deviceType,
      visits: entry.visits,
      sharePct: totalVisits > 0 ? Number(((entry.visits / totalVisits) * 100).toFixed(1)) : 0,
      avgTimeSeconds: entry.visits > 0 ? Math.round(entry.totalTimeSeconds / entry.visits) : 0
    }))
    .sort((a, b) => b.visits - a.visits);

  const pageMap = new Map<string, { categoryKey: string; views: number; durationSum: number }>();
  for (const pv of params.pageViews) {
    const cleanPath = (pv.path || "/").split("?")[0] || "/";
    const existing = pageMap.get(cleanPath) ?? {
      categoryKey: pv.categoryKey || classifyAnalyticsCategory(cleanPath),
      views: 0,
      durationSum: 0
    };
    existing.views += 1;
    existing.durationSum += Math.max(0, Number(pv.durationSeconds || 0));
    pageMap.set(cleanPath, existing);
  }

  const topPages: AdminTopPageItem[] = Array.from(pageMap.entries())
    .map(([path, entry]) => ({
      path,
      categoryKey: entry.categoryKey,
      categoryLabel: getCategoryLabel(entry.categoryKey),
      views: entry.views,
      avgTimeSeconds: entry.views > 0 ? Math.round(entry.durationSum / entry.views) : 0
    }))
    .sort((a, b) => b.views - a.views || b.avgTimeSeconds - a.avgTimeSeconds)
    .slice(0, 15);

  const recentVisits: AdminRecentVisitItem[] = [...params.sessions]
    .sort(
      (a, b) =>
        new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime()
    )
    .slice(0, 30)
    .map((session) => {
      const lastSeenMs = new Date(session.lastSeenAt).getTime();
      return {
        id: session.id,
        visitorId: session.visitorId,
        isAuthenticated: Boolean(session.isAuthenticated && session.user),
        customerName: session.user?.name ?? null,
        customerMobile: session.user?.mobile ?? null,
        customerEmail: session.user?.email ?? null,
        city: normalizeOptionalText(session.city),
        state: normalizeOptionalText(session.state),
        entryPath: session.entryPath,
        lastPath: session.lastPath,
        categoryInterest: session.categoryInterest,
        categoryLabel: getCategoryLabel(session.categoryInterest),
        deviceType: session.deviceType,
        platform: session.platform,
        pageViewsCount: session.pageViewsCount,
        durationSeconds: session.durationSeconds,
        startedAt: new Date(session.startedAt).toISOString(),
        lastSeenAt: new Date(session.lastSeenAt).toISOString(),
        isLive: Number.isFinite(lastSeenMs) && lastSeenMs >= liveCutoffMs
      };
    });

  return {
    range: params.range,
    generatedAt: now.toISOString(),
    summary: {
      totalVisits,
      uniqueVisitors,
      returningVisitors,
      totalPageViews,
      avgTimeSpentSeconds,
      totalTimeSpentSeconds,
      avgPagesPerVisit,
      activeVisitorsNow: params.activeVisitorsNow,
      customerSignupsInRange,
      totalRegisteredCustomers: params.totalRegisteredCustomers,
      signupConversionPct
    },
    dailyTraffic,
    hourlyDistribution,
    categoryBreakdown,
    topLocations,
    deviceBreakdown,
    topPages,
    recentVisits
  };
}

/**
 * POST /api/v1/analytics/visit
 * Records a page visit and creates/updates the visitor session.
 */
analyticsRouter.post("/visit", optionalAuth, async (req, res, next) => {
  try {
    const input = analyticsVisitSchema.parse(req.body);
    if (!shouldTrackAnalyticsPath(input.path)) {
      return sendOk(res, { ignored: true });
    }

    const now = new Date();
    const categoryKey = classifyAnalyticsCategory(input.path);
    const city = normalizeOptionalText(input.city);
    const district = normalizeOptionalText(input.district);
    const state = normalizeOptionalText(input.state);
    const latitude = input.latitude ?? null;
    const longitude = input.longitude ?? null;
    const authUserId = req.user?.id ?? null;

    try {
      const existingSession = await prisma.siteVisitSession.findUnique({
        where: { sessionKey: input.sessionKey },
        select: {
          id: true,
          userId: true,
          categoryInterest: true,
          city: true,
          district: true,
          state: true,
          latitude: true,
          longitude: true
        }
      });

      const session = existingSession
        ? await prisma.siteVisitSession.update({
            where: { id: existingSession.id },
            data: {
              lastPath: input.path,
              categoryInterest: pickHigherPriorityCategory(
                existingSession.categoryInterest,
                categoryKey
              ),
              pageViewsCount: { increment: 1 },
              lastSeenAt: now,
              endedAt: null,
              ...(authUserId ? { userId: authUserId, isAuthenticated: true } : {}),
              ...(city ? { city } : {}),
              ...(district ? { district } : {}),
              ...(state ? { state } : {}),
              ...(latitude !== null ? { latitude } : {}),
              ...(longitude !== null ? { longitude } : {})
            },
            select: { id: true, sessionKey: true }
          })
        : await prisma.siteVisitSession.create({
            data: {
              sessionKey: input.sessionKey,
              visitorId: input.visitorId,
              userId: authUserId,
              entryPath: input.path,
              lastPath: input.path,
              categoryInterest: categoryKey,
              deviceType: input.deviceType,
              platform: input.platform,
              referrer: normalizeOptionalText(input.referrer),
              city,
              district,
              state,
              latitude,
              longitude,
              pageViewsCount: 1,
              durationSeconds: 0,
              isAuthenticated: Boolean(authUserId),
              startedAt: now,
              lastSeenAt: now
            },
            select: { id: true, sessionKey: true }
          });

      const pageView = await prisma.sitePageView.create({
        data: {
          sessionId: session.id,
          visitorId: input.visitorId,
          userId: authUserId,
          path: input.path,
          categoryKey,
          pageTitle: normalizeOptionalText(input.pageTitle),
          durationSeconds: 0,
          enteredAt: now,
          lastUpdatedAt: now
        },
        select: { id: true }
      });

      if (authUserId && req.user?.roles.includes(Role.CUSTOMER)) {
        void syncAuthenticatedCustomerActivity({
          userId: authUserId,
          city,
          district,
          state,
          latitude,
          longitude
        });
      }

      return sendOk(
        res,
        {
          sessionId: session.id,
          pageViewId: pageView.id,
          sessionKey: session.sessionKey
        },
        201
      );
    } catch (error) {
      if (isSchemaMissingError(error)) {
        return sendOk(res, { ignored: true, reason: "MIGRATION_PENDING" });
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/analytics/heartbeat
 * Accumulates active visible time spent on a visit session and current page view.
 */
analyticsRouter.post("/heartbeat", optionalAuth, async (req, res, next) => {
  try {
    const input = analyticsHeartbeatSchema.parse(req.body);
    if (input.path && !shouldTrackAnalyticsPath(input.path)) {
      return sendOk(res, { tracked: false, durationSeconds: 0 });
    }

    const delta = Math.min(MAX_HEARTBEAT_DELTA_SECONDS, Math.max(0, input.deltaSeconds));
    const now = new Date();
    const city = normalizeOptionalText(input.city);
    const district = normalizeOptionalText(input.district);
    const state = normalizeOptionalText(input.state);
    const latitude = input.latitude ?? null;
    const longitude = input.longitude ?? null;
    const authUserId = req.user?.id ?? null;

    try {
      const session = await prisma.siteVisitSession.findUnique({
        where: { sessionKey: input.sessionKey },
        select: {
          id: true,
          durationSeconds: true,
          categoryInterest: true
        }
      });

      if (!session) {
        return sendOk(res, { tracked: false, durationSeconds: 0 });
      }

      const nextDuration = Math.min(
        MAX_SESSION_DURATION_SECONDS,
        Math.max(0, session.durationSeconds + delta)
      );
      const nextCategory = input.path
        ? pickHigherPriorityCategory(
            session.categoryInterest,
            classifyAnalyticsCategory(input.path)
          )
        : session.categoryInterest;

      await prisma.siteVisitSession.update({
        where: { id: session.id },
        data: {
          durationSeconds: nextDuration,
          lastSeenAt: now,
          ...(input.isEnding ? { endedAt: now } : {}),
          ...(input.path ? { lastPath: input.path, categoryInterest: nextCategory } : {}),
          ...(authUserId ? { userId: authUserId, isAuthenticated: true } : {}),
          ...(city ? { city } : {}),
          ...(district ? { district } : {}),
          ...(state ? { state } : {}),
          ...(latitude !== null ? { latitude } : {}),
          ...(longitude !== null ? { longitude } : {})
        }
      });

      if (input.pageViewId && delta > 0) {
        await prisma.sitePageView.updateMany({
          where: { id: input.pageViewId, sessionId: session.id },
          data: {
            durationSeconds: { increment: delta },
            lastUpdatedAt: now,
            ...(authUserId ? { userId: authUserId } : {})
          }
        });
      }

      if (authUserId && req.user?.roles.includes(Role.CUSTOMER)) {
        void syncAuthenticatedCustomerActivity({
          userId: authUserId,
          city,
          district,
          state,
          latitude,
          longitude
        });
      }

      return sendOk(res, { tracked: true, durationSeconds: nextDuration });
    } catch (error) {
      if (isSchemaMissingError(error)) {
        return sendOk(res, { tracked: false, durationSeconds: 0 });
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/customers
 * Returns all signed-up customers with mobile, email, location, visit activity, and order summary.
 */
adminAnalyticsRouter.get("/customers", async (_req, res, next) => {
  try {
    const customerFilter = {
      OR: [{ roles: { has: Role.CUSTOMER } }, { customerProfile: { isNot: null } }],
      NOT: { roles: { has: Role.ADMIN } }
    };

    try {
      const rows = await prisma.user.findMany({
        where: customerFilter,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          isActive: true,
          createdAt: true,
          customerProfile: {
            select: {
              city: true,
              district: true,
              state: true,
              postalCode: true,
              locationLabel: true,
              latitude: true,
              longitude: true,
              lastActiveAt: true
            }
          },
          addresses: {
            orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
            select: {
              label: true,
              line1: true,
              city: true,
              state: true,
              postalCode: true,
              latitude: true,
              longitude: true,
              isDefault: true
            }
          },
          orders: {
            orderBy: { createdAt: "desc" },
            select: {
              status: true,
              totalMinor: true,
              createdAt: true,
              address: {
                select: {
                  label: true,
                  line1: true,
                  city: true,
                  state: true,
                  postalCode: true,
                  latitude: true,
                  longitude: true
                }
              }
            }
          },
          siteVisitSessions: {
            orderBy: { lastSeenAt: "desc" },
            select: {
              durationSeconds: true,
              categoryInterest: true,
              city: true,
              district: true,
              state: true,
              latitude: true,
              longitude: true,
              lastSeenAt: true,
              startedAt: true
            }
          }
        }
      });

      return sendOk(res, buildAdminCustomersResponse(rows));
    } catch (error) {
      if (!isSchemaMissingError(error)) {
        throw error;
      }

      // Graceful fallback if new analytics tables/columns haven't been migrated yet
      const fallbackRows = await prisma.user.findMany({
        where: customerFilter,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          isActive: true,
          createdAt: true,
          addresses: {
            orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
            select: {
              label: true,
              line1: true,
              city: true,
              state: true,
              postalCode: true,
              latitude: true,
              longitude: true,
              isDefault: true
            }
          },
          orders: {
            orderBy: { createdAt: "desc" },
            select: {
              status: true,
              totalMinor: true,
              createdAt: true
            }
          }
        }
      });

      return sendOk(res, buildAdminCustomersResponse(fallbackRows));
    }
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/admin/analytics?range=7d|30d|90d|all
 * Returns dynamic visitor & engagement analytics for brand sponsorship intelligence.
 */
adminAnalyticsRouter.get("/analytics", async (req, res, next) => {
  try {
    const range = analyticsRangeSchema.parse(req.query.range);
    const now = new Date();
    const windowStart = getRangeWindowStart(range, now);
    const liveSince = new Date(now.getTime() - LIVE_VISITOR_WINDOW_MS);

    const customerWhere = {
      OR: [{ roles: { has: Role.CUSTOMER } }, { customerProfile: { isNot: null } }],
      NOT: { roles: { has: Role.ADMIN } }
    };

    try {
      const [sessions, pageViews, signupUsers, totalRegisteredCustomers, activeVisitorsNow] =
        await Promise.all([
          prisma.siteVisitSession.findMany({
            where: windowStart ? { startedAt: { gte: windowStart } } : undefined,
            orderBy: { startedAt: "asc" },
            select: {
              id: true,
              visitorId: true,
              userId: true,
              entryPath: true,
              lastPath: true,
              categoryInterest: true,
              deviceType: true,
              platform: true,
              city: true,
              state: true,
              pageViewsCount: true,
              durationSeconds: true,
              isAuthenticated: true,
              startedAt: true,
              lastSeenAt: true,
              user: {
                select: {
                  name: true,
                  mobile: true,
                  email: true
                }
              }
            }
          }),
          prisma.sitePageView.findMany({
            where: windowStart ? { enteredAt: { gte: windowStart } } : undefined,
            select: {
              path: true,
              categoryKey: true,
              durationSeconds: true,
              visitorId: true,
              sessionId: true
            }
          }),
          prisma.user.findMany({
            where: windowStart
              ? { ...customerWhere, createdAt: { gte: windowStart } }
              : customerWhere,
            select: { createdAt: true }
          }),
          prisma.user.count({ where: customerWhere }),
          prisma.siteVisitSession.count({
            where: { lastSeenAt: { gte: liveSince } }
          })
        ]);

      return sendOk(
        res,
        buildAdminAnalyticsResponse({
          range,
          sessions,
          pageViews,
          signupDates: signupUsers.map((u) => u.createdAt),
          totalRegisteredCustomers,
          activeVisitorsNow,
          now
        })
      );
    } catch (error) {
      if (!isSchemaMissingError(error)) {
        throw error;
      }

      const [signupUsers, totalRegisteredCustomers] = await Promise.all([
        prisma.user.findMany({
          where: windowStart
            ? { ...customerWhere, createdAt: { gte: windowStart } }
            : customerWhere,
          select: { createdAt: true }
        }),
        prisma.user.count({ where: customerWhere })
      ]);

      return sendOk(
        res,
        buildAdminAnalyticsResponse({
          range,
          sessions: [],
          pageViews: [],
          signupDates: signupUsers.map((u) => u.createdAt),
          totalRegisteredCustomers,
          activeVisitorsNow: 0,
          now
        })
      );
    }
  } catch (error) {
    next(error);
  }
});
