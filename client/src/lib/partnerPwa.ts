import { useCallback, useEffect, useState } from "react";

export const PARTNER_PWA_SESSION_KEY = "etukas_partner_pwa_session";
export const PARTNER_PWA_INSTALLED_KEY = "etukas_partner_pwa_installed";
export const PARTNER_PWA_DISMISSED_KEY = "etukas_partner_pwa_dismissed_at";
export const PARTNER_JUST_REGISTERED_KEY = "etukas_partner_just_registered";
export const OPEN_PARTNER_PWA_INSTALL_EVENT = "open_partner_pwa_install";

const PARTNER_MANIFEST_LINK_ID = "etukas-partner-manifest";
const PARTNER_APPLE_TITLE_META_ID = "etukas-partner-apple-title";
const PARTNER_THEME_COLOR = "#0f172a";
const DEFAULT_THEME_COLOR = "#C52228";
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let listenersInitialized = false;
let swRegistrationAttempted = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  for (const listener of subscribers) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

function getStorage(kind: "local" | "session"): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function isStandaloneDisplayMode(): boolean {
  if (typeof window === "undefined") return false;
  const mediaMatch =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const navStandalone = Boolean(
    (window.navigator as { standalone?: boolean }).standalone
  );
  return Boolean(mediaMatch || navStandalone);
}

export function isIosDevice(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (ua.includes("Macintosh") &&
      typeof document !== "undefined" &&
      "ontouchend" in document)
  );
}

/**
 * Returns true ONLY when the app is running inside the installed standalone PWA
 * launched for Etukas Partner (`start_url: /partner-dashboard?pwa=partner`),
 * so Partner PWA sessions remain strictly inside Partner Dashboard and never
 * display Customer Marketplace.
 */
