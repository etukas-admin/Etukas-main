-- Additive, idempotent migration for Unified Trade Catalog (domain = 'paints') & Custom Shade Confirmations

DO $$ BEGIN
  CREATE TYPE "PaintMode" AS ENUM ('finishes', 'prep_waterproofing');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaintSubCategory" AS ENUM (
    'interior_paints',
    'exterior_paints',
    'wood_metal',
    'putty_primers',
    'waterproofing',
    'tools_sundries'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaintTier" AS ENUM ('economy', 'mid', 'luxury', 'standard');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaintFinishType" AS ENUM (
    'matte',
    'soft_sheen',
    'high_sheen',
    'gloss',
    'satin',
    'primer',
    'putty',
    'coating'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaintBaseType" AS ENUM ('water_based', 'solvent_based', 'cement_based', 'accessory');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ShadePricingMode" AS ENUM ('fixed_white', 'one_price', 'tint_quote_required');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ShadeTier" AS ENUM ('light', 'mid', 'dark', 'custom');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "ShadeConfirmationStatus" AS ENUM (
    'pending_dealer',
    'quoted_awaiting_buyer',
    'buyer_confirmed_locked',
    'mixed_dispatched',
    'rejected',
    'expired'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "trade_master_families" (
  "id" TEXT NOT NULL,
  "domain" TEXT NOT NULL DEFAULT 'paints',
  "slug" TEXT NOT NULL,
  "mode" "PaintMode" NOT NULL,
  "sub_category" "PaintSubCategory" NOT NULL,
  "brand_name" TEXT NOT NULL,
  "series_name" TEXT,
  "tier" "PaintTier" NOT NULL DEFAULT 'standard',
  "finish_type" "PaintFinishType" NOT NULL DEFAULT 'matte',
  "base_type" "PaintBaseType" NOT NULL DEFAULT 'water_based',
  "coverage_sqft_per_unit" DECIMAL(7,2),
  "recommended_coats" INTEGER NOT NULL DEFAULT 2,
  "warranty_years" INTEGER,
  "shade_pricing_mode" "ShadePricingMode" NOT NULL DEFAULT 'fixed_white',
  "is_sealed_factory_pack" BOOLEAN NOT NULL DEFAULT true,
  "name" TEXT NOT NULL,
  "image_url" TEXT,
  "specs_json" JSONB,
  "partner_id" TEXT,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "trade_master_families_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "trade_master_families_slug_key"
  ON "trade_master_families"("slug");
CREATE INDEX IF NOT EXISTS "trade_master_families_domain_mode_sub_category_is_active_idx"
  ON "trade_master_families"("domain", "mode", "sub_category", "is_active");
CREATE INDEX IF NOT EXISTS "trade_master_families_brand_name_sub_category_tier_idx"
  ON "trade_master_families"("brand_name", "sub_category", "tier");
CREATE INDEX IF NOT EXISTS "trade_master_families_partner_id_idx"
  ON "trade_master_families"("partner_id");

DO $$ BEGIN
  ALTER TABLE "trade_master_families"
    ADD CONSTRAINT "trade_master_families_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "trade_master_skus" (
  "id" TEXT NOT NULL,
  "family_id" TEXT NOT NULL,
  "sku_code" TEXT NOT NULL,
  "variant_label" TEXT NOT NULL,
  "pack_size_value" DECIMAL(8,2) NOT NULL,
  "pack_unit" TEXT NOT NULL,
  "mrp" DECIMAL(10,2) NOT NULL,
  "weight_kg" DECIMAL(8,3),
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "trade_master_skus_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "trade_master_skus_sku_code_key"
  ON "trade_master_skus"("sku_code");
CREATE INDEX IF NOT EXISTS "trade_master_skus_family_id_sort_order_idx"
  ON "trade_master_skus"("family_id", "sort_order");

DO $$ BEGIN
  ALTER TABLE "trade_master_skus"
    ADD CONSTRAINT "trade_master_skus_family_id_fkey"
    FOREIGN KEY ("family_id") REFERENCES "trade_master_families"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "partner_trade_rules" (
  "id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "domain" TEXT NOT NULL DEFAULT 'paints',
  "brand_name" TEXT NOT NULL,
  "sub_category" "PaintSubCategory" NOT NULL,
  "default_discount_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  "has_tinting_machine" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "partner_trade_rules_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "partner_trade_rules"
    ADD CONSTRAINT "partner_trade_rules_discount_range_check"
    CHECK ("default_discount_pct" >= 0 AND "default_discount_pct" <= 75);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "partner_trade_rules_partner_id_domain_brand_name_sub_catego_key"
  ON "partner_trade_rules"("partner_id", "domain", "brand_name", "sub_category");
CREATE INDEX IF NOT EXISTS "partner_trade_rules_domain_brand_name_sub_category_is_activ_idx"
  ON "partner_trade_rules"("domain", "brand_name", "sub_category", "is_active");
CREATE INDEX IF NOT EXISTS "partner_trade_rules_partner_id_is_active_idx"
  ON "partner_trade_rules"("partner_id", "is_active");

DO $$ BEGIN
  ALTER TABLE "partner_trade_rules"
    ADD CONSTRAINT "partner_trade_rules_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "partner_trade_sku_overrides" (
  "id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "master_sku_id" TEXT NOT NULL,
  "custom_price" DECIMAL(10,2),
  "is_in_stock" BOOLEAN NOT NULL DEFAULT true,
  "lead_time_hours" INTEGER NOT NULL DEFAULT 0,
  "delivery_available" BOOLEAN NOT NULL DEFAULT true,
  "pickup_available" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "partner_trade_sku_overrides_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "partner_trade_sku_overrides_partner_id_master_sku_id_key"
  ON "partner_trade_sku_overrides"("partner_id", "master_sku_id");
CREATE INDEX IF NOT EXISTS "partner_trade_sku_overrides_master_sku_id_is_in_stock_idx"
  ON "partner_trade_sku_overrides"("master_sku_id", "is_in_stock");

DO $$ BEGIN
  ALTER TABLE "partner_trade_sku_overrides"
    ADD CONSTRAINT "partner_trade_sku_overrides_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "partner_trade_sku_overrides"
    ADD CONSTRAINT "partner_trade_sku_overrides_master_sku_id_fkey"
    FOREIGN KEY ("master_sku_id") REFERENCES "trade_master_skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "paint_shade_confirmations" (
  "id" TEXT NOT NULL,
  "customer_id" TEXT NOT NULL,
  "partner_id" TEXT NOT NULL,
  "master_sku_id" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "shade_code" TEXT NOT NULL,
  "shade_name" TEXT,
  "shade_tier" "ShadeTier" NOT NULL DEFAULT 'light',
  "base_unit_price" DECIMAL(10,2) NOT NULL,
  "tint_charge_per_unit" DECIMAL(10,2),
  "final_total_amount" DECIMAL(12,2),
  "status" "ShadeConfirmationStatus" NOT NULL DEFAULT 'pending_dealer',
  "non_returnable_ack" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "paint_shade_confirmations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "paint_shade_confirmations_customer_id_status_created_at_idx"
  ON "paint_shade_confirmations"("customer_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "paint_shade_confirmations_partner_id_status_created_at_idx"
  ON "paint_shade_confirmations"("partner_id", "status", "created_at");

DO $$ BEGIN
  ALTER TABLE "paint_shade_confirmations"
    ADD CONSTRAINT "paint_shade_confirmations_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "paint_shade_confirmations"
    ADD CONSTRAINT "paint_shade_confirmations_partner_id_fkey"
    FOREIGN KEY ("partner_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "paint_shade_confirmations"
    ADD CONSTRAINT "paint_shade_confirmations_master_sku_id_fkey"
    FOREIGN KEY ("master_sku_id") REFERENCES "trade_master_skus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
