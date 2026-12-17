import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { shouldTrackAnalyticsPath } from "@etukas/shared";
import {
  ADDRESS_CHANGE_EVENT,
  DEFAULT_CONSTRUCTION_SITE,
  getSelectedAddress
} from "../features/location/locationStore";
import { API_BASE, AUTH_CHANGE_EVENT } from "../services/api";

const VISITOR_ID_KEY = "etukas_visitor_id";
const VISIT_SESSION_KEY = "etukas_visit_session";
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const HEARTBEAT_INTERVAL_MS = 25_000;

type StoredVisitSession = {
  sessionKey: string;
  lastActivityAt: number;
};

function generateClientId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, "")}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const created = generateClientId("vis");
    window.localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateClientId("vis");
  }
}

function getOrRotateSessionKey(now = Date.now()): string {
  try {
    const raw = window.sessionStorage.getItem(VISIT_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredVisitSession;
      if (
        parsed?.sessionKey &&
        parsed.sessionKey.length >= 8 &&
        now - Number(parsed.lastActivityAt || 0) <= SESSION_IDLE_TIMEOUT_MS
      ) {
        window.sessionStorage.setItem(
          VISIT_SESSION_KEY,
          JSON.stringify({ sessionKey: parsed.sessionKey, lastActivityAt: now })
        );
        return parsed.sessionKey;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  const nextKey = generateClientId("ses");
  try {
    window.sessionStorage.setItem(
      VISIT_SESSION_KEY,
      JSON.stringify({ sessionKey: nextKey, lastActivityAt: now })
    );
  } catch {
    // Ignore storage write errors
  }
  return nextKey;
}

function touchSessionActivity(sessionKey: string, now = Date.now()): void {
  try {
    window.sessionStorage.setItem(
      VISIT_SESSION_KEY,
      JSON.stringify({ sessionKey, lastActivityAt: now })
    );
  } catch {
    // Ignore storage write errors
  }
}

function detectDeviceType(): "mobile" | "tablet" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    return "tablet";
  }
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua) || window.innerWidth < 768) {
    return "mobile";
  }
  if (window.innerWidth < 1024) {
    return "tablet";
  }
  return "desktop";
}

function detectPlatform(): "web" | "android" | "ios" | "pwa" {
  try {
    if (Capacitor.isNativePlatform()) {
      const p = Capacitor.getPlatform();
      if (p === "android" || p === "ios") return p;
    }
    if (
      typeof window !== "undefined" &&
      (window.matchMedia?.("(display-mode: standalone)").matches ||
        (navigator as { standalone?: boolean }).standalone === true)
    ) {
      return "pwa";
    }
  } catch {
    // Fallback to web
  }
  return "web";
}

function getRealUserLocationPayload() {
  try {
    const selected = getSelectedAddress();
    if (!selected || selected.id === DEFAULT_CONSTRUCTION_SITE.id) {
      return {};
    }
    return {
      city: selected.city || undefined,
      district: selected.district || undefined,
      state: selected.state || undefined,
      latitude: typeof selected.latitude === "number" ? selected.latitude : undefined,
      longitude: typeof selected.longitude === "number" ? selected.longitude : undefined
    };
  } catch {
    return {};
  }
}

function readAccessToken(): string | null {
  try {
    return window.localStorage.getItem("etukas_access_token");
  } catch {
    return null;
  }
}