export function isPartnerStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  if (!isStandaloneDisplayMode()) return false;

  const session = getStorage("session");
  const local = getStorage("local");
  const params = new URLSearchParams(window.location.search);
  const hasPartnerParam = params.get("pwa") === "partner";
  const hasSessionFlag = session?.getItem(PARTNER_PWA_SESSION_KEY) === "1";
  const hasInstalledFlag = local?.getItem(PARTNER_PWA_INSTALLED_KEY) === "1";
  const onPartnerPath = window.location.pathname.startsWith("/partner");

  if (hasPartnerParam) {
    try {
      session?.setItem(PARTNER_PWA_SESSION_KEY, "1");
      local?.setItem(PARTNER_PWA_INSTALLED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  return Boolean(hasSessionFlag || hasInstalledFlag || onPartnerPath);
}

export function markPartnerAccountCreated(): void {
  const local = getStorage("local");
  if (!local) return;
  try {
    local.setItem(PARTNER_JUST_REGISTERED_KEY, "1");
    local.removeItem(PARTNER_PWA_DISMISSED_KEY);
  } catch {
    // Ignore storage errors
  }
  notifySubscribers();
}

export function hasPartnerJustRegistered(): boolean {
  const local = getStorage("local");
  return local?.getItem(PARTNER_JUST_REGISTERED_KEY) === "1";
}

export function clearPartnerJustRegistered(): void {
  const local = getStorage("local");
  if (!local) return;
  try {
    local.removeItem(PARTNER_JUST_REGISTERED_KEY);
  } catch {
    // Ignore storage errors
  }
  notifySubscribers();
}

export function dismissPartnerPwaPopup(): void {
  const local = getStorage("local");
  if (!local) return;
  try {
    local.setItem(PARTNER_PWA_DISMISSED_KEY, String(Date.now()));
    local.removeItem(PARTNER_JUST_REGISTERED_KEY);
  } catch {
    // Ignore storage errors
  }
  notifySubscribers();
}

export function isPartnerPwaPopupDismissed(cooldownDays = 7): boolean {
  const local = getStorage("local");
  const raw = local?.getItem(PARTNER_PWA_DISMISSED_KEY);
  if (!raw) return false;
  const ts = Number(raw);
  if (!Number.isFinite(ts) || ts <= 0) return false;
  const limitMs = cooldownDays * 24 * 60 * 60 * 1000 || DISMISS_COOLDOWN_MS;
  return Date.now() - ts < limitMs;
}

export function isPartnerAppMarkedInstalled(): boolean {
  const local = getStorage("local");
  return isPartnerStandalonePwa() || local?.getItem(PARTNER_PWA_INSTALLED_KEY) === "1";
}

/**
 * Attaches or removes `<link rel="manifest" href="/partner-manifest.json">` dynamically
 * so only `/partner-dashboard` (or an installed Partner PWA) exposes the Partner App manifest,
 * never the Customer Marketplace.
 */
export function syncPartnerPwaHead(enabled: boolean): void {
  if (typeof document === "undefined") return;
  const head = document.head;
  if (!head) return;

  const existingManifest = document.getElementById(
    PARTNER_MANIFEST_LINK_ID
  ) as HTMLLinkElement | null;
  const existingAppleTitle = document.getElementById(
    PARTNER_APPLE_TITLE_META_ID
  ) as HTMLMetaElement | null;
  const themeMeta = head.querySelector(
    'meta[name="theme-color"]'
  ) as HTMLMetaElement | null;

  if (enabled) {
    if (!existingManifest) {
      const link = document.createElement("link");
      link.id = PARTNER_MANIFEST_LINK_ID;
      link.rel = "manifest";
      link.href = "/partner-manifest.json";
      head.appendChild(link);
    }
    if (!existingAppleTitle) {
      const meta = document.createElement("meta");
      meta.id = PARTNER_APPLE_TITLE_META_ID;
      meta.name = "apple-mobile-web-app-title";
      meta.content = "Etukas Partner";
      head.appendChild(meta);
    }
    if (themeMeta) {
      themeMeta.setAttribute("content", PARTNER_THEME_COLOR);
    }
    if (
      !swRegistrationAttempted &&
      typeof window !== "undefined" &&
      "serviceWorker" in window.navigator &&
      (window.isSecureContext || window.location.hostname === "localhost")
    ) {
      swRegistrationAttempted = true;
      window.navigator.serviceWorker
        .register("/partner-sw.js", { scope: "/" })
        .catch(() => {
          swRegistrationAttempted = false;
        });
    }
  } else {
    existingManifest?.remove();
    existingAppleTitle?.remove();
    if (themeMeta) {
      themeMeta.setAttribute("content", DEFAULT_THEME_COLOR);
    }
  }
}

export function initPartnerPwaListeners(): void {
  if (typeof window === "undefined" || listenersInitialized) return;
  listenersInitialized = true;

  // Persist standalone partner PWA launch flag right away if opened via start_url
  isPartnerStandalonePwa();

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    const local = getStorage("local");
    try {
      local?.setItem(PARTNER_PWA_INSTALLED_KEY, "1");
      local?.removeItem(PARTNER_JUST_REGISTERED_KEY);
    } catch {
      // Ignore storage errors
    }
    notifySubscribers();
  });
}

export function resetPartnerPwaStateForTests(): void {
  deferredInstallPrompt = null;
  listenersInitialized = false;
  swRegistrationAttempted = false;
  subscribers.clear();
}

export function usePartnerPwa() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    initPartnerPwaListeners();
    const bump = () => setVersion((v) => v + 1);
    subscribers.add(bump);
    window.addEventListener("storage", bump);
    return () => {
      subscribers.delete(bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  const installApp = useCallback(async (): Promise<
    "accepted" | "dismissed" | "ios" | "manual"
  > => {
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        const local = getStorage("local");
        try {
          local?.setItem(PARTNER_PWA_INSTALLED_KEY, "1");
          local?.removeItem(PARTNER_JUST_REGISTERED_KEY);
        } catch {
          // Ignore storage errors
        }
      }
      notifySubscribers();
      return choice.outcome;
    }
    if (isIosDevice()) {
      return "ios";
    }
    return "manual";
  }, []);

  return {
    canNativeInstall: Boolean(deferredInstallPrompt),
    isStandalone: isStandaloneDisplayMode(),
    isPartnerPwa: isPartnerStandalonePwa(),
    isInstalled: isPartnerAppMarkedInstalled(),
    isIos: isIosDevice(),
    installApp
  };
}
