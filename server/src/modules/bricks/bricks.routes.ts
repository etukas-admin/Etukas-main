import { Router } from "express";
import { z } from "zod";
import type { BricksSubCategory } from "@etukas/shared";
import { HttpError, sendOk } from "../../utils/http.js";
import { parseCoordinate } from "../../utils/geo.js";
import { getBricksItemDetail, getDynamicBricksCatalog } from "./bricks.store.js";

export const bricksRouter = Router();

const catalogQuerySchema = z.object({
  subCategory: z
    .enum([
      "all",
      "red-clay-bricks",
      "fly-ash-bricks",
      "aac-blocks",
      "cement-bricks",
      "concrete-blocks"
    ])
    .optional()
    .default("all"),
  q: z.string().trim().optional(),
  city: z.string().trim().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional()
});

bricksRouter.get("/catalog", async (req, res, next) => {
  try {
    const query = catalogQuerySchema.parse(req.query);
    const result = await getDynamicBricksCatalog({
      subCategory: query.subCategory as BricksSubCategory | "all",
      q: query.q,
      city: query.city,
      latitude: query.latitude,
      longitude: query.longitude
    });
    return sendOk(res, result.items, 200, {
      total: result.items.length,
      appliedRadiusKm: result.appliedRadiusKm,
      radiusExpanded: result.radiusExpanded,
      includesLongRangeManufacturers: result.includesLongRangeManufacturers
    });
  } catch (error) {
    next(error);
  }
});

bricksRouter.get("/catalog/:categorySlug/:itemSlug", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : undefined;
    const latitude = parseCoordinate(req.query.latitude) ?? undefined;
    const longitude = parseCoordinate(req.query.longitude) ?? undefined;

    const detail = await getBricksItemDetail(
      req.params.categorySlug,
      req.params.itemSlug,
      { city, latitude, longitude }
    );

    if (!detail) {
      throw new HttpError(
        404,
        "BRICKS_ITEM_NOT_FOUND",
        "Bricks or blocks catalog item not found"
      );
    }

    return sendOk(res, detail);
  } catch (error) {
    next(error);
  }
});
