import { describe, expect, it } from "vitest";
import {
  ALL_POLICIES,
  CATEGORY_POLICIES,
  CORE_POLICIES,
  ETUKAS_LEGAL_CONFIG,
  getPolicyBySlug,
  getPolicyRoutePath
} from "./data";

describe("Etukas Policies & Terms data", () => {
  it("combines core and category policies with at least 20 documents", () => {
    expect(CORE_POLICIES.length).toBe(8);
    expect(CATEGORY_POLICIES.length).toBe(12);
    expect(ALL_POLICIES.length).toBe(CORE_POLICIES.length + CATEGORY_POLICIES.length);
    expect(ALL_POLICIES.length).toBeGreaterThanOrEqual(20);
  });

  it("ensures every policy slug is unique and lowercase kebab-case", () => {
    const seen = new Set<string>();
    for (const policy of ALL_POLICIES) {
      expect(policy.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(seen.has(policy.slug)).toBe(false);
      seen.add(policy.slug);
    }
  });

  it("ensures every policy has valid metadata, sections, and non-empty blocks", () => {
    for (const policy of ALL_POLICIES) {
      expect(policy.title.trim().length).toBeGreaterThan(0);
      expect(policy.navLabel.trim().length).toBeGreaterThan(0);
      expect(policy.summary.trim().length).toBeGreaterThan(0);
      expect(policy.sections.length).toBeGreaterThanOrEqual(3);

      const sectionIds = new Set<string>();
      for (const section of policy.sections) {
        expect(section.id.trim().length).toBeGreaterThan(0);
        expect(sectionIds.has(section.id)).toBe(false);
        sectionIds.add(section.id);
        expect(section.roman.trim().length).toBeGreaterThan(0);
        expect(section.heading.trim().length).toBeGreaterThan(0);
        expect(section.blocks.length).toBeGreaterThan(0);
      }
    }
  });

  it("looks up core and category policies cleanly via getPolicyBySlug", () => {
    expect(getPolicyBySlug("terms")?.title).toBe("Terms of Service");
    expect(getPolicyBySlug("privacy")?.title).toBe("Privacy Policy");
    expect(getPolicyBySlug("sand-policy")?.group).toBe("categories");
    expect(getPolicyBySlug("paints-policy")?.group).toBe("categories");
    expect(getPolicyBySlug("seller-partner")?.group).toBe("core");
    expect(getPolicyBySlug("  TERMS  ")?.slug).toBe("terms");
    expect(getPolicyBySlug("does-not-exist")).toBeUndefined();
    expect(getPolicyBySlug("")).toBeUndefined();
  });

  it("maps canonical routes for terms, privacy, and other policies", () => {
    expect(getPolicyRoutePath("terms")).toBe("/terms");
    expect(getPolicyRoutePath("privacy")).toBe("/privacy");
    expect(getPolicyRoutePath("sand-policy")).toBe("/policies/sand-policy");
    expect(ETUKAS_LEGAL_CONFIG.domain).toBe("www.etukas.com");
  });
});
