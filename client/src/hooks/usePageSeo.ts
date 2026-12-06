import { useEffect } from "react";

export const SITE_ORIGIN = "https://www.etukas.com";

export type PageSeoOptions = {
  title: string;
  description: string;
  canonicalPath: string;
  keywords?: string;
  ogType?: string;
  ogImage?: string;
  structuredData?: Record<string, unknown>;
};

type MetaTracker = {
  element: HTMLMetaElement;
  created: boolean;
  previousContent: string | null;
};

function upsertMetaTag(
  attrName: "name" | "property",
  attrValue: string,
  content: string
): MetaTracker {
  const existing = document.head.querySelector<HTMLMetaElement>(
    `meta[${attrName}="${attrValue}"]`
  );
  if (existing) {
    const previousContent = existing.getAttribute("content");
    existing.setAttribute("content", content);
    return { element: existing, created: false, previousContent };
  }

  const meta = document.createElement("meta");
  meta.setAttribute(attrName, attrValue);
  meta.setAttribute("content", content);
  document.head.appendChild(meta);
  return { element: meta, created: true, previousContent: null };
}

function normalizeCanonicalUrl(canonicalPath: string): string {
  if (/^https?:\/\//i.test(canonicalPath)) {
    return canonicalPath;
  }
  const normalizedPath = canonicalPath.startsWith("/") ? canonicalPath : `/${canonicalPath}`;
  return `${SITE_ORIGIN}${normalizedPath}`;
}

export function usePageSeo({
  title,
  description,
  canonicalPath,
  keywords,
  ogType = "website",
  ogImage = `${SITE_ORIGIN}/etukas-logo.png`,
  structuredData
}: PageSeoOptions) {
  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const previousTitle = document.title;
    document.title = title;

    const canonicalUrl = normalizeCanonicalUrl(canonicalPath);
    const metaTrackers: MetaTracker[] = [
      upsertMetaTag("name", "description", description),
      upsertMetaTag("property", "og:site_name", "Etukas.com"),
      upsertMetaTag("property", "og:type", ogType),
      upsertMetaTag("property", "og:title", title),
      upsertMetaTag("property", "og:description", description),
      upsertMetaTag("property", "og:url", canonicalUrl),
      upsertMetaTag("property", "og:image", ogImage),
      upsertMetaTag("name", "twitter:card", "summary_large_image"),
      upsertMetaTag("name", "twitter:title", title),
      upsertMetaTag("name", "twitter:description", description),
      upsertMetaTag("name", "twitter:image", ogImage)
    ];

    if (keywords) {
      metaTrackers.push(upsertMetaTag("name", "keywords", keywords));
    }

    const existingCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const canonicalCreated = !existingCanonical;
    const previousCanonicalHref = existingCanonical?.getAttribute("href") ?? null;
    const canonicalLink = existingCanonical ?? document.createElement("link");
    canonicalLink.setAttribute("rel", "canonical");
    canonicalLink.setAttribute("href", canonicalUrl);
    if (canonicalCreated) {
      document.head.appendChild(canonicalLink);
    }

    let ldJsonScript: HTMLScriptElement | null = null;
    if (structuredData) {
      ldJsonScript = document.createElement("script");
      ldJsonScript.type = "application/ld+json";
      ldJsonScript.setAttribute("data-etukas-seo", "page");
      ldJsonScript.text = JSON.stringify(structuredData);
      document.head.appendChild(ldJsonScript);
    }

    return () => {
      document.title = previousTitle;

      for (const tracker of metaTrackers) {
        if (tracker.created) {
          tracker.element.remove();
        } else if (tracker.previousContent !== null) {
          tracker.element.setAttribute("content", tracker.previousContent);
        } else {
          tracker.element.removeAttribute("content");
        }
      }

      if (canonicalCreated) {
        canonicalLink.remove();
      } else if (previousCanonicalHref !== null) {
        canonicalLink.setAttribute("href", previousCanonicalHref);
      } else {
        canonicalLink.removeAttribute("href");
      }

      if (ldJsonScript) {
        ldJsonScript.remove();
      }
    };
  }, [canonicalPath, description, keywords, ogImage, ogType, structuredData, title]);
}
