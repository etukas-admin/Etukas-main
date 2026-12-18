-- Create enums idempotently
DO $$ BEGIN
    CREATE TYPE "SubscriptionTier" AS ENUM ('BASIC', 'PRO', 'PRO_ULTRA');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'EXPIRED', 'CANCELLED', 'PENDING');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "CampaignStatus" AS ENUM ('ACTIVE', 'PAUSED', 'EXPIRED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "RankingEventType" AS ENUM ('IMPRESSION', 'CLICK', 'ADD_TO_CART', 'ORDER_PLACED', 'ORDER_CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Additive columns on SellerProfile
ALTER TABLE "SellerProfile" ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMP(3);
ALTER TABLE "SellerProfile" ADD COLUMN IF NOT EXISTS "is_suspended" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SellerProfile" ADD COLUMN IF NOT EXISTS "fraud_flagged" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SellerProfile" ADD COLUMN IF NOT EXISTS "suspension_reason" TEXT;
CREATE INDEX IF NOT EXISTS "SellerProfile_verificationStatus_is_suspended_fraud_flagged_idx"
    ON "SellerProfile"("verificationStatus", "is_suspended", "fraud_flagged");

-- Backfill verified_at for already-approved sellers safely
UPDATE "SellerProfile"
SET "verified_at" = COALESCE("verified_at", "createdAt")
WHERE "verificationStatus" = 'APPROVED' AND "verified_at" IS NULL;

-- Additive columns on StoreProduct
ALTER TABLE "StoreProduct" ADD COLUMN IF NOT EXISTS "rate_confirmed_at" TIMESTAMP(3);
ALTER TABLE "StoreProduct" ADD COLUMN IF NOT EXISTS "delivery_fee_base_minor" INTEGER;
ALTER TABLE "StoreProduct" ADD COLUMN IF NOT EXISTS "delivery_fee_per_km_minor" INTEGER;
CREATE INDEX IF NOT EXISTS "StoreProduct_isActive_stockQuantity_priceMinor_idx"
    ON "StoreProduct"("isActive", "stockQuantity", "priceMinor");

-- Additive columns on Order
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "accepted_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "dispatched_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "delivered_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "promised_delivery_at" TIMESTAMP(3);
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "cancelled_by_role" TEXT;
CREATE INDEX IF NOT EXISTS "Order_storeId_status_createdAt_idx"
    ON "Order"("storeId", "status", "createdAt");

-- Create ranking_weights table
CREATE TABLE IF NOT EXISTS "ranking_weights" (
    "id" TEXT NOT NULL,
    "preset_key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "w_price" DECIMAL(4,3) NOT NULL,
    "w_distance" DECIMAL(4,3) NOT NULL,
    "w_reliability" DECIMAL(4,3) NOT NULL,
    "w_rating" DECIMAL(4,3) NOT NULL,
    "w_velocity" DECIMAL(4,3) NOT NULL,
    "w_freshness" DECIMAL(4,3) NOT NULL,
    "distance_decay_km" INTEGER NOT NULL DEFAULT 15,
    "cold_start_boost_pts" DECIMAL(4,2) NOT NULL DEFAULT 8.00,
    "cold_start_days" INTEGER NOT NULL DEFAULT 21,
    "bayesian_prior_mean" DECIMAL(3,2) NOT NULL DEFAULT 4.10,
    "bayesian_prior_count" INTEGER NOT NULL DEFAULT 10,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ranking_weights_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ranking_weights_sum_chk" CHECK (
        ABS(("w_price" + "w_distance" + "w_reliability" + "w_rating" + "w_velocity" + "w_freshness") - 1.0) < 0.002
    )
);
CREATE UNIQUE INDEX IF NOT EXISTS "ranking_weights_preset_key_key" ON "ranking_weights"("preset_key");

-- Seed default branded & bulk_local weight presets
INSERT INTO "ranking_weights" (
    "id", "preset_key", "label", "w_price", "w_distance", "w_reliability", "w_rating", "w_velocity", "w_freshness",
    "distance_decay_km", "cold_start_boost_pts", "cold_start_days", "bayesian_prior_mean", "bayesian_prior_count"
) VALUES
    ('rw_branded', 'branded', 'Branded Materials (Cement, TMT, Tiles, Electricals, Paints)', 0.280, 0.140, 0.250, 0.150, 0.100, 0.080, 15, 8.00, 21, 4.10, 10),
    ('rw_bulk_local', 'bulk_local', 'Bulk Local Materials (Sand, Bricks, Blocks, Aggregates)', 0.200, 0.250, 0.220, 0.180, 0.080, 0.070, 10, 8.00, 21, 4.10, 10)
ON CONFLICT ("preset_key") DO NOTHING;

