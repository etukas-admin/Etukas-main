import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";

export type AuthUser = {
  id: string;
  email: string;
  roles: Role[];
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(user: AuthUser) {
  return jwt.sign(user, env.JWT_ACCESS_SECRET, { expiresIn: "7d" });
}

export function signRefreshToken(user: AuthUser) {
  return jwt.sign({ id: user.id }, env.JWT_REFRESH_SECRET, { expiresIn: "30d" });
}

export function signOnboardingToken(userId: string) {
  return jwt.sign({ sub: userId, purpose: "partner_onboarding" }, env.JWT_ACCESS_SECRET, {
    expiresIn: "1h"
  });
}

export function verifyOnboardingToken(token: string): string {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub?: string; purpose?: string };
    if (payload.purpose !== "partner_onboarding" || typeof payload.sub !== "string" || !payload.sub) {
      throw new HttpError(401, "INVALID_ONBOARDING_TOKEN", "Invalid or expired registration session");
    }
    return payload.sub;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(401, "INVALID_ONBOARDING_TOKEN", "Invalid or expired registration session");
  }
}

async function resolveAuthUserFromRequest(req: Request): Promise<AuthUser | null> {
  const header = req.header("authorization");
  let token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token && req.cookies?.etukas_access) {
    token = req.cookies.etukas_access;
  }
  if (!token) return null;

  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUser & { purpose?: string };
  if (payload.purpose || !payload.id) {
    throw new HttpError(401, "UNAUTHENTICATED", "Authentication required");
  }

  let dbUser: { id: string; email: string; roles: Role[]; isActive: boolean } | null = null;
  try {
    dbUser = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, email: true, roles: true, isActive: true }
    });
  } catch {
    // Allow file-only technician fallback when DB is unreachable
  }

  if (dbUser) {
    if (!dbUser.isActive) {
      throw new HttpError(401, "UNAUTHENTICATED", "Authentication required");
    }
    return { id: dbUser.id, email: dbUser.email, roles: dbUser.roles };
  }

  // Support file-backed technician accounts (strictly scoped to tech-* IDs and SELLER role)
  if (typeof payload.id === "string" && payload.id.startsWith("tech-")) {
    const { loadTechnicians } = await import("../modules/technicians/technicians.routes.js");
    const tech = loadTechnicians().find((t) => t.id === payload.id);
    if (tech) {
      return { id: tech.id, email: tech.email, roles: [Role.SELLER] };
    }
  }

  throw new HttpError(401, "UNAUTHENTICATED", "Authentication required");
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authUser = await resolveAuthUserFromRequest(req);
    if (!authUser) throw new HttpError(401, "UNAUTHENTICATED", "Authentication required");
    req.user = authUser;
    next();
  } catch (error) {
    next(error instanceof HttpError ? error : new HttpError(401, "UNAUTHENTICATED", "Authentication required"));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authUser = await resolveAuthUserFromRequest(req);
    if (authUser) req.user = authUser;
  } catch {
    // Proceed unauthenticated when token is absent or expired on optional endpoints
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, "UNAUTHENTICATED", "Authentication required"));
    if (!req.user.roles.some((role) => roles.includes(role))) {
      return next(new HttpError(403, "FORBIDDEN", "You do not have permission to access this resource"));
    }
    next();
  };
}
