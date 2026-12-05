import { Router } from "express";
import { z } from "zod";
import type { CementBrandTier, CementStageFilter } from "@etukas/shared";
import { HttpError, sendOk } from "../../utils/http.js";
import { parseCoordinate } from "../../utils/geo.js";
import { getCementBrandDetail, getMergedCementBrands } from "./cement.store.js";

export const cementRouter = Router();

const brandListQuerySchema = z.object({
  tier: z.enum(["all", "tier1", "regional"]).optional().default("all"),
  stage: z.enum(["all", "rcc", "brickwork", "waterproof"]).optional().default("all"),
  q: z.string().trim().optional(),
  city: z.string().trim().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional()
});

cementRouter.get("/brands", async (req, res, next) => {
  try {
    const query = brandListQuerySchema.parse(req.query);
    const brands = await getMergedCementBrands({
      tier: query.tier as CementBrandTier | "all",
      stage: query.stage as CementStageFilter,
      q: query.q,
      city: query.city,
      latitude: query.latitude,
      longitude: query.longitude
    });
    return sendOk(res, brands, 200, { total: brands.length });
  } catch (error) {
    next(error);
  }
});

cementRouter.get("/brands/:brandSlug", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : undefined;
    const latitude = parseCoordinate(req.query.latitude) ?? undefined;
    const longitude = parseCoordinate(req.query.longitude) ?? undefined;

    const detail = await getCementBrandDetail(req.params.brandSlug, {
      city,
      latitude,
      longitude
    });

    if (!detail) {
      throw new HttpError(404, "CEMENT_BRAND_NOT_FOUND", "Cement brand not found");
    }

    return sendOk(res, detail);
  } catch (error) {
    next(error);
  }
});
