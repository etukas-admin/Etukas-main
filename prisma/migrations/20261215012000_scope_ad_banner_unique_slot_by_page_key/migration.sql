-- Scope the active banner slot unique index per pageKey so every page/category
-- independently owns Banner 1..10 per section.
DROP INDEX IF EXISTS "AdBannerImage_one_current_slot_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "AdBannerImage_one_current_slot_idx"
  ON "AdBannerImage"("pageKey", "section", "bannerNumber")
  WHERE "isCurrent" = true;
