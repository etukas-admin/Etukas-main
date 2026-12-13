-- Add Tiles & Marbles columns to Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tile_product_mode" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tile_application" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tile_finish" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tile_size_ft" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tile_concept_group_id" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "tile_marble_attributes" JSONB;

CREATE INDEX IF NOT EXISTS "Product_tile_product_mode_idx" ON "Product"("tile_product_mode");
CREATE INDEX IF NOT EXISTS "Product_tile_concept_group_id_idx" ON "Product"("tile_concept_group_id");