-- Create seller_metrics_snapshots table
CREATE TABLE IF NOT EXISTS "seller_metrics_snapshots" (
    "store_id" TEXT NOT NULL,
    "seller_profile_id" TEXT NOT NULL,
    "orders_received_90d" INTEGER NOT NULL DEFAULT 0,
    "orders_accepted_90d" INTEGER NOT NULL DEFAULT 0,
    "orders_delivered_90d" INTEGER NOT NULL DEFAULT 0,
    "orders_on_time_90d" INTEGER NOT NULL DEFAULT 0,
    "seller_cancelled_90d" INTEGER NOT NULL DEFAULT 0,
    "orders_completed_30d" INTEGER NOT NULL DEFAULT 0,
    "verified_reviews_count" INTEGER NOT NULL DEFAULT 0,
    "verified_rating_avg" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "unique_buyers_180d" INTEGER NOT NULL DEFAULT 0,
    "repeat_buyers_180d" INTEGER NOT NULL DEFAULT 0,
    "fresh_listings_ratio" DECIMAL(4,3) NOT NULL DEFAULT 1,
    "active_in_stock_skus" INTEGER NOT NULL DEFAULT 0,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seller_metrics_snapshots_pkey" PRIMARY KEY ("store_id")
);
CREATE INDEX IF NOT EXISTS "seller_metrics_snapshots_seller_profile_id_idx" ON "seller_metrics_snapshots"("seller_profile_id");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_metrics_snapshots_store_id_fkey') THEN
        ALTER TABLE "seller_metrics_snapshots" ADD CONSTRAINT "seller_metrics_snapshots_store_id_fkey"
        FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Create subscription_plans table
