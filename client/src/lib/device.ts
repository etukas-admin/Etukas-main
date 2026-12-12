import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";

export type DeviceOS = "ios" | "android" | "windows" | "macos" | "linux" | "unknown";
export type DeviceKind =
  | "iphone"
  | "ipad"
  | "android-phone"
  | "android-tablet"
  | "tablet"
  | "desktop";
export type LayoutMode = "mobile" | "tablet" | "desktop";
export type DeviceOrientation = "portrait" | "landscape";

export type DeviceProfile = {
  os: DeviceOS;
  deviceKind: DeviceKind;
  layoutMode: LayoutMode;
  orientation: DeviceOrientation;
  isTouch: boolean;
  isNative: boolean;
  isStandalone: boolean;
  viewportWidth: number;
  viewportHeight: number;
  label: string;
};

export type DetectDeviceInput = {
  userAgent?: string;
  maxTouchPoints?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  screenWidth?: number;
  screenHeight?: number;
  platform?: "ios" | "android" | "web";
  isNative?: boolean;
  isStandalone?: boolean;
  hasCoarsePointer?: boolean;
};

export const NATIVE_VIEWPORT_EVENT = "etukas-native-viewport-change";
export const BROWSER_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1.0, viewport-fit=cover";
export const APP_LOCKED_VIEWPORT_CONTENT =
  "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover";
const TABLET_MIN_WIDTH = 768;
const DESKTOP_MIN_WIDTH = 1024;
const DEFAULT_FALLBACK_PROFILE: DeviceProfile = {
  os: "unknown",
  deviceKind: "desktop",
  layoutMode: "desktop",
  orientation: "landscape",
  isTouch: false,
  isNative: false,
  isStandalone: false,
  viewportWidth: 1280,
  viewportHeight: 800,
  label: "Desktop PC"
};

function getSafeNativePlatform(): { platform: "ios" | "android" | "web"; isNative: boolean } {
  try {
    const platform = Capacitor.getPlatform();
    const isNative = Capacitor.isNativePlatform();
    if (platform === "ios" || platform === "android") {
      return { platform, isNative };
    }
    return { platform: "web", isNative };
  } catch {
    return { platform: "web", isNative: false };
  }
}

function getSafeStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mediaMatch =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const navStandalone = Boolean((window.navigator as { standalone?: boolean }).standalone);
  return Boolean(mediaMatch || navStandalone);
}

/**
 * Pure device detection helper supporting iOS (iPhone & iPadOS 13+), Android
 * (phones, tablets, foldables), Tablet browsers, and Desktop PCs.
 */
