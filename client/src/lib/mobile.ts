import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Keyboard } from "@capacitor/keyboard";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";

const ETUKAS_BRAND_RED = "#C52228";
const ETUKAS_PARTNER_DARK = "#0F172A";

export async function syncNativeStatusBar(theme: "brand" | "partner" = "brand") {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    if (Capacitor.getPlatform() === "android") {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({
        color: theme === "partner" ? ETUKAS_PARTNER_DARK : ETUKAS_BRAND_RED
      });
    }
  } catch (err) {
    console.warn("Mobile StatusBar sync notice:", err);
  }
}

/**
 * Initializes native mobile optimizations for iOS (iPhone & iPad) and Android
 * when running inside Capacitor.
 */
export async function initMobileApp(navigateBack?: () => void) {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  await syncNativeStatusBar("brand");

  if (Capacitor.getPlatform() === "ios") {
    try {
      await Keyboard.setAccessoryBarVisible({ isVisible: true });
      await Keyboard.setScroll({ isDisabled: false });
    } catch (err) {
      console.warn("iOS Keyboard initialization notice:", err);
    }
  }

  try {
    // Dismiss splash screen once React has mounted
    await SplashScreen.hide();
  } catch (err) {
    console.warn("Mobile SplashScreen notice:", err);
  }

  // Handle hardware / gesture back button on Android
  if (Capacitor.getPlatform() === "android") {
    App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack && navigateBack) {
        navigateBack();
      } else if (window.history.length > 1) {
        window.history.back();
      } else {
        App.exitApp();
      }
    });
  }
}
