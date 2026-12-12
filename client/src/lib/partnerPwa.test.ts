import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearPartnerJustRegistered,
  dismissPartnerPwaPopup,
  hasPartnerJustRegistered,
  isPartnerPwaPopupDismissed,
  isPartnerStandalonePwa,
  markPartnerAccountCreated,
  resetPartnerPwaStateForTests,
  syncPartnerPwaHead
} from "./partnerPwa";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    }
  };
}

function setupMockBrowser(opts?: {
  standalone?: boolean;
  pathname?: string;
  search?: string;
}) {
  const localStorage = createMemoryStorage();
  const sessionStorage = createMemoryStorage();
  const headNodes: Array<{
    id?: string;
    rel?: string;
    href?: string;
    name?: string;
    content?: string;
    attributes: Record<string, string>;
    setAttribute: (k: string, v: string) => void;
    remove: () => void;
  }> = [];

  const themeMeta: (typeof headNodes)[number] = {
    name: "theme-color",
    content: "#C52228",
    attributes: { name: "theme-color", content: "#C52228" },
    setAttribute(k: string, v: string) {
      this.attributes[k] = v;
      if (k === "content") this.content = v;
    },
    remove() {
      const idx = headNodes.indexOf(this);
      if (idx >= 0) headNodes.splice(idx, 1);
    }
  };
  headNodes.push(themeMeta);

  const mockDocument = {
    head: {
      appendChild(el: (typeof headNodes)[number]) {
        headNodes.push(el);
        return el;
      },
      querySelector(selector: string) {
        if (selector === 'meta[name="theme-color"]') return themeMeta;
        return null;
      }
    },
    createElement() {
      const node: (typeof headNodes)[number] = {
        attributes: {},
        setAttribute(k: string, v: string) {
          this.attributes[k] = v;
        },
        remove() {
          const idx = headNodes.indexOf(node);
          if (idx >= 0) headNodes.splice(idx, 1);
        }
      };
      return node;
    },
    getElementById(id: string) {
      return headNodes.find((n) => n.id === id) ?? null;
    }
  };

  const mockWindow = {
    localStorage,
    sessionStorage,
    isSecureContext: false,
    location: {
      pathname: opts?.pathname ?? "/",
      search: opts?.search ?? "",
      hostname: "etukas.com"
    },
    navigator: {
      userAgent: "Mozilla/5.0",
      standalone: false
    },
    matchMedia: (q: string) => ({
      matches: q === "(display-mode: standalone)" ? Boolean(opts?.standalone) : false
    }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  };

  vi.stubGlobal("window", mockWindow);
  vi.stubGlobal("document", mockDocument);
  return { localStorage, sessionStorage, headNodes, themeMeta, mockWindow };
}

describe("partnerPwa helpers", () => {
  afterEach(() => {
    resetPartnerPwaStateForTests();
    vi.unstubAllGlobals();
  });

  it("returns false for isPartnerStandalonePwa in regular browser tabs and true when opened as Partner PWA", () => {
    setupMockBrowser({ standalone: false, pathname: "/", search: "" });
    expect(isPartnerStandalonePwa()).toBe(false);

    vi.unstubAllGlobals();
    const { sessionStorage, localStorage } = setupMockBrowser({
      standalone: true,
      pathname: "/partner-dashboard",
      search: "?pwa=partner"
    });
    expect(isPartnerStandalonePwa()).toBe(true);
    expect(sessionStorage.getItem("etukas_partner_pwa_session")).toBe("1");
    expect(localStorage.getItem("etukas_partner_pwa_installed")).toBe("1");
  });

  it("tracks newly registered partner popup flag and dismiss cooldown", () => {
    setupMockBrowser();

    expect(hasPartnerJustRegistered()).toBe(false);
    expect(isPartnerPwaPopupDismissed(7)).toBe(false);

    dismissPartnerPwaPopup();
    expect(isPartnerPwaPopupDismissed(7)).toBe(true);

    markPartnerAccountCreated();
    expect(hasPartnerJustRegistered()).toBe(true);
    expect(isPartnerPwaPopupDismissed(7)).toBe(false);

    clearPartnerJustRegistered();
    expect(hasPartnerJustRegistered()).toBe(false);
  });

  it("injects partner-manifest.json only when enabled and removes it on Customer Marketplace", () => {
    const { headNodes, themeMeta } = setupMockBrowser();

    syncPartnerPwaHead(true);
    const manifestNode = headNodes.find((n) => n.id === "etukas-partner-manifest");
    expect(manifestNode).toBeDefined();
    expect(manifestNode?.href).toBe("/partner-manifest.json");
    expect(themeMeta.content).toBe("#0f172a");

    syncPartnerPwaHead(false);
    expect(headNodes.find((n) => n.id === "etukas-partner-manifest")).toBeUndefined();
    expect(themeMeta.content).toBe("#C52228");
  });
});
