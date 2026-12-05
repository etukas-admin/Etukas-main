import { z } from "zod";

export const PROMOTION_RADIUS_OPTIONS_KM = [5, 10, 15, 25, 40, 50, 100] as const;

export const partnerPromotionInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Promotion title is required (at least 2 characters)")
    .max(80, "Title must be 80 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(4, "Description is required (at least 4 characters)")
    .max(140, "Description must be 140 characters or fewer"),
  offerText: z
    .string()
    .trim()
    .min(2, "Offer text is required (e.g. Items at ₹199 or Bags at ₹365)")
    .max(60, "Offer text must be 60 characters or fewer"),
  radiusKm: z.coerce
    .number()
    .int()
    .min(1, "Promotion radius must be at least 1 km")
    .max(500, "Promotion radius cannot exceed 500 km")
    .default(25),
  storeProductId: z.string().trim().max(120).optional(),
  imageUrl: z.string().trim().max(900_000).optional(),
  imageBase64: z.string().max(5_000_000).optional(),
  isActive: z.boolean().default(true)
});

export const partnerPromotionUpdateSchema = partnerPromotionInputSchema.partial();

export const spotlightQuerySchema = z.object({
  city: z.string().trim().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  limit: z.coerce.number().int().min(1).max(24).default(12)
});

export type PartnerPromotionInput = z.infer<typeof partnerPromotionInputSchema>;
export type PartnerPromotionUpdateInput = z.infer<typeof partnerPromotionUpdateSchema>;
export type SpotlightQueryInput = z.infer<typeof spotlightQuerySchema>;

export interface PartnerPromotion {
  id: string;
  sellerProfileId: string;
  sellerId?: string;
  isTechnician?: boolean;
  storeId: string;
  storeName: string;
  storeLogoUrl?: string | null;
  storeCity: string;
  storeState: string;
  latitude?: number | null;
  longitude?: number | null;
  title: string;
  description: string;
  offerText: string;
  radiusKm: number;
  storeProductId?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
  distanceKm?: number | null;
  targetUrl: string;
  createdAt: string;
  updatedAt: string;
}