async function postAnalytics(
  endpoint: "/analytics/visit" | "/analytics/heartbeat",
  body: Record<string, unknown>,
  options?: { keepalive?: boolean }
) {
  const url = `${API_BASE}${endpoint}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json"
  };
  const token = readAccessToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify(body),
      keepalive: Boolean(options?.keepalive)
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      ok?: boolean;
      data?: { sessionId?: string; pageViewId?: string };
    };
    return json?.ok ? json.data ?? null : null;
  } catch {
    if (options?.keepalive && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      try {
        const blob = new Blob([JSON.stringify(body)], { type: "application/json" });
        navigator.sendBeacon(url, blob);
      } catch {
        // Silently ignore beacon fallback error
      }
    }
    return null;
  }
}

export function useSiteAnalyticsTracker() {
  const location = useLocation();
  const fullPath = `${location.pathname}${location.search}`;

  const visitorIdRef = useRef<string>("");
  const sessionKeyRef = useRef<string>("");
  const currentPageViewIdRef = useRef<string | null>(null);
  const activePathRef = useRef<string | null>(null);
  const visibleSinceMsRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    visitorIdRef.current = getOrCreateVisitorId();
    sessionKeyRef.current = getOrRotateSessionKey();
  }, []);

  // Flush accumulated visible time for the current route
  const flushVisibleTime = (isEnding = false) => {
    const activePath = activePathRef.current;
    if (!activePath || !shouldTrackAnalyticsPath(activePath)) {
      visibleSinceMsRef.current = null;
      return;
    }

    const now = Date.now();
    const startMs = visibleSinceMsRef.current;
    let deltaSeconds = 0;
    if (startMs !== null) {
      deltaSeconds = Math.min(120, Math.max(0, Math.round((now - startMs) / 1000)));
      visibleSinceMsRef.current = document.visibilityState === "visible" && !isEnding ? now : null;
    }

    if (deltaSeconds <= 0 && !isEnding) {
      return;
    }

    const sessionKey = sessionKeyRef.current || getOrRotateSessionKey(now);
    sessionKeyRef.current = sessionKey;
    touchSessionActivity(sessionKey, now);

    void postAnalytics(
      "/analytics/heartbeat",
      {
        sessionKey,
        visitorId: visitorIdRef.current || getOrCreateVisitorId(),
        pageViewId: currentPageViewIdRef.current,
        path: activePath,
        deltaSeconds,
        isEnding,
        ...getRealUserLocationPayload()
      },
      { keepalive: isEnding || deltaSeconds > 0 }
    );
  };

  // Track route entry and flush previous route's elapsed visible time
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (activePathRef.current && activePathRef.current !== fullPath) {
      flushVisibleTime(false);
    }

    if (!shouldTrackAnalyticsPath(location.pathname)) {
      activePathRef.current = null;
      currentPageViewIdRef.current = null;
      visibleSinceMsRef.current = null;
      return;
    }

    const now = Date.now();
    const visitorId = visitorIdRef.current || getOrCreateVisitorId();
    const sessionKey = getOrRotateSessionKey(now);
    visitorIdRef.current = visitorId;
    sessionKeyRef.current = sessionKey;
    activePathRef.current = fullPath;
    currentPageViewIdRef.current = null;
    visibleSinceMsRef.current = document.visibilityState === "visible" ? now : null;

    let cancelled = false;

    void postAnalytics("/analytics/visit", {
      sessionKey,
      visitorId,
      path: fullPath,
      pageTitle: typeof document !== "undefined" ? document.title.slice(0, 180) : undefined,
      referrer: typeof document !== "undefined" && document.referrer ? document.referrer.slice(0, 300) : undefined,
      deviceType: detectDeviceType(),
      platform: detectPlatform(),
      ...getRealUserLocationPayload()
    }).then((data) => {
      if (!cancelled && data?.pageViewId && activePathRef.current === fullPath) {
        currentPageViewIdRef.current = data.pageViewId;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [fullPath, location.pathname]);

  // Periodic heartbeat, visibility change, unload flush, auth & address sync
  useEffect(() => {
    if (typeof window === "undefined") return;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible" && activePathRef.current) {
        flushVisibleTime(false);
      }
    }, HEARTBEAT_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (!activePathRef.current) return;
      if (document.visibilityState === "hidden") {
        flushVisibleTime(false);
      } else if (document.visibilityState === "visible") {
        visibleSinceMsRef.current = Date.now();
      }
    };

    const handlePageHide = () => {
      if (activePathRef.current) {
        flushVisibleTime(true);
      }
    };

    const handleSyncContext = () => {
      if (!activePathRef.current || !shouldTrackAnalyticsPath(activePathRef.current)) return;
      const now = Date.now();
      const sessionKey = sessionKeyRef.current || getOrRotateSessionKey(now);
      void postAnalytics("/analytics/heartbeat", {
        sessionKey,
        visitorId: visitorIdRef.current || getOrCreateVisitorId(),
        pageViewId: currentPageViewIdRef.current,
        path: activePathRef.current,
        deltaSeconds: 0,
        ...getRealUserLocationPayload()
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener(AUTH_CHANGE_EVENT, handleSyncContext);
    window.addEventListener(ADDRESS_CHANGE_EVENT, handleSyncContext);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener(AUTH_CHANGE_EVENT, handleSyncContext);
      window.removeEventListener(ADDRESS_CHANGE_EVENT, handleSyncContext);
    };
  }, []);
}
