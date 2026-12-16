export const AD_BANNER_SECTIONS = [
  { id: 1, label: "Section 1 · Top Side Banners", shortLabel: "Top Side" },
  { id: 2, label: "Section 2 · Featured Brands", shortLabel: "Featured Brands" },
  { id: 3, label: "Section 3 · Mid-Page Spotlight", shortLabel: "Mid-Page Spotlight" }
] as const;

export type AdBannerSectionId = (typeof AD_BANNER_SECTIONS)[number]["id"];

export type AdBannerSectionDefinition = {
  readonly id: AdBannerSectionId;
  readonly label: string;
  readonly shortLabel: string;
};

const HOME_SECTIONS: readonly AdBannerSectionDefinition[] = [
  { id: 1, label: "Top Side Banners", shortLabel: "Top Side" },
  { id: 2, label: "Featured Brands Banners", shortLabel: "Featured Brands" },
  { id: 3, label: "Mid-Page Spotlight Banners", shortLabel: "Mid-Page Spotlight" }
];

const CATEGORY_TOP_SECTION: readonly AdBannerSectionDefinition[] = [
  { id: 1, label: "Top Side Banners", shortLabel: "Top Side" }
];

export type AdBannerPageAudience = "customer" | "partner";

export const AD_BANNER_PAGES = [
  {
    key: "home",
    label: "Home Page Banners",
    shortLabel: "Home",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products",
    sections: HOME_SECTIONS
  },
  {
    key: "bricks-blocks",
    label: "Bricks Page Banners",
    shortLabel: "Bricks",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products/bricks-blocks",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "cement",
    label: "Cement Page Banners",
    shortLabel: "Cement",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products/cement",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "steel-iron-bars",
    label: "TMT Steel Page Banners",
    shortLabel: "TMT Steel",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/categories/tmt-steel",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "sand-aggregates",
    label: "Sand Page Banners",
    shortLabel: "Sand",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products/sand-aggregates",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "stones-aggregates",
    label: "Stone / Aggregates Banners",
    shortLabel: "Stone / Agg.",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products/stones-aggregates",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "tiles-flooring",
    label: "Tiles / Marbles Banners",
    shortLabel: "Tiles / Marbles",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products/tiles-flooring",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "paints",
    label: "Paints Page Banners",
    shortLabel: "Paints",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products?category=paints",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "plumbing",
    label: "Plumbing Page Banners",
    shortLabel: "Plumbing",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products?category=plumbing",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "electrical-materials",
    label: "Electricals Page Banners",
    shortLabel: "Electricals",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products?category=electrical-materials",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "cement-poles",
    label: "Cement Articles Banners",
    shortLabel: "Cement Articles",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products?category=cement-poles",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "technicians",
    label: "Technicians Page Banners",
    shortLabel: "Technicians",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/technicians",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "machinery",
    label: "Machinery Page Banners",
    shortLabel: "Machinery",
    audience: "customer" as AdBannerPageAudience,
    defaultLink: "/products?category=machinery",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "partner-hub",
    label: "Partner Hub Banners",
    shortLabel: "Partner Hub",
    audience: "partner" as AdBannerPageAudience,
    defaultLink: "/partner-hub",
    sections: CATEGORY_TOP_SECTION
  },
  {
    key: "partner-dashboard",
    label: "Partner Dashboard Banners",
    shortLabel: "Partner Dashboard",
    audience: "partner" as AdBannerPageAudience,
    defaultLink: "/partner-dashboard",
    sections: CATEGORY_TOP_SECTION
  }
] as const;

export type AdBannerPageConfig = (typeof AD_BANNER_PAGES)[number];
export type AdBannerPageKey = AdBannerPageConfig["key"];

export const CUSTOMER_AD_BANNER_PAGES = AD_BANNER_PAGES.filter(
  (page) => page.audience === "customer"
);
export const PARTNER_AD_BANNER_PAGES = AD_BANNER_PAGES.filter(
  (page) => page.audience === "partner"
);

