-- Add pageKey (default 'home') and admin-only nickname columns to AdBannerImage
ALTER TABLE "AdBannerImage" ADD COLUMN IF NOT EXISTS "pageKey" TEXT NOT NULL DEFAULT 'home';
ALTER TABLE "AdBannerImage" ADD COLUMN IF NOT EXISTS "nickname" TEXT;
CREATE INDEX IF NOT EXISTS "AdBannerImage_pageKey_section_bannerNumber_isCurrent_createdAt_idx"
  ON "AdBannerImage"("pageKey", "section", "bannerNumber", "isCurrent", "createdAt");
