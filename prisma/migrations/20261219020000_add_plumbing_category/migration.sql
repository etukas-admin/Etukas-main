-- Additive, idempotent migration for the Plumbing & Bathware category
-- (Master families, SKUs, blanket partner rules, sparse SKU overrides, Plumber's Slip quotes)

DO $$ BEGIN
  CREATE TYPE "PlumbingMode" AS ENUM ('rough_in', 'bathware');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PlumbingSubCategory" AS ENUM (
    'pipes',
    'fittings',
    'tanks',
    'sanitaryware',
    'cp_fittings',
    'sinks_drains',
    'adhesives_pumps'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PlumbingSystemType" AS ENUM ('CPVC', 'uPVC', 'SWR', 'NA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PlumbingSizeTier" AS ENUM ('residential', 'all');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PlumbingQuoteStatus" AS ENUM ('open', 'quoted', 'accepted', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "plumbing_master_families" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "mode" "PlumbingMode" NOT NULL,
  "sub_category" "PlumbingSubCategory" NOT NULL,
  "brand_name" TEXT NOT NULL,
  "system_type" "PlumbingSystemType" NOT NULL DEFAULT 'NA',
  "name" TEXT NOT NULL,
  "collection_series" TEXT,
  "standard_code" TEXT,
  "image_url" TEXT,
  "specs_json" JSONB,
  "partner_id" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plumbing_master_families_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "plumbing_master_families_slug_key"
  ON "plumbing_master_families"("slug");
CREATE INDEX IF NOT EXISTS "plumbing_master_families_mode_sub_category_is_active_idx"
  ON "plumbing_master_families"("mode", "sub_category", "is_active");
CREATE INDEX IF NOT EXISTS "plumbing_master_families_brand_name_sub_category_system_type_idx"
  ON "plumbing_master_families"("brand_name", "sub_category", "system_type");
CREATE INDEX IF NOT EXISTS "plumbing_master_families_partner_id_idx"
  ON "plumbing_master_families"("partner_id");

DO $$ BEGIN
  ALTER TABLE "plumbing_master_families"
    ADD CONSTRAINT "plumbing_master_families_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "plumbing_master_skus" (
  "id" TEXT NOT NULL,
  "family_id" TEXT NOT NULL,
  "sku_code" TEXT NOT NULL,
  "variant_label" TEXT NOT NULL,
  "size_inch" TEXT,
  "size_mm" TEXT,
  "pressure_class" TEXT NOT NULL DEFAULT 'NA',
  "length_m" DECIMAL(5,2),
  "capacity_liters" INTEGER,
  "layers_count" INTEGER,
  "unit_label" TEXT NOT NULL,
  "mrp" DECIMAL(10,2) NOT NULL,
  "weight_kg" DECIMAL(8,3),
  "is_residential_standard" BOOLEAN NOT NULL DEFAULT true,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "plumbing_master_skus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "plumbing_master_skus_sku_code_key"
  ON "plumbing_master_skus"("sku_code");
CREATE INDEX IF NOT EXISTS "plumbing_master_skus_family_id_sort_order_idx"
  ON "plumbing_master_skus"("family_id", "sort_order");
CREATE INDEX IF NOT EXISTS "plumbing_master_skus_is_residential_standard_idx"
  ON "plumbing_master_skus"("is_residential_standard");

DO $$ BEGIN
  ALTER TABLE "plumbing_master_skus"
    ADD CONSTRAINT "plumbing_master_skus_family_id_fkey"
    FOREIGN KEY ("family_id") REFERENCES "plumbing_master_families"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "partner_plumbing_rules" (
  "id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "brand_name" TEXT NOT NULL,
  "sub_category" "PlumbingSubCategory" NOT NULL,
  "system_type" "PlumbingSystemType" NOT NULL DEFAULT 'NA',
  "default_discount_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "active_size_tier" "PlumbingSizeTier" NOT NULL DEFAULT 'residential',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "partner_plumbing_rules_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "partner_plumbing_rules"
    ADD CONSTRAINT "partner_plumbing_rules_discount_range_check"
    CHECK ("default_discount_pct" >= 0 AND "default_discount_pct" <= 80);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "partner_plumbing_rules_partner_id_brand_name_sub_category_s_key"
  ON "partner_plumbing_rules"("partner_id", "brand_name", "sub_category", "system_type");
CREATE INDEX IF NOT EXISTS "partner_plumbing_rules_brand_name_sub_category_system_type__idx"
  ON "partner_plumbing_rules"("brand_name", "sub_category", "system_type", "is_active");
CREATE INDEX IF NOT EXISTS "partner_plumbing_rules_partner_id_is_active_idx"
  ON "partner_plumbing_rules"("partner_id", "is_active");

DO $$ BEGIN
  ALTER TABLE "partner_plumbing_rules"
    ADD CONSTRAINT "partner_plumbing_rules_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "partner_sku_overrides" (
  "id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "master_sku_id" TEXT NOT NULL,
  "custom_price" DECIMAL(10,2),
  "is_in_stock" BOOLEAN NOT NULL DEFAULT true,
  "lead_time_hours" INTEGER NOT NULL DEFAULT 0,
  "delivery_available" BOOLEAN NOT NULL DEFAULT true,
  "pickup_available" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "partner_sku_overrides_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "partner_sku_overrides_partner_id_master_sku_id_key"
  ON "partner_sku_overrides"("partner_id", "master_sku_id");
CREATE INDEX IF NOT EXISTS "partner_sku_overrides_master_sku_id_is_in_stock_idx"
  ON "partner_sku_overrides"("master_sku_id", "is_in_stock");

DO $$ BEGIN
  ALTER TABLE "partner_sku_overrides"
    ADD CONSTRAINT "partner_sku_overrides_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "partner_sku_overrides"
    ADD CONSTRAINT "partner_sku_overrides_master_sku_id_fkey"
    FOREIGN KEY ("master_sku_id") REFERENCES "plumbing_master_skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "plumbing_quote_requests" (
  "id" TEXT NOT NULL,
  "customer_id" TEXT NOT NULL,
  "image_url" TEXT NOT NULL,
  "notes" TEXT,
  "location_text" TEXT NOT NULL,
  "lat" DECIMAL(9,6),
  "lng" DECIMAL(9,6),
  "status" "PlumbingQuoteStatus" NOT NULL DEFAULT 'open',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plumbing_quote_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "plumbing_quote_requests_status_created_at_idx"
  ON "plumbing_quote_requests"("status", "created_at");
CREATE INDEX IF NOT EXISTS "plumbing_quote_requests_customer_id_created_at_idx"
  ON "plumbing_quote_requests"("customer_id", "created_at");

DO $$ BEGIN
  ALTER TABLE "plumbing_quote_requests"
    ADD CONSTRAINT "plumbing_quote_requests_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "plumbing_quote_responses" (
  "id" TEXT NOT NULL,
  "request_id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "total_quote_amount" DECIMAL(12,2) NOT NULL,
  "estimate_image_url" TEXT,
  "partner_notes" TEXT,
  "delivery_eta" TEXT NOT NULL DEFAULT 'Same / Next Day',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plumbing_quote_responses_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "plumbing_quote_responses_request_id_partner_id_key"
  ON "plumbing_quote_responses"("request_id", "partner_id");
CREATE INDEX IF NOT EXISTS "plumbing_quote_responses_partner_id_created_at_idx"
  ON "plumbing_quote_responses"("partner_id", "created_at");

DO $$ BEGIN
  ALTER TABLE "plumbing_quote_responses"
    ADD CONSTRAINT "plumbing_quote_responses_request_id_fkey"
    FOREIGN KEY ("request_id") REFERENCES "plumbing_quote_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "plumbing_quote_responses"
    ADD CONSTRAINT "plumbing_quote_responses_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
