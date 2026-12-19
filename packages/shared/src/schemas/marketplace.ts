import { z } from "zod";
import { PRODUCT_SORT_OPTIONS } from "../ranking.js";

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const productQuerySchema = paginationSchema.extend({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  subCategory: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  storeId: z.string().trim().optional(),
  city: z.string().trim().optional(),
  sort: z.enum(PRODUCT_SORT_OPTIONS).default("recommended"),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional()
});

export const addCartItemSchema = z.object({
  storeProductId: z.string().cuid(),
  quantity: z.coerce.number().int().positive().max(1_000_000)
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce.number().int().positive().max(1_000_000)
});

export const deliveryAddressSchema = z.object({
  contactName: z.string().trim().min(2).max(120),
  mobile: z.string().trim().min(10).max(15),
  line1: z.string().trim().min(3).max(250),
  line2: z.string().trim().max(250).optional(),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(4).max(12),
  landmark: z.string().trim().max(150).optional(),
  label: z.string().trim().max(50).default("Home"),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional()
});

export const checkoutItemSchema = z.object({
  storeProductId: z.string().optional(),
  productId: z.string().optional(),
  variantId: z.string().optional(),
  variantLabel: z.string().optional(),
  brandSlug: z.string().optional(),
  grade: z.string().optional(),
  plumbingSkuId: z.string().optional(),
  plumbingFamilyId: z.string().optional(),
  electricalSkuId: z.string().optional(),
  electricalFamilyId: z.string().optional(),
  paintSkuId: z.string().optional(),
  paintFamilyId: z.string().optional(),
  shadeCode: z.string().trim().max(40).optional(),
  shadeName: z.string().trim().max(80).optional(),
  shadeConfirmationId: z.string().trim().optional(),
  selectedVariantOption: z.string().trim().max(80).optional(),
  partnerId: z.string().optional(),
  leadTimeHours: z.coerce.number().int().min(0).max(720).optional(),
  packaging: z.enum(["hdpe", "laminated"]).optional(),
  includeUnloading: z.boolean().optional(),
  unloadingFloor: z.enum(["ground", "upper"]).optional(),
  upperFloorNumber: z.coerce.number().int().min(1).max(20).optional(),
  productName: z.string().trim().min(1).max(200),
  unit: z.string().trim().default("piece"),
  quantity: z.coerce.number().int().positive().max(1_000_000),
  priceMinor: z.coerce.number().int().nonnegative().optional(),
  imageUrl: z.string().optional(),
  category: z.string().optional(),
  storeId: z.string().optional(),
  storeName: z.string().optional()
});

export const checkoutSchema = z.object({
  addressId: z.string().optional(),
  deliveryAddress: deliveryAddressSchema.optional(),
  paymentMethod: z.enum(["COD", "MOCK_ONLINE", "UPI", "CARD", "NET_BANKING", "EMI"]).default("COD"),
  items: z.array(checkoutItemSchema).optional(),
  gstin: z.string().trim().max(20).optional(),
  notes: z.string().trim().max(500).optional()
});

export const orderTrackingUpdateSchema = z.object({
  status: z.enum([
    "PLACED",
    "CONFIRMED",
    "ACCEPTED",
    "LOADING_VEHICLE",
    "PREPARING",
    "ASSIGNED_DRIVER",
    "DISPATCHED",
    "DELIVERED",
    "REJECTED",
    "CANCELLED"
  ]),
  vehicleNumber: z.string().trim().max(50).nullable().optional(),
  driverName: z.string().trim().max(100).nullable().optional(),
  driverPhone: z.string().trim().max(20).nullable().optional(),
  rejectionReason: z.string().trim().max(300).nullable().optional(),
  note: z.string().trim().max(300).nullable().optional()
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
export type DeliveryAddressInput = z.infer<typeof deliveryAddressSchema>;
export type CheckoutItemInput = z.infer<typeof checkoutItemSchema>;
export type OrderTrackingUpdateInput = z.infer<typeof orderTrackingUpdateSchema>;

export const sellerProductSchema = z.object({
  productId: z.string().cuid(),
  storeId: z.string().cuid(),
  sku: z.string().min(2).max(80),
  priceMinor: z.coerce.number().int().positive(),
  taxRateBps: z.coerce.number().int().min(0).max(2800).default(1800),
  discountMinor: z.coerce.number().int().min(0).default(0),
  stockQuantity: z.coerce.number().int().min(0),
  minOrderQuantity: z.coerce.number().int().positive().default(1),
  deliveryRadiusKm: z.coerce.number().int().min(1).max(5000).default(25),
  isActive: z.boolean().default(false)
});

export const orderReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional()
});

export type OrderReviewInput = z.infer<typeof orderReviewSchema>;

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Please provide a cancellation reason (at least 5 characters)")
    .max(500, "Cancellation reason must be 500 characters or fewer")
});

export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
