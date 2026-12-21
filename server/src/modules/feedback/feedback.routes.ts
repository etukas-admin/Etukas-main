import { Router } from "express";
import {
  createCustomerFeedbackSchema,
  updateCustomerFeedbackStatusSchema,
  type CustomerFeedbackRecord,
  type CustomerFeedbackStatus
} from "@etukas/shared";
import { prisma } from "../../config/prisma.js";
import { requireAuth } from "../../middleware/auth.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";

export const feedbackRouter = Router();
export const adminFeedbackRouter = Router();

function isMissingFeedbackTableError(err: unknown): boolean {
  const anyErr = err as { code?: string; message?: string } | null;
  if (!anyErr) return false;
  if (anyErr.code === "P2021") return true;
  const msg = String(anyErr.message ?? "");
  return msg.includes("CustomerFeedback") && /does not exist|doesn't exist/i.test(msg);
}

function mapFeedbackRow(row: any): CustomerFeedbackRecord {
  return {
    id: row.id,
    userId: row.userId,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerMobile: row.customerMobile,
    message: row.message,
    status: (row.status === "REVIEWED" ? "REVIEWED" : "NEW") as CustomerFeedbackStatus,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt)
  };
}

// ─── Customer Routes (/api/v1/feedback) ──────────────────────────────────────

feedbackRouter.post("/", requireAuth, async (req, res, next) => {
  try {
    const input = createCustomerFeedbackSchema.parse(req.body);
    const dbUser = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, name: true, email: true, mobile: true }
    });
    if (!dbUser) {
      throw new HttpError(401, "UNAUTHENTICATED", "Customer account not found.");
    }

    let created: any;
    try {
      created = await prisma.customerFeedback.create({
        data: {
          userId: dbUser.id,
          customerName: dbUser.name || "Etukas Customer",
          customerEmail: dbUser.email || "",
          customerMobile: dbUser.mobile || "",
          message: input.message,
          status: "NEW"
        }
      });
    } catch (err) {
      if (isMissingFeedbackTableError(err)) {
        throw new HttpError(
          503,
          "FEEDBACK_MIGRATION_PENDING",
          "Feedback storage is not initialized yet. Please contact admin to run the latest database migration."
        );
      }
      throw err;
    }

    return sendCreated(res, mapFeedbackRow(created));
  } catch (error) {
    next(error);
  }
});

feedbackRouter.get("/my", requireAuth, async (req, res, next) => {
  try {
    let rows: any[];
    try {
      rows = await prisma.customerFeedback.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        take: 20
      });
    } catch (err) {
      if (isMissingFeedbackTableError(err)) {
        return sendOk(res, []);
      }
      throw err;
    }

    return sendOk(res, rows.map(mapFeedbackRow));
  } catch (error) {
    next(error);
  }
});

// ─── Admin Routes (mounted inside adminRouter -> /api/v1/admin/feedbacks) ────

adminFeedbackRouter.get("/feedbacks", async (_req, res, next) => {
  try {
    let rows: any[];
    try {
      rows = await prisma.customerFeedback.findMany({
        orderBy: { createdAt: "desc" },
        take: 500
      });
    } catch (err) {
      if (isMissingFeedbackTableError(err)) {
        return sendOk(res, {
          feedbacks: [],
          summary: { total: 0, newCount: 0, reviewedCount: 0 }
        });
      }
      throw err;
    }

    const feedbacks = rows.map(mapFeedbackRow);
    const newCount = feedbacks.filter((f) => f.status === "NEW").length;
    const reviewedCount = feedbacks.filter((f) => f.status === "REVIEWED").length;

    return sendOk(res, {
      feedbacks,
      summary: {
        total: feedbacks.length,
        newCount,
        reviewedCount
      }
    });
  } catch (error) {
    next(error);
  }
});

adminFeedbackRouter.patch("/feedbacks/:id/status", async (req, res, next) => {
  try {
    const input = updateCustomerFeedbackStatusSchema.parse(req.body);
    let updated: any;
    try {
      const existing = await prisma.customerFeedback.findUnique({
        where: { id: req.params.id },
        select: { id: true }
      });
      if (!existing) {
        throw new HttpError(404, "FEEDBACK_NOT_FOUND", "Customer feedback not found.");
      }
      updated = await prisma.customerFeedback.update({
        where: { id: req.params.id },
        data: { status: input.status }
      });
    } catch (err) {
      if (isMissingFeedbackTableError(err)) {
        throw new HttpError(
          503,
          "FEEDBACK_MIGRATION_PENDING",
          "Feedback storage is not initialized yet. Please run the latest database migration."
        );
      }
      throw err;
    }

    return sendOk(res, mapFeedbackRow(updated));
  } catch (error) {
    next(error);
  }
});
