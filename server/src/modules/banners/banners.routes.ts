import { Router } from "express";
import {
  AD_BANNER_PAGE_KEYS,
  DEFAULT_AD_BANNER_PAGE_KEY,
  type AdBannerPageKey
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { HttpError, sendOk } from "../../utils/http.js";

export const bannersRouter = Router();

const AD_BANNER_PUBLIC_SELECT = {
  id: true,
  pageKey: true,
  section: true,
  bannerNumber: true,
  title: true,
  linkUrl: true,
  imageUrl: true,
  contentType: true,
  sizeBytes: true,
  isCurrent: true,
  createdAt: true,
  updatedAt: true
} as const;

const AD_BANNER_LEGACY_SELECT = {
  id: true,
  section: true,
  bannerNumber: true,
  imageUrl: true,
  contentType: true,
  sizeBytes: true,
  isCurrent: true,
  createdAt: true,
  updatedAt: true
} as const;

function isMissingColumnError(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2022";
}

function parsePageKeyQuery(raw: unknown): AdBannerPageKey | null | "INVALID" {
  if (typeof raw !== "string" || !raw.trim()) {
    return null;
  }
  const normalized = raw.trim();
  return (AD_BANNER_PAGE_KEYS as readonly string[]).includes(normalized)
    ? (normalized as AdBannerPageKey)
    : "INVALID";
}

bannersRouter.get("/ad-banners", async (req, res, next) => {
  try {
    res.setHeader("Cache-Control", "no-store, max-age=0");
    const requestedPageKey = parsePageKeyQuery(req.query.pageKey);
    if (requestedPageKey === "INVALID") {
      return sendOk(res, []);
    }

    try {
      const images = await prisma.adBannerImage.findMany({
        where: requestedPageKey
          ? { isCurrent: true, pageKey: requestedPageKey }
          : { isCurrent: true },
        select: AD_BANNER_PUBLIC_SELECT,
        orderBy: [{ pageKey: "asc" }, { section: "asc" }, { bannerNumber: "asc" }]
      });
      return sendOk(res, images);
    } catch (error) {
      if (!isMissingColumnError(error)) {
        throw error;
      }
      if (requestedPageKey && requestedPageKey !== DEFAULT_AD_BANNER_PAGE_KEY) {
        return sendOk(res, []);
      }
      const legacyImages = await prisma.adBannerImage.findMany({
        where: { isCurrent: true },
        select: AD_BANNER_LEGACY_SELECT,
        orderBy: [{ section: "asc" }, { bannerNumber: "asc" }]
      });
      return sendOk(
        res,
        legacyImages.map((image) => ({
          ...image,
          pageKey: DEFAULT_AD_BANNER_PAGE_KEY,
          title: null,
          linkUrl: null
        }))
      );
    }
  } catch (error) {
    next(error);
  }
});

bannersRouter.get("/ad-banners/:id/image", async (req, res, next) => {
  try {
    const image = await prisma.adBannerImage.findUnique({
      where: { id: req.params.id },
      select: { imageData: true, imageUrl: true, contentType: true }
    });
    if (!image) throw new HttpError(404, "AD_BANNER_NOT_FOUND", "Ad banner image not found.");
    if (image.imageData) {
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.setHeader("Content-Type", image.contentType);
      return res.send(image.imageData);
    }
    if (image.imageUrl) return res.redirect(image.imageUrl);
    throw new HttpError(404, "AD_BANNER_IMAGE_NOT_FOUND", "Ad banner image data not found.");
  } catch (error) {
    next(error);
  }
});

bannersRouter.get("/", async (_req, res, next) => {
  try {
    const banners = await prisma.homepageBanner.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }]
    });
    return sendOk(res, banners);
  } catch (error) {
    next(error);
  }
});
