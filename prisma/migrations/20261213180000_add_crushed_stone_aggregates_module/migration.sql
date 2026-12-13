-- Add Crushed Stone / Aggregates columns to Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "aggregate_size" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "crushing_type" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "pricing_unit" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "vehicle_load_pricing" JSONB;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "transit_pass_included" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "aggregate_attributes" JSONB;

CREATE INDEX IF NOT EXISTS "Product_aggregate_size_idx" ON "Product"("aggregate_size");

-- Add Crusher Permit / MDL License column to SellerProfile
ALTER TABLE "SellerProfile" ADD COLUMN IF NOT EXISTS "crusher_or_mdl_license" TEXT;
