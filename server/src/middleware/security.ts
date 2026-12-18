import crypto from "node:crypto";
import { rateLimit } from "express-rate-limit";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env.js";
import { HttpError } from "../utils/http.js";

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/health" || req.path === "/health/db"
});

export function cookieOptions(maxAgeMs = 30 * 24 * 60 * 60 * 1000, path = "/") {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.COOKIE_DOMAIN || undefined,
    path,
    maxAge: maxAgeMs
  } as const;
}

export function issueCsrf(res: Response) {
  const token = crypto.randomBytes(24).toString("hex");
  res.cookie("etukas_csrf", token, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.COOKIE_DOMAIN || undefined,
    path: "/"
  });
  return token;
}

export function clearAuthCookies(res: Response) {
  const base = {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    domain: env.COOKIE_DOMAIN || undefined,
    path: "/"
  } as const;
  res.clearCookie("etukas_refresh", { ...base, httpOnly: true });
  res.clearCookie("etukas_access", { ...base, httpOnly: true });
  res.clearCookie("etukas_csrf", { ...base, httpOnly: false });
}

const CSRF_EXEMPT_EXACT_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/send-otp",
  "/auth/verify-otp",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/csrf",
  "/auth/refresh",
  "/seller-enquiries",
  "/seller-registration/step1",
  "/seller-registration/step2",
  "/technicians/register",
  "/sand/callbacks",
  "/sand/river-bookings",
  "/analytics/visit",
  "/analytics/heartbeat",
  "/ranking/events"
]);

function normalizeCsrfPath(rawUrl: string): string {
  const clean = rawUrl.split("?")[0].toLowerCase().replace(/\/+$/, "") || "/";
  if (clean.startsWith("/api/v1/")) return clean.slice("/api/v1".length);
  if (clean.startsWith("/api/")) return clean.slice("/api".length);
  return clean;
}

export function isCsrfExemptPath(rawUrl: string): boolean {
  const normalized = normalizeCsrfPath(rawUrl);
  if (CSRF_EXEMPT_EXACT_PATHS.has(normalized)) return true;
  if (normalized.startsWith("/driver/")) return true;
  if (/^\/technicians\/[^/]+\/book$/.test(normalized)) return true;
  return false;
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction) {
  // Safe HTTP methods never mutate state
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();

  // Check strict exemptions for public auth, onboarding, driver token, and guest booking endpoints
  const requestPath = req.originalUrl || req.path || "";
  if (isCsrfExemptPath(requestPath)) return next();

  // Requests authenticated via explicit Authorization: Bearer token cannot be forged by CSRF
  const authHeader = req.header("authorization");
  if (authHeader && authHeader.startsWith("Bearer ") && authHeader.length > 15) {
    return next();
  }

  // Double-submit cookie verification for cookie-authenticated requests
  const cookieToken = req.cookies?.etukas_csrf;
  const headerToken = req.header("x-csrf-token");
  if (!cookieToken || cookieToken !== headerToken) {
    return next(new HttpError(403, "CSRF_FAILED", "CSRF token missing or invalid"));
  }
  next();
}
