-- Additive, idempotent migration for Electricals Category (reusing shared quote_requests/responses with domain column)

-- 1. Generalize quote-slip table with domain scoping ('plumbing' | 'electricals')
ALTER TABLE "plumbing_quote_requests"
  ADD COLUMN IF NOT EXISTS "domain" TEXT NOT NULL DEFAULT 'plumbing';

CREATE INDEX IF NOT EXISTS "plumbing_quote_requests_domain_status_created_at_idx"
  ON "plumbing_quote_requests"("domain", "status", "created_at");

-- 2. Electricals Enums
DO $$ BEGIN
  CREATE TYPE "ElectricalMode" AS ENUM ('rough_in', 'finishing');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ElectricalSubCategory" AS ENUM (
    'conduits',
    'wires',
    'switchgear',
    'switches',
    'lighting',
    'fans_accessories'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Electrical Master Families
CREATE TABLE IF NOT EXISTS "electrical_master_families" (
  "id" TEXT NOT NULL,
  "domain" TEXT NOT NULL DEFAULT 'electricals',
  "slug" TEXT NOT NULL,
  "mode" "ElectricalMode" NOT NULL,
  "sub_category" "ElectricalSubCategory" NOT NULL,
  "brand_name" TEXT NOT NULL,
  "series_name" TEXT,
  "insulation_or_grade" TEXT NOT NULL DEFAULT 'Standard',
  "standard_code" TEXT,
  "name" TEXT NOT NULL,
  "image_url" TEXT,
  "specs_json" JSONB,
  "partner_id" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "electrical_master_families_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "electrical_master_families_slug_key"
  ON "electrical_master_families"("slug");
CREATE INDEX IF NOT EXISTS "electrical_master_families_domain_mode_sub_category_is_acti_idx"
  ON "electrical_master_families"("domain", "mode", "sub_category", "is_active");
CREATE INDEX IF NOT EXISTS "electrical_master_families_brand_name_sub_category_insulati_idx"
  ON "electrical_master_families"("brand_name", "sub_category", "insulation_or_grade");
CREATE INDEX IF NOT EXISTS "electrical_master_families_partner_id_idx"
  ON "electrical_master_families"("partner_id");

DO $$ BEGIN
  ALTER TABLE "electrical_master_families"
    ADD CONSTRAINT "electrical_master_families_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4. Electrical Master SKUs
CREATE TABLE IF NOT EXISTS "electrical_master_skus" (
  "id" TEXT NOT NULL,
  "family_id" TEXT NOT NULL,
  "sku_code" TEXT NOT NULL,
  "variant_label" TEXT NOT NULL,
  "size_sqmm" DECIMAL(5,2),
  "conduit_size_mm" INTEGER,
  "amp_rating" INTEGER,
  "poles" TEXT,
  "module_count" INTEGER,
  "wattage" INTEGER,
  "sweep_mm" INTEGER,
  "coil_length_m" INTEGER,
  "unit_label" TEXT NOT NULL,
  "usage_hint" TEXT,
  "mrp" DECIMAL(10,2) NOT NULL,
  "is_residential_standard" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "electrical_master_skus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "electrical_master_skus_sku_code_key"
  ON "electrical_master_skus"("sku_code");
CREATE INDEX IF NOT EXISTS "electrical_master_skus_family_id_sort_order_idx"
  ON "electrical_master_skus"("family_id", "sort_order");
CREATE INDEX IF NOT EXISTS "electrical_master_skus_is_residential_standard_idx"
  ON "electrical_master_skus"("is_residential_standard");

DO $$ BEGIN
  ALTER TABLE "electrical_master_skus"
    ADD CONSTRAINT "electrical_master_skus_family_id_fkey"
    FOREIGN KEY ("family_id") REFERENCES "electrical_master_families"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 5. Partner Electrical Blanket Discount Rules (0-85%)
CREATE TABLE IF NOT EXISTS "partner_electrical_rules" (
  "id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "domain" TEXT NOT NULL DEFAULT 'electricals',
  "brand_name" TEXT NOT NULL,
  "sub_category" "ElectricalSubCategory" NOT NULL,
  "series_or_grade" TEXT NOT NULL DEFAULT 'Standard',
  "default_discount_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "stocked_options_json" JSONB,
  "active_size_tier" "PlumbingSizeTier" NOT NULL DEFAULT 'residential',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "partner_electrical_rules_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "partner_electrical_rules"
    ADD CONSTRAINT "partner_electrical_rules_discount_range_check"
    CHECK ("default_discount_pct" >= 0 AND "default_discount_pct" <= 85);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "partner_electrical_rules_partner_id_domain_brand_name_sub_c_key"
  ON "partner_electrical_rules"("partner_id", "domain", "brand_name", "sub_category", "series_or_grade");
CREATE INDEX IF NOT EXISTS "partner_electrical_rules_brand_name_sub_category_series_or__idx"
  ON "partner_electrical_rules"("brand_name", "sub_category", "series_or_grade", "is_active");
CREATE INDEX IF NOT EXISTS "partner_electrical_rules_partner_id_is_active_idx"
  ON "partner_electrical_rules"("partner_id", "is_active");

DO $$ BEGIN
  ALTER TABLE "partner_electrical_rules"
    ADD CONSTRAINT "partner_electrical_rules_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 6. Partner Electrical Sparse SKU Overrides
CREATE TABLE IF NOT EXISTS "partner_electrical_sku_overrides" (
  "id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "master_sku_id" TEXT NOT NULL,
  "custom_price" DECIMAL(10,2),
  "is_in_stock" BOOLEAN NOT NULL DEFAULT true,
  "lead_time_hours" INTEGER NOT NULL DEFAULT 0,
  "delivery_available" BOOLEAN NOT NULL DEFAULT true,
  "pickup_available" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "partner_electrical_sku_overrides_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "partner_electrical_sku_overrides_partner_id_master_sku_id_key"
  ON "partner_electrical_sku_overrides"("partner_id", "master_sku_id");
CREATE INDEX IF NOT EXISTS "partner_electrical_sku_overrides_master_sku_id_is_in_stock_idx"
  ON "partner_electrical_sku_overrides"("master_sku_id", "is_in_stock");

DO $$ BEGIN
  ALTER TABLE "partner_electrical_sku_overrides"
    ADD CONSTRAINT "partner_electrical_sku_overrides_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "partner_electrical_sku_overrides"
    ADD CONSTRAINT "partner_electrical_sku_overrides_master_sku_id_fkey"
    FOREIGN KEY ("master_sku_id") REFERENCES "electrical_master_skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
