# Etukas Policies & Terms — Quick Edit Guide

All legal copy is separated from UI code so you can update dates, contact details, fees, or policy clauses in seconds without modifying React components.

## Where to edit

1. **Global dates, emails, domain & jurisdiction**
   - Edit `client/src/features/policies/data/policyConfig.ts`
   - Update `ETUKAS_LEGAL_CONFIG.lastUpdated`, `supportEmail`, `partnerEmail`, `grievanceEmail`, or `governingLaw`.

2. **Core platform policies** (Guidelines, Privacy, Terms, Orders/Cancellation/Refunds, Delivery & Live Tracking, Seller & Partner, Account/Security, Licences & Grievances)
   - Edit `client/src/features/policies/data/corePolicies.ts`

3. **Category & service policies** (Sand & River Sand, Cement, TMT Steel, Bricks & Blocks, Aggregates, Tiles & Marbles, Paints/Putty/Waterproofing, Plumbing & Electricals, Cement Articles, Technicians, Ranking & Ads, Reviews & Feedback)
   - Edit `client/src/features/policies/data/categoryPolicies.ts`

## Adding a new policy page
1. Add a new object matching `PolicyDocument` in `corePolicies.ts` (for `group: "core"`) or `categoryPolicies.ts` (for `group: "categories"`).
2. Choose a unique lowercase kebab-case `slug` (for example `"equipment-rentals-policy"`).
3. It will automatically appear in the Policies Center drawer/sidebar, be accessible at `/policies/<slug>`, and be covered by `policies.test.ts`.
