import type { CapacitorConfig } from "@capacitor/cli";

const BRAND_COLOR = "#C52228";
const devServerUrl = process.env.CAPACITOR_SERVER_URL?.trim();
const allowCleartext =
  process.env.CAPACITOR_CLEARTEXT === "true" ||
  Boolean(devServerUrl?.startsWith("http://"));
const appId = process.env.CAPACITOR_APP_ID?.trim() || "com.etukas.app";
const appName = process.env.CAPACITOR_APP_NAME?.trim() || "Etukas";

const config: CapacitorConfig = {
  appId,
  appName,
  webDir: "dist",
  server: {
    androidScheme: "https",
    cleartext: allowCleartext,
    ...(devServerUrl ? { url: devServerUrl } : {})
  },
  ios: {
    contentInset: "never",
    allowsLinkPreview: false,
    scrollEnabled: true,
    limitsNavigationsToAppBoundDomains: false
  },
  android: {
    allowMixedContent: allowCleartext,
    captureInput: true,
    webContentsDebuggingEnabled: process.env.CAPACITOR_DEBUG === "true"
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: BRAND_COLOR,
      androidSplashResourceName: "splash",
      showSpinner: false
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: BRAND_COLOR
    },
    Keyboard: {
      resize: "body",
      resizeOnFullScreen: true
    }
  }
};

export default config;