export function detectDevice(overrides?: DetectDeviceInput): DeviceProfile {
  const hasWindow = typeof window !== "undefined";
  const native =
    overrides?.platform !== undefined || overrides?.isNative !== undefined
      ? {
          platform: overrides.platform ?? "web",
          isNative: Boolean(overrides.isNative)
        }
      : getSafeNativePlatform();

  const ua =
    overrides?.userAgent ??
    (hasWindow ? window.navigator?.userAgent || "" : "");
  const maxTouchPoints =
    overrides?.maxTouchPoints ??
    (hasWindow ? window.navigator?.maxTouchPoints ?? 0 : 0);

  const visualHeight =
    hasWindow && window.visualViewport?.height
      ? Math.round(window.visualViewport.height)
      : undefined;
  const visualWidth =
    hasWindow && window.visualViewport?.width
      ? Math.round(window.visualViewport.width)
      : undefined;

  const viewportWidth = Math.max(
    1,
    overrides?.viewportWidth ??
      (hasWindow ? visualWidth ?? window.innerWidth ?? 1280 : 1280)
  );
  const viewportHeight = Math.max(
    1,
    overrides?.viewportHeight ??
      (hasWindow ? visualHeight ?? window.innerHeight ?? 800 : 800)
  );

  const screenWidth =
    overrides?.screenWidth ??
    (hasWindow ? window.screen?.width ?? viewportWidth : viewportWidth);
  const screenHeight =
    overrides?.screenHeight ??
    (hasWindow ? window.screen?.height ?? viewportHeight : viewportHeight);

  const hasCoarsePointer =
    overrides?.hasCoarsePointer ??
    (hasWindow && typeof window.matchMedia === "function"
      ? window.matchMedia("(pointer: coarse)").matches
      : false);

  const isStandalone = overrides?.isStandalone ?? getSafeStandalone();
  const isTouch = Boolean(
    maxTouchPoints > 0 ||
      hasCoarsePointer ||
      native.isNative ||
      /iPhone|iPad|iPod|Android|Mobile/i.test(ua)
  );

  const isIpadUa =
    /iPad/i.test(ua) ||
    (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  const isIphoneUa = /iPhone|iPod/i.test(ua);
  const isAndroidUa = /Android/i.test(ua);

  let os: DeviceOS = "unknown";
  if (native.platform === "ios" || isIpadUa || isIphoneUa) {
    os = "ios";
  } else if (native.platform === "android" || isAndroidUa) {
    os = "android";
  } else if (/Windows/i.test(ua)) {
    os = "windows";
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    os = "macos";
  } else if (/Linux|X11|CrOS/i.test(ua)) {
    os = "linux";
  }

  const shortestScreenSide = Math.min(screenWidth, screenHeight);
  let deviceKind: DeviceKind = "desktop";

  if (os === "ios") {
    if (isIpadUa || (!isIphoneUa && shortestScreenSide >= TABLET_MIN_WIDTH)) {
      deviceKind = "ipad";
    } else {
      deviceKind = "iphone";
    }
  } else if (os === "android") {
    const isPhoneToken = /\bMobile\b/i.test(ua);
    if (!isPhoneToken || shortestScreenSide >= 600) {
      deviceKind = "android-tablet";
    } else {
      deviceKind = "android-phone";
    }
  } else if (isTouch && shortestScreenSide >= TABLET_MIN_WIDTH && shortestScreenSide < 1200) {
    deviceKind = "tablet";
  } else {
    deviceKind = "desktop";
  }

  // Responsive layout mode adapts dynamically (e.g., iPad Split View converts to mobile,
  // wide landscape tablet or PC shows tablet/desktop layout).
  const layoutMode: LayoutMode =
    viewportWidth < TABLET_MIN_WIDTH
      ? "mobile"
      : viewportWidth < DESKTOP_MIN_WIDTH
      ? "tablet"
      : "desktop";

  const orientation: DeviceOrientation =
    viewportWidth > viewportHeight ? "landscape" : "portrait";

  const labelMap: Record<DeviceKind, string> = {
    iphone: "iPhone (iOS)",
    ipad: "iPad (iPadOS)",
    "android-phone": "Android Phone",
    "android-tablet": "Android Tablet",
    tablet: "Tablet Device",
    desktop: os === "macos" ? "Mac Desktop" : "Desktop PC"
  };

  return {
    os,
    deviceKind,
    layoutMode,
    orientation,
    isTouch,
    isNative: native.isNative,
    isStandalone,
    viewportWidth,
    viewportHeight,
    label: labelMap[deviceKind]
  };
}

export function isIosDevice(overrides?: DetectDeviceInput): boolean {
  return detectDevice(overrides).os === "ios";
}

export function isAndroidDevice(overrides?: DetectDeviceInput): boolean {
  return detectDevice(overrides).os === "android";
}

export function isTabletDevice(overrides?: DetectDeviceInput): boolean {
  const { deviceKind } = detectDevice(overrides);
  return deviceKind === "ipad" || deviceKind === "android-tablet" || deviceKind === "tablet";
}

export function applyDeviceAttributes(profile: DeviceProfile): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!root) return;

  root.dataset.os = profile.os;
  root.dataset.device = profile.deviceKind;
  root.dataset.layout = profile.layoutMode;
  root.dataset.orientation = profile.orientation;
  root.dataset.touch = String(profile.isTouch);
  root.dataset.native = String(profile.isNative);
  root.dataset.standalone = String(profile.isStandalone);
  root.style.setProperty("--app-dvh", `${profile.viewportHeight}px`);

  const viewportMeta =
    typeof document.querySelector === "function"
      ? (document.querySelector('meta[name="viewport"]') as HTMLMetaElement | null)
      : null;
  if (viewportMeta) {
    viewportMeta.setAttribute(
      "content",
      profile.isStandalone || profile.isNative
        ? APP_LOCKED_VIEWPORT_CONTENT
        : BROWSER_VIEWPORT_CONTENT
    );
  }
}

