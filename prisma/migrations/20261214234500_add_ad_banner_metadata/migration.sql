-- Add optional title and click-through linkUrl columns to AdBannerImage
ALTER TABLE "AdBannerImage" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "AdBannerImage" ADD COLUMN IF NOT EXISTS "linkUrl" TEXT;
