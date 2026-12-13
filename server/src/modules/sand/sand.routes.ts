import { Router, type Request } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import {
  createRiverSandBookingSchema,
  createSandCallbackSchema,
  getStateSandPolicy,
  NATIONAL_SAND_BASELINE_NOTE
} from "@etukas/shared";
import { env } from "../../config/env.js";
import { requireAuth, type AuthUser } from "../../middleware/auth.js";
import { parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import {
  createRiverSandBooking,
  createSandCallbackRequest,
  getRiverSandBookingByIdOrNumber,
  listCustomerRiverSandBookings,
  listPublicRiverSandPartners
} from "./sand.store.js";

export const sandRouter = Router();

function extractOptionalUserId(req: Request): string | null {
  try {
    const header = req.header("authorization");
    let token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token && req.cookies?.etukas_access) {
      token = req.cookies.etukas_access;
    }
    if (!token) return null;
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUser & { purpose?: string };
    if (payload.purpose || !payload.id) return null;
    return payload.id;
  } catch {
    return null;
  }
}

const riverPartnersQuerySchema = z.object({
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  stockyard: z.string().trim().optional(),
  vehicleType: z.string().trim().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  distanceKm: z.coerce.number().min(1).max(500).optional()
});

sandRouter.get("/policy", (req, res) => {
  const state = typeof req.query.state === "string" ? req.query.state : undefined;
  const postalCode =
    typeof req.query.postalCode === "string" ? req.query.postalCode : undefined;
  const city = typeof req.query.city === "string" ? req.query.city : undefined;
  const district =
    typeof req.query.district === "string" ? req.query.district : undefined;

  const policy = getStateSandPolicy({ state, postalCode, city, district });
  return sendOk(res, {
    ...policy,
    nationalBaselineNote: NATIONAL_SAND_BASELINE_NOTE
  });
});

sandRouter.get("/river-partners", async (req, res, next) => {
  try {
    const query = riverPartnersQuerySchema.parse({
      state: req.query.state,
      district: req.query.district,
      stockyard: req.query.stockyard,
      vehicleType: req.query.vehicleType,
      latitude: parseCoordinate(req.query.latitude) ?? undefined,
      longitude: parseCoordinate(req.query.longitude) ?? undefined,
      distanceKm: parseCoordinate(req.query.distanceKm) ?? undefined
    });

    const partners = await listPublicRiverSandPartners(query);
    return sendOk(res, partners, 200, { total: partners.length });
  } catch (error) {
    next(error);
  }
});

sandRouter.post("/river-bookings", async (req, res, next) => {
  try {
    const input = createRiverSandBookingSchema.parse(req.body);
    const userId = extractOptionalUserId(req);
    const booking = await createRiverSandBooking(input, userId);
    return sendCreated(res, booking);
  } catch (error) {
    next(error);
  }
});

sandRouter.get("/river-bookings", requireAuth, async (req, res, next) => {
  try {
    const bookings = await listCustomerRiverSandBookings(req.user!.id);
    return sendOk(res, bookings, 200, { total: bookings.length });
  } catch (error) {
    next(error);
  }
});

sandRouter.get("/river-bookings/:id/invoice", async (req, res, next) => {
  try {
    const booking = await getRiverSandBookingByIdOrNumber(req.params.id);
    if (!booking) {
      throw new HttpError(404, "RIVER_BOOKING_NOT_FOUND", "River sand booking not found");
    }
    const requesterId = extractOptionalUserId(req);
    if (booking.customerId && requesterId && booking.customerId !== requesterId) {
      throw new HttpError(403, "FORBIDDEN", "Not allowed to view this booking summary");
    }
    return sendOk(res, {
      booking,
      invoice: booking.invoiceSummary
    });
  } catch (error) {
    next(error);
  }
});

sandRouter.post("/callbacks", async (req, res, next) => {
  try {
    const input = createSandCallbackSchema.parse(req.body);
    const userId = extractOptionalUserId(req);
    const lead = await createSandCallbackRequest(input, userId);
    return sendCreated(res, lead);
  } catch (error) {
    next(error);
  }
});
