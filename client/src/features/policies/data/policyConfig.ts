export type PolicyGroup = "core" | "categories";

export type PolicyBlock =
  | { type: "p"; text: string }
  | { type: "bold"; text: string }
  | { type: "bullets"; items: string[] }
  | {
      type: "callout";
      title: string;
      text: string;
      tone?: "info" | "warning";
    };

export type PolicySection = {
  id: string;
  roman: string;
  heading: string;
  blocks: PolicyBlock[];
};

export type PolicyDocument = {
  slug: string;
  navLabel: string;
  title: string;
  group: PolicyGroup;
  lastUpdated?: string;
  summary: string;
  sections: PolicySection[];
};

/**
 * Central configuration for all Etukas legal, policy, and compliance documents.
 * Update dates, emails, entity info, or regional jurisdiction here to reflect
 * changes across the entire Policies Center instantly.
 */
export const ETUKAS_LEGAL_CONFIG = {
  brandName: "Etukas",
  domain: "www.etukas.com",
  websiteUrl: "https://www.etukas.com",
  supportEmail: "support@etukas.com",
  partnerEmail: "partners@etukas.com",
  grievanceEmail: "grievance@etukas.com",
  grievanceOfficerTitle: "Grievance Officer — Etukas Legal & Trust Desk",
  operatingRegion: "Andhra Pradesh & Telangana (expanding across India)",
  governingLaw:
    "Laws of India, subject to the jurisdiction of competent courts in Andhra Pradesh / Telangana",
  lastUpdated: "December 22, 2026"
} as const;