export const AD_BANNER_PAGE_KEYS = AD_BANNER_PAGES.map(
  (page) => page.key
) as unknown as readonly [AdBannerPageKey, ...AdBannerPageKey[]];

export const DEFAULT_AD_BANNER_PAGE_KEY: AdBannerPageKey = "home";

export const AD_BANNER_MIN_SECTION = 1;
export const AD_BANNER_MAX_SECTION = AD_BANNER_SECTIONS.length;

export const AD_BANNER_MIN_SLOT = 1;
export const AD_BANNER_MAX_SLOTS = 10;
export const AD_BANNER_SLOTS: readonly number[] = Array.from(
  { length: AD_BANNER_MAX_SLOTS },
  (_, index) => index + 1
);

export const AD_BANNER_MAX_KB = 500;
export const AD_BANNER_MAX_BYTES = AD_BANNER_MAX_KB * 1024;
export const AD_BANNER_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
] as const;
export type AdBannerAllowedMimeType = (typeof AD_BANNER_ALLOWED_MIME_TYPES)[number];

export const AD_BANNER_RECOMMENDED_WIDTH = 1600;
export const AD_BANNER_RECOMMENDED_HEIGHT = 780;
export const AD_BANNER_ASPECT_RATIO = 3198 / 1560;

export const AD_BANNER_DEFAULT_LINK = "/products";
export const AD_BANNER_MAX_NICKNAME_LENGTH = 80;
export const AD_BANNER_MAX_TITLE_LENGTH = 120;
export const AD_BANNER_MAX_LINK_LENGTH = 500;

export function getAdBannerPageConfig(pageKey?: string | null): AdBannerPageConfig {
  if (pageKey) {
    const found = AD_BANNER_PAGES.find((page) => page.key === pageKey);
    if (found) return found;
  }
  return AD_BANNER_PAGES[0];
}

export function getAdBannerSectionsForPage(
  pageKey: AdBannerPageKey
): readonly AdBannerSectionDefinition[] {
  return getAdBannerPageConfig(pageKey).sections;
}

export function isValidAdBannerSectionForPage(
  pageKey: AdBannerPageKey,
  section: number
): boolean {
  return getAdBannerSectionsForPage(pageKey).some((item) => item.id === section);
}

export function formatAdminBannerSlotLabel(
  bannerNumber: number,
  nickname?: string | null
): string {
  const trimmed = nickname?.trim();
  return trimmed ? `Banner ${bannerNumber} (${trimmed})` : `Banner ${bannerNumber}`;
}

/**
 * Validates and normalizes an ad banner click-through URL.
 * Allows internal paths starting with `/` (excluding protocol-relative `//`)
 * or valid `https://` URLs; rejects unsafe schemes like `javascript:` or `http://`.
 */
export function sanitizeAdBannerLink(raw?: string | null): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > AD_BANNER_MAX_LINK_LENGTH) {
    return null;
  }

  // Reject whitespace or control characters in URLs.
  if (/[\s\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) {
      return null;
    }
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }

  return null;
}

export function isExternalAdBannerLink(href: string): boolean {
  return href.startsWith("https://");
}

/**
 * Resolves a banner's click target to a safe route or external HTTPS URL,
 * falling back to the provided default link (or `AD_BANNER_DEFAULT_LINK`).
 */
export function resolveAdBannerHref(
  raw?: string | null,
  fallbackHref: string = AD_BANNER_DEFAULT_LINK
): {
  href: string;
  isExternal: boolean;
} {
  const sanitized = sanitizeAdBannerLink(raw);
  if (!sanitized) {
    const safeFallback = sanitizeAdBannerLink(fallbackHref) ?? AD_BANNER_DEFAULT_LINK;
    return {
      href: safeFallback,
      isExternal: isExternalAdBannerLink(safeFallback)
    };
  }
  return {
    href: sanitized,
    isExternal: isExternalAdBannerLink(sanitized)
  };
}
