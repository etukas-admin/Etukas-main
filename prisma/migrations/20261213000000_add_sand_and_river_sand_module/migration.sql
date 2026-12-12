-- Add M-Sand attributes column to Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "sand_attributes" JSONB;

-- Create enums for River Sand Bookings & Sand Callback Leads
DO $$
BEGIN
  CREATE TYPE "RiverSandBookingStatus" AS ENUM (
    'PENDING_ASSISTANCE',
    'CONFIRMED',
    'VEHICLE_ASSIGNED',
    'DISPATCHED',
    'DELIVERED',
    'CANCELLED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "SandCallbackStatus" AS ENUM (
    'NEW',
    'CONTACTED',
    'CONVERTED',
    'CLOSED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Create river_sand_transport_partners table
CREATE TABLE IF NOT EXISTS "river_sand_transport_partners" (
    "id" TEXT NOT NULL,
    "seller_profile_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "operating_stockyards" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "stockyard_state" TEXT NOT NULL DEFAULT 'AP',
    "vehicle_type" TEXT NOT NULL,
    "vehicle_capacity_tonnes" DOUBLE PRECISION NOT NULL,
    "vehicle_rc_number" TEXT NOT NULL,
    "mines_registration_id" TEXT NOT NULL,
    "has_active_gps" BOOLEAN NOT NULL DEFAULT false,
    "base_loading_charge_inr" INTEGER NOT NULL,
    "per_km_transport_rate_inr" INTEGER NOT NULL,
    "serviceable_state" TEXT NOT NULL DEFAULT 'Andhra Pradesh',
    "serviceable_districts" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "serviceable_mandals" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "supports_assisted_booking" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "river_sand_transport_partners_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "river_sand_transport_partners_seller_profile_id_fkey"
      FOREIGN KEY ("seller_profile_id") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "river_sand_transport_partners_store_id_fkey"
      FOREIGN KEY ("store_id") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "river_sand_transport_partners_seller_profile_id_idx"
  ON "river_sand_transport_partners"("seller_profile_id");
CREATE INDEX IF NOT EXISTS "river_sand_transport_partners_store_id_is_active_idx"
  ON "river_sand_transport_partners"("store_id", "is_active");
CREATE INDEX IF NOT EXISTS "river_sand_transport_partners_stockyard_state_is_active_idx"
  ON "river_sand_transport_partners"("stockyard_state", "is_active");

-- Create river_sand_bookings table (Sand Cost is always strictly 0 for AP Free Sand)
CREATE TABLE IF NOT EXISTS "river_sand_bookings" (
    "id" TEXT NOT NULL,
    "booking_number" TEXT NOT NULL,
    "customer_id" TEXT,
    "partner_id" TEXT,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "sand_type" TEXT NOT NULL,
    "vehicle_type" TEXT NOT NULL,
    "pickup_stockyard" TEXT NOT NULL,
    "pickup_state" TEXT NOT NULL DEFAULT 'AP',
    "delivery_address" TEXT NOT NULL,
    "delivery_city" TEXT,
    "delivery_district" TEXT,
    "delivery_state" TEXT NOT NULL DEFAULT 'Andhra Pradesh',
    "delivery_pin" TEXT NOT NULL,
    "estimated_distance_km" DOUBLE PRECISION,
    "govt_order_id" TEXT,
    "is_assisted_booking" BOOLEAN NOT NULL DEFAULT false,
    "sand_cost" INTEGER NOT NULL DEFAULT 0,
    "loading_charge_inr" INTEGER NOT NULL DEFAULT 0,
    "transport_cost" INTEGER NOT NULL DEFAULT 0,
    "total_service_charge_inr" INTEGER NOT NULL DEFAULT 0,
    "invoice_summary" JSONB,
    "status" "RiverSandBookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "river_sand_bookings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "river_sand_bookings_customer_id_fkey"
      FOREIGN KEY ("customer_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "river_sand_bookings_partner_id_fkey"
      FOREIGN KEY ("partner_id") REFERENCES "river_sand_transport_partners"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "river_sand_bookings_booking_number_key"
  ON "river_sand_bookings"("booking_number");
CREATE INDEX IF NOT EXISTS "river_sand_bookings_customer_id_created_at_idx"
  ON "river_sand_bookings"("customer_id", "created_at");
CREATE INDEX IF NOT EXISTS "river_sand_bookings_partner_id_status_idx"
  ON "river_sand_bookings"("partner_id", "status");
CREATE INDEX IF NOT EXISTS "river_sand_bookings_delivery_pin_idx"
  ON "river_sand_bookings"("delivery_pin");

-- Create sand_callback_requests table for Smart Empty State lead capture
CREATE TABLE IF NOT EXISTS "sand_callback_requests" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT,
    "customer_name" TEXT,
    "phone" TEXT NOT NULL,
    "location_label" TEXT NOT NULL,
    "city" TEXT,
    "district" TEXT,
    "state" TEXT,
    "postal_code" TEXT,
    "sand_tab" TEXT NOT NULL DEFAULT 'm_sand',
    "sand_type" TEXT NOT NULL,
    "preferred_vehicle" TEXT,
    "notes" TEXT,
    "status" "SandCallbackStatus" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sand_callback_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sand_callback_requests_customer_id_fkey"
      FOREIGN KEY ("customer_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "sand_callback_requests_status_created_at_idx"
  ON "sand_callback_requests"("status", "created_at");
CREATE INDEX IF NOT EXISTS "sand_callback_requests_postal_code_idx"
  ON "sand_callback_requests"("postal_code");
