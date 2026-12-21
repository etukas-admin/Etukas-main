import { z } from "zod";

export const CUSTOMER_FEEDBACK_STATUSES = ["NEW", "REVIEWED"] as const;
export type CustomerFeedbackStatus = (typeof CUSTOMER_FEEDBACK_STATUSES)[number];

export const createCustomerFeedbackSchema = z.object({
  message: z
    .string()
    .trim()
    .min(3, "Please enter at least 3 characters.")
    .max(2000, "Feedback must be under 2000 characters.")
});

export type CreateCustomerFeedbackInput = z.infer<typeof createCustomerFeedbackSchema>;

export const updateCustomerFeedbackStatusSchema = z.object({
  status: z.enum(CUSTOMER_FEEDBACK_STATUSES)
});

export type UpdateCustomerFeedbackStatusInput = z.infer<
  typeof updateCustomerFeedbackStatusSchema
>;

export type CustomerFeedbackRecord = {
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerMobile: string;
  message: string;
  status: CustomerFeedbackStatus;
  createdAt: string;
  updatedAt: string;
};

export type AdminCustomerFeedbacksSummary = {
  total: number;
  newCount: number;
  reviewedCount: number;
};

export type AdminCustomerFeedbacksResponse = {
  feedbacks: CustomerFeedbackRecord[];
  summary: AdminCustomerFeedbacksSummary;
};
