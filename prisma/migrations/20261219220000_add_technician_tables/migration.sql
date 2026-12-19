-- Idempotent Migration: Technicians & Professionals (PostgreSQL-First)

DO $$ BEGIN
  CREATE TYPE "TechnicianPricingMode" AS ENUM ('HOURLY', 'DAILY', 'VISIT_INSPECTION', 'PROJECT_QUOTE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "TechnicianBookingStatus" AS ENUM ('REQUESTED', 'ACCEPTED', 'ON_THE_WAY', 'IN_PROGRESS', 'COMPLETED', 'DECLINED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "technician_profiles" (
  "id" TEXT NOT NULL,
  "seller_profile_id" TEXT NOT NULL,
  "categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "primary_category" TEXT NOT NULL,
  "tagline" TEXT NOT NULL DEFAULT '',
  "pricing_mode" "TechnicianPricingMode" NOT NULL DEFAULT 'HOURLY',
  "visit_charge" INTEGER NOT NULL DEFAULT 199,
  "charge_per_hour" INTEGER NOT NULL DEFAULT 350,
  "charge_per_day" INTEGER NOT NULL DEFAULT 1800,
  "crew_size" INTEGER NOT NULL DEFAULT 1 CHECK ("crew_size" >= 1),
  "available_days" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "working_hours" TEXT NOT NULL DEFAULT '8:00 AM - 6:00 PM',
  "is_available_today" BOOLEAN NOT NULL DEFAULT true,
  "service_radius_km" INTEGER NOT NULL DEFAULT 25,
  "experience_years" INTEGER NOT NULL DEFAULT 1,
  "bio" TEXT,
  "avatar_url" TEXT,
  "portfolio_images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "kyc_badges" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "avg_rating" DECIMAL(3,2) NOT NULL DEFAULT 0,
  "review_count" INTEGER NOT NULL DEFAULT 0,
  "completed_jobs" INTEGER NOT NULL DEFAULT 0,
  "cancelled_jobs" INTEGER NOT NULL DEFAULT 0,
  "accepted_jobs" INTEGER NOT NULL DEFAULT 0,
  "total_requests" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "technician_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "technician_profiles_seller_profile_id_key" UNIQUE ("seller_profile_id"),
  CONSTRAINT "technician_profiles_seller_profile_id_fkey"
    FOREIGN KEY ("seller_profile_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "technician_profiles_primary_category_is_available_today_idx"
  ON "technician_profiles"("primary_category", "is_available_today");
CREATE INDEX IF NOT EXISTS "technician_profiles_avg_rating_idx"
  ON "technician_profiles"("avg_rating");

CREATE TABLE IF NOT EXISTS "technician_bookings" (
  "id" TEXT NOT NULL,
  "service_request_id" TEXT NOT NULL,
  "technician_profile_id" TEXT NOT NULL,
  "customer_id" TEXT,
  "customer_name" TEXT NOT NULL,
  "customer_phone" TEXT NOT NULL,
  "customer_email" TEXT,
  "service_category" TEXT NOT NULL,
  "booking_date" TEXT NOT NULL,
  "time_slot" TEXT NOT NULL,
  "booking_type" "TechnicianPricingMode" NOT NULL DEFAULT 'HOURLY',
  "estimated_hours" INTEGER NOT NULL DEFAULT 2,
  "estimated_total_inr" INTEGER NOT NULL DEFAULT 0,
  "site_address" TEXT NOT NULL,
  "site_lat" DECIMAL(9,6),
  "site_lng" DECIMAL(9,6),
  "issue_photo_url" TEXT,
  "notes" TEXT,
  "status" "TechnicianBookingStatus" NOT NULL DEFAULT 'REQUESTED',
  "completion_pin" TEXT NOT NULL,
  "arrival_eta" TEXT,
  "cancellation_reason" TEXT,
  "accepted_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "cancelled_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "technician_bookings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "technician_bookings_service_request_id_key" UNIQUE ("service_request_id"),
  CONSTRAINT "technician_bookings_technician_profile_id_fkey"
    FOREIGN KEY ("technician_profile_id") REFERENCES "technician_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "technician_bookings_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "technician_bookings_technician_profile_id_status_created_at_idx"
  ON "technician_bookings"("technician_profile_id", "status", "created_at");
CREATE INDEX IF NOT EXISTS "technician_bookings_customer_id_created_at_idx"
  ON "technician_bookings"("customer_id", "created_at");

CREATE TABLE IF NOT EXISTS "technician_reviews" (
  "id" TEXT NOT NULL,
  "booking_id" TEXT NOT NULL,
  "technician_profile_id" TEXT NOT NULL,
  "customer_id" TEXT NOT NULL,
  "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
  "punctuality_rating" INTEGER CHECK ("punctuality_rating" IS NULL OR "punctuality_rating" BETWEEN 1 AND 5),
  "work_quality_rating" INTEGER CHECK ("work_quality_rating" IS NULL OR "work_quality_rating" BETWEEN 1 AND 5),
  "comment" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "technician_reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "technician_reviews_booking_id_key" UNIQUE ("booking_id"),
  CONSTRAINT "technician_reviews_booking_id_fkey"
    FOREIGN KEY ("booking_id") REFERENCES "technician_bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "technician_reviews_technician_profile_id_fkey"
    FOREIGN KEY ("technician_profile_id") REFERENCES "technician_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "technician_reviews_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "technician_reviews_technician_profile_id_created_at_idx"
  ON "technician_reviews"("technician_profile_id", "created_at");