let activeProfile: DeviceProfile | null = null;
const deviceListeners = new Set<(profile: DeviceProfile) => void>();
let globalInitCleanup: (() => void) | null = null;

function refreshDeviceProfile(): DeviceProfile {
  const next = detectDevice();
  applyDeviceAttributes(next);
  activeProfile = next;
  for (const listener of deviceListeners) {
    try {
      listener(next);
    } catch {
      // Ignore subscriber errors
    }
  }
  return next;
}

/**
 * Initializes automatic device detection and keeps root attributes + `--app-dvh`
 * updated smoothly across rotation, resize, iPad Split View, and Android foldables.
 */
export function initDeviceCompatibility(): () => void {
  if (typeof window === "undefined") return () => undefined;
  if (globalInitCleanup) return globalInitCleanup;

  refreshDeviceProfile();

  let rafId: number | null = null;
  const scheduleRefresh = () => {
    if (rafId !== null) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      refreshDeviceProfile();
    });
  };

  const handleDelayedOrientationRefresh = () => {
    scheduleRefresh();
    window.setTimeout(refreshDeviceProfile, 120);
  };

  window.addEventListener("resize", scheduleRefresh, { passive: true });
  window.addEventListener("orientationchange", handleDelayedOrientationRefresh, {
    passive: true
  });
  window.addEventListener(NATIVE_VIEWPORT_EVENT, scheduleRefresh);
  window.visualViewport?.addEventListener("resize", scheduleRefresh, { passive: true });

  const shouldLockAppZoom = (target: EventTarget | null): boolean => {
    if (!activeProfile?.isStandalone && !activeProfile?.isNative) return false;
    if (
      target &&
      typeof (target as Element).closest === "function" &&
      (target as Element).closest(".maplibregl-map")
    ) {
      return false;
    }
    return true;
  };

  const handleGestureStart = (event: Event) => {
    if (shouldLockAppZoom(event.target)) {
      event.preventDefault();
    }
  };

  const handleMultiTouchMove = (event: TouchEvent) => {
    if (event.touches.length > 1 && shouldLockAppZoom(event.target)) {
      event.preventDefault();
    }
  };

  document.addEventListener("gesturestart", handleGestureStart, { passive: false });
  document.addEventListener("touchmove", handleMultiTouchMove, { passive: false });

  globalInitCleanup = () => {
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    window.removeEventListener("resize", scheduleRefresh);
    window.removeEventListener("orientationchange", handleDelayedOrientationRefresh);
    window.removeEventListener(NATIVE_VIEWPORT_EVENT, scheduleRefresh);
    window.visualViewport?.removeEventListener("resize", scheduleRefresh);
    document.removeEventListener("gesturestart", handleGestureStart);
    document.removeEventListener("touchmove", handleMultiTouchMove);
    globalInitCleanup = null;
  };

  return globalInitCleanup;
}

export function resetDeviceCompatibilityForTests(): void {
  globalInitCleanup?.();
  activeProfile = null;
  deviceListeners.clear();
}

export function useDevice(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => {
    if (typeof window === "undefined") return DEFAULT_FALLBACK_PROFILE;
    return activeProfile ?? detectDevice();
  });

  useEffect(() => {
    initDeviceCompatibility();
    setProfile(detectDevice());
    const listener = (next: DeviceProfile) => setProfile(next);
    deviceListeners.add(listener);
    return () => {
      deviceListeners.delete(listener);
    };
  }, []);

  return profile;
}
