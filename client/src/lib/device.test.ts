import { afterEach, describe, expect, it, vi } from "vitest";
import {
  APP_LOCKED_VIEWPORT_CONTENT,
  BROWSER_VIEWPORT_CONTENT,
  applyDeviceAttributes,
  detectDevice,
  resetDeviceCompatibilityForTests
} from "./device";

describe("device detection and responsive adaptation helpers", () => {
  afterEach(() => {
    resetDeviceCompatibilityForTests();
    vi.unstubAllGlobals();
  });

  it("detects iPhone in portrait as iOS mobile", () => {
    const profile = detectDevice({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      maxTouchPoints: 5,
      viewportWidth: 390,
      viewportHeight: 844,
      screenWidth: 390,
      screenHeight: 844,
      platform: "ios",
      isNative: true
    });

    expect(profile.os).toBe("ios");
    expect(profile.deviceKind).toBe("iphone");
    expect(profile.layoutMode).toBe("mobile");
    expect(profile.orientation).toBe("portrait");
    expect(profile.isNative).toBe(true);
    expect(profile.isTouch).toBe(true);
    expect(profile.label).toBe("iPhone (iOS)");
  });

  it("detects iPadOS 13+ desktop-class UA as iPad and adapts smoothly between tablet and Split View mobile", () => {
    const ipadTablet = detectDevice({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
      maxTouchPoints: 5,
      viewportWidth: 820,
      viewportHeight: 1180,
      screenWidth: 820,
      screenHeight: 1180,
      platform: "web",
      isNative: false
    });

    expect(ipadTablet.os).toBe("ios");
    expect(ipadTablet.deviceKind).toBe("ipad");
    expect(ipadTablet.layoutMode).toBe("tablet");
    expect(ipadTablet.label).toBe("iPad (iPadOS)");

    // Narrow Split View / Slide Over on iPad converts layoutMode to mobile cleanly
    const ipadSplitView = detectDevice({
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
      maxTouchPoints: 5,
      viewportWidth: 375,
      viewportHeight: 1024,
      screenWidth: 820,
      screenHeight: 1180,
      platform: "web",
      isNative: false
    });

    expect(ipadSplitView.os).toBe("ios");
    expect(ipadSplitView.deviceKind).toBe("ipad");
    expect(ipadSplitView.layoutMode).toBe("mobile");
  });

  it("distinguishes Android Phone from Android Tablet", () => {
    const phone = detectDevice({
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
      maxTouchPoints: 5,
      viewportWidth: 412,
      viewportHeight: 915,
      screenWidth: 412,
      screenHeight: 915,
      platform: "android",
      isNative: true
    });

    expect(phone.os).toBe("android");
    expect(phone.deviceKind).toBe("android-phone");
    expect(phone.layoutMode).toBe("mobile");
    expect(phone.label).toBe("Android Phone");

    const tablet = detectDevice({
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      maxTouchPoints: 10,
      viewportWidth: 800,
      viewportHeight: 1280,
      screenWidth: 800,
      screenHeight: 1280,
      platform: "android",
      isNative: true
    });

    expect(tablet.os).toBe("android");
    expect(tablet.deviceKind).toBe("android-tablet");
    expect(tablet.layoutMode).toBe("tablet");
    expect(tablet.label).toBe("Android Tablet");
  });

  it("detects Desktop PC cleanly", () => {
    const pc = detectDevice({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      maxTouchPoints: 0,
      viewportWidth: 1440,
      viewportHeight: 900,
      screenWidth: 1920,
      screenHeight: 1080,
      platform: "web",
      isNative: false,
      isStandalone: false
    });

    expect(pc.os).toBe("windows");
    expect(pc.deviceKind).toBe("desktop");
    expect(pc.layoutMode).toBe("desktop");
    expect(pc.orientation).toBe("landscape");
    expect(pc.isTouch).toBe(false);
    expect(pc.label).toBe("Desktop PC");
  });

  it("writes device compatibility attributes and --app-dvh to documentElement", () => {
    const dataset: Record<string, string> = {};
    const properties: Record<string, string> = {};
    vi.stubGlobal("document", {
      documentElement: {
        dataset,
        style: {
          setProperty(key: string, val: string) {
            properties[key] = val;
          }
        }
      }
    });

    const profile = detectDevice({
      userAgent: "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X)",
      maxTouchPoints: 5,
      viewportWidth: 1024,
      viewportHeight: 768,
      screenWidth: 768,
      screenHeight: 1024,
      platform: "ios",
      isNative: true,
      isStandalone: true
    });

    applyDeviceAttributes(profile);

    expect(dataset.os).toBe("ios");
    expect(dataset.device).toBe("ipad");
    expect(dataset.layout).toBe("desktop");
    expect(dataset.orientation).toBe("landscape");
    expect(dataset.touch).toBe("true");
    expect(dataset.native).toBe("true");
    expect(dataset.standalone).toBe("true");
    expect(properties["--app-dvh"]).toBe("768px");
  });

  it("locks viewport zoom only in standalone PWA or native mode and keeps browser zoomable", () => {
    const viewportAttrs: Record<string, string> = {};
    const viewportMeta = {
      setAttribute(k: string, v: string) {
        viewportAttrs[k] = v;
      }
    };
    vi.stubGlobal("document", {
      documentElement: {
        dataset: {},
        style: { setProperty: vi.fn() }
      },
      querySelector(selector: string) {
        return selector === 'meta[name="viewport"]' ? viewportMeta : null;
      }
    });

    const pwaProfile = detectDevice({
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)",
      viewportWidth: 390,
      viewportHeight: 844,
      platform: "web",
      isNative: false,
      isStandalone: true
    });
    applyDeviceAttributes(pwaProfile);
    expect(viewportAttrs.content).toBe(APP_LOCKED_VIEWPORT_CONTENT);

    const browserProfile = detectDevice({
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)",
      viewportWidth: 390,
      viewportHeight: 844,
      platform: "web",
      isNative: false,
      isStandalone: false
    });
    applyDeviceAttributes(browserProfile);
    expect(viewportAttrs.content).toBe(BROWSER_VIEWPORT_CONTENT);
  });
});
