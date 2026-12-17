-- Add NEW_CUSTOMER value to AdminNotificationType enum
ALTER TYPE "AdminNotificationType" ADD VALUE IF NOT EXISTS 'NEW_CUSTOMER';

-- Add optional location and activity tracking columns to CustomerProfile
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "district" TEXT;
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "state" TEXT;
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "postal_code" TEXT;
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "location_label" TEXT;
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "latitude" DECIMAL(9,6);
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "longitude" DECIMAL(9,6);
ALTER TABLE "CustomerProfile" ADD COLUMN IF NOT EXISTS "last_active_at" TIMESTAMP(3);

-- Create site_visit_sessions table for visitor & time-spent analytics
CREATE TABLE IF NOT EXISTS "site_visit_sessions" (
    "id" TEXT NOT NULL,
    "session_key" TEXT NOT NULL,
    "visitor_id" TEXT NOT NULL,
    "user_id" TEXT,
    "entry_path" TEXT NOT NULL,
    "last_path" TEXT NOT NULL,
    "category_interest" TEXT NOT NULL DEFAULT 'general',
    "device_type" TEXT NOT NULL DEFAULT 'desktop',
    "platform" TEXT NOT NULL DEFAULT 'web',
    "referrer" TEXT,
    "city" TEXT,
    "district" TEXT,
    "state" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "page_views_count" INTEGER NOT NULL DEFAULT 1,
    "duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "is_authenticated" BOOLEAN NOT NULL DEFAULT false,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "site_visit_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "site_visit_sessions_session_key_key" ON "site_visit_sessions"("session_key");
CREATE INDEX IF NOT EXISTS "site_visit_sessions_started_at_idx" ON "site_visit_sessions"("started_at");
CREATE INDEX IF NOT EXISTS "site_visit_sessions_last_seen_at_idx" ON "site_visit_sessions"("last_seen_at");
CREATE INDEX IF NOT EXISTS "site_visit_sessions_visitor_id_started_at_idx" ON "site_visit_sessions"("visitor_id", "started_at");
CREATE INDEX IF NOT EXISTS "site_visit_sessions_user_id_started_at_idx" ON "site_visit_sessions"("user_id", "started_at");
CREATE INDEX IF NOT EXISTS "site_visit_sessions_city_state_idx" ON "site_visit_sessions"("city", "state");
CREATE INDEX IF NOT EXISTS "site_visit_sessions_category_interest_started_at_idx" ON "site_visit_sessions"("category_interest", "started_at");

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'site_visit_sessions_user_id_fkey'
    ) THEN
        ALTER TABLE "site_visit_sessions"
        ADD CONSTRAINT "site_visit_sessions_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Create site_page_views table for per-page & per-category engagement tracking
CREATE TABLE IF NOT EXISTS "site_page_views" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "visitor_id" TEXT NOT NULL,
    "user_id" TEXT,
    "path" TEXT NOT NULL,
    "category_key" TEXT NOT NULL DEFAULT 'general',
    "page_title" TEXT,
    "duration_seconds" INTEGER NOT NULL DEFAULT 0,
    "entered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_page_views_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "site_page_views_session_id_entered_at_idx" ON "site_page_views"("session_id", "entered_at");
CREATE INDEX IF NOT EXISTS "site_page_views_category_key_entered_at_idx" ON "site_page_views"("category_key", "entered_at");
CREATE INDEX IF NOT EXISTS "site_page_views_path_entered_at_idx" ON "site_page_views"("path", "entered_at");
CREATE INDEX IF NOT EXISTS "site_page_views_entered_at_idx" ON "site_page_views"("entered_at");

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'site_page_views_session_id_fkey'
    ) THEN
        ALTER TABLE "site_page_views"
        ADD CONSTRAINT "site_page_views_session_id_fkey"
        FOREIGN KEY ("session_id") REFERENCES "site_visit_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
