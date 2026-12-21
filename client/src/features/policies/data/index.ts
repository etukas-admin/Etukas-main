import { CATEGORY_POLICIES } from "./categoryPolicies";
import { CORE_POLICIES } from "./corePolicies";
import {
  ETUKAS_LEGAL_CONFIG,
  type PolicyBlock,
  type PolicyDocument,
  type PolicyGroup,
  type PolicySection
} from "./policyConfig";

export {
  CATEGORY_POLICIES,
  CORE_POLICIES,
  ETUKAS_LEGAL_CONFIG,
  type PolicyBlock,
  type PolicyDocument,
  type PolicyGroup,
  type PolicySection
};

export const ALL_POLICIES: PolicyDocument[] = [...CORE_POLICIES, ...CATEGORY_POLICIES];

export const DEFAULT_POLICY_SLUG = "terms";

export function getPolicyBySlug(slug?: string): PolicyDocument | undefined {
  if (!slug) return undefined;
  const normalized = slug.trim().toLowerCase();
  return ALL_POLICIES.find((doc) => doc.slug === normalized);
}

export function getPolicyRoutePath(slug: string): string {
  if (slug === "terms") return "/terms";
  if (slug === "privacy") return "/privacy";
  return `/policies/${slug}`;
}