CREATE TABLE IF NOT EXISTS "subscription_plans" (
    "id" TEXT NOT NULL,
    "tier" "SubscriptionTier" NOT NULL,
    "name" TEXT NOT NULL,
    "monthly_price_minor" INTEGER NOT NULL,
    "max_promoted_listings" INTEGER NOT NULL,
    "allowed_placements" TEXT[] NOT NULL,
    "max_promo_radius_km" INTEGER NOT NULL,
    "slot_priority" INTEGER NOT NULL,
    "badge_text" TEXT NOT NULL DEFAULT 'Featured',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "subscription_plans_tier_key" ON "subscription_plans"("tier");

INSERT INTO "subscription_plans" (
    "id", "tier", "name", "monthly_price_minor", "max_promoted_listings", "allowed_placements", "max_promo_radius_km", "slot_priority", "badge_text", "is_active"
) VALUES
    ('plan_basic', 'BASIC', 'Basic Featured', 99900, 2, ARRAY['category'], 25, 1, 'Featured', true),
    ('plan_pro', 'PRO', 'Pro Visibility', 249900, 6, ARRAY['category', 'search', 'spotlight'], 50, 2, 'Featured', true),
    ('plan_pro_ultra', 'PRO_ULTRA', 'Pro Ultra Partner', 499900, 15, ARRAY['homepage', 'category', 'search', 'spotlight', 'stores'], 100, 3, 'Sponsored', true)
ON CONFLICT ("tier") DO NOTHING;

-- Create seller_subscriptions table
CREATE TABLE IF NOT EXISTS "seller_subscriptions" (
    "id" TEXT NOT NULL,
    "seller_profile_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "tier" "SubscriptionTier" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "assigned_by_admin_id" TEXT,
    "payment_reference" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seller_subscriptions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "seller_subscriptions_seller_profile_id_status_starts_at_ends_at_idx"
    ON "seller_subscriptions"("seller_profile_id", "status", "starts_at", "ends_at");
CREATE INDEX IF NOT EXISTS "seller_subscriptions_status_ends_at_idx"
    ON "seller_subscriptions"("status", "ends_at");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_subscriptions_seller_profile_id_fkey') THEN
        ALTER TABLE "seller_subscriptions" ADD CONSTRAINT "seller_subscriptions_seller_profile_id_fkey"
        FOREIGN KEY ("seller_profile_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seller_subscriptions_plan_id_fkey') THEN
        ALTER TABLE "seller_subscriptions" ADD CONSTRAINT "seller_subscriptions_plan_id_fkey"
        FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

-- Create promotion_campaigns table
CREATE TABLE IF NOT EXISTS "promotion_campaigns" (
    "id" TEXT NOT NULL,
    "seller_profile_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "subscription_id" TEXT,
    "store_product_id" TEXT,
    "category_slug" TEXT,
    "placement" TEXT NOT NULL DEFAULT 'category',
    "title" TEXT,
    "offer_text" TEXT,
    "badge_label" TEXT NOT NULL DEFAULT 'Featured',
    "target_radius_km" INTEGER NOT NULL DEFAULT 25,
    "target_city" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'ACTIVE',
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "impressions_count" INTEGER NOT NULL DEFAULT 0,
    "clicks_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "promotion_campaigns_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "promotion_campaigns_status_placement_category_slug_starts_at_ends_at_idx"
    ON "promotion_campaigns"("status", "placement", "category_slug", "starts_at", "ends_at");
CREATE INDEX IF NOT EXISTS "promotion_campaigns_store_id_status_idx"
    ON "promotion_campaigns"("store_id", "status");
CREATE INDEX IF NOT EXISTS "promotion_campaigns_store_product_id_status_idx"
    ON "promotion_campaigns"("store_product_id", "status");
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'promotion_campaigns_seller_profile_id_fkey') THEN
        ALTER TABLE "promotion_campaigns" ADD CONSTRAINT "promotion_campaigns_seller_profile_id_fkey"
        FOREIGN KEY ("seller_profile_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'promotion_campaigns_store_id_fkey') THEN
        ALTER TABLE "promotion_campaigns" ADD CONSTRAINT "promotion_campaigns_store_id_fkey"
        FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'promotion_campaigns_subscription_id_fkey') THEN
        ALTER TABLE "promotion_campaigns" ADD CONSTRAINT "promotion_campaigns_subscription_id_fkey"
        FOREIGN KEY ("subscription_id") REFERENCES "seller_subscriptions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'promotion_campaigns_store_product_id_fkey') THEN
        ALTER TABLE "promotion_campaigns" ADD CONSTRAINT "promotion_campaigns_store_product_id_fkey"
        FOREIGN KEY ("store_product_id") REFERENCES "StoreProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Create category_cross_sell_rules table
CREATE TABLE IF NOT EXISTS "category_cross_sell_rules" (
    "id" TEXT NOT NULL,
    "source_category_slug" TEXT NOT NULL,
    "target_category_slug" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "reason_label" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "category_cross_sell_rules_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "category_cross_sell_rules_source_category_slug_target_category_slug_key"
    ON "category_cross_sell_rules"("source_category_slug", "target_category_slug");
CREATE INDEX IF NOT EXISTS "category_cross_sell_rules_source_category_slug_is_active_priority_idx"
    ON "category_cross_sell_rules"("source_category_slug", "is_active", "priority");

INSERT INTO "category_cross_sell_rules" ("id", "source_category_slug", "target_category_slug", "priority", "reason_label", "is_active") VALUES
    ('cs_cement_sand', 'cement', 'sand-aggregates', 1, 'Essential for concrete & mortar mix', true),
    ('cs_cement_tmt', 'cement', 'steel-iron-bars', 2, 'Pair with TMT steel for RCC slabs', true),
    ('cs_cement_stone', 'cement', 'stones-aggregates', 3, '20mm aggregate for structural concrete', true),
    ('cs_tmt_cement', 'steel-iron-bars', 'cement', 1, 'Required cement for RCC casting', true),
    ('cs_tmt_stone', 'steel-iron-bars', 'stones-aggregates', 2, 'Crushed stone for slab & column work', true),
    ('cs_tmt_sand', 'steel-iron-bars', 'sand-aggregates', 3, 'Concrete M-Sand for RCC work', true),
    ('cs_bricks_cement', 'bricks-blocks', 'cement', 1, 'PPC cement for masonry & plastering', true),
    ('cs_bricks_sand', 'bricks-blocks', 'sand-aggregates', 2, 'Fine P-Sand / M-Sand for brick mortar', true),
    ('cs_tiles_cement', 'tiles-flooring', 'cement', 1, 'Adhesive & base cement for tile laying', true),
    ('cs_tiles_sand', 'tiles-flooring', 'sand-aggregates', 2, 'Bedding sand for floor leveling', true),
    ('cs_tiles_plumbing', 'tiles-flooring', 'plumbing', 3, 'Bathroom & floor drain fittings', true),
    ('cs_sand_cement', 'sand-aggregates', 'cement', 1, 'Pair with cement for concrete & plaster', true),
    ('cs_sand_stone', 'sand-aggregates', 'stones-aggregates', 2, 'Complete your RCC aggregate mix', true),
    ('cs_stone_cement', 'stones-aggregates', 'cement', 1, 'High-strength OPC 53 cement for RCC', true),
    ('cs_stone_sand', 'stones-aggregates', 'sand-aggregates', 2, 'Washed M-Sand for concrete batching', true),
    ('cs_elec_plumb', 'electrical-materials', 'plumbing', 1, 'Complete MEP rough-in supplies', true),
    ('cs_elec_paints', 'electrical-materials', 'paints', 2, 'Wall finish after concealed wiring', true)
ON CONFLICT ("source_category_slug", "target_category_slug") DO NOTHING;

-- Create ranking_events table
CREATE TABLE IF NOT EXISTS "ranking_events" (
    "id" TEXT NOT NULL,
    "event_type" "RankingEventType" NOT NULL,
    "visitor_id" TEXT,
    "session_key" TEXT,
    "user_id" TEXT,
    "store_product_id" TEXT,
    "store_id" TEXT,
    "campaign_id" TEXT,
    "category_slug" TEXT,
    "surface" TEXT NOT NULL DEFAULT 'products',
    "position" INTEGER,
    "is_promoted" BOOLEAN NOT NULL DEFAULT false,
    "organic_score" DECIMAL(5,2),
    "distance_km" DECIMAL(6,1),
    "landed_price_minor" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ranking_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ranking_events_created_at_idx" ON "ranking_events"("created_at");
CREATE INDEX IF NOT EXISTS "ranking_events_store_product_id_event_type_created_at_idx"
    ON "ranking_events"("store_product_id", "event_type", "created_at");
CREATE INDEX IF NOT EXISTS "ranking_events_campaign_id_event_type_created_at_idx"
    ON "ranking_events"("campaign_id", "event_type", "created_at");
