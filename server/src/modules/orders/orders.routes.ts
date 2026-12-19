import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto, { randomUUID } from "node:crypto";
import { Router } from "express";
import {
  calculateBricksDeliveryChargeInr,
  calculateCementUnloadingInr,
  calculateUnloadingChargeInr,
  cancelOrderSchema,
  checkoutSchema,
  getApplicableBulkSlab,
  getApplicableCementBulkSlab,
  orderTrackingUpdateSchema,
  orderReviewSchema,
  type BricksVariant,
  type CementPackaging,
  type CementVariant,
  type CheckoutInput,
  type OrderTrackingUpdateInput,
  type SandVehicleLoadKey,
  type TruckLocationPayload
} from "@etukas/shared";
import {
  AdminNotificationType,
  InventoryMovementType,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
  Role
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireRole, type AuthUser } from "../../middleware/auth.js";
import { calculateDistanceKm, isMissingColumnError, parseCoordinate } from "../../utils/geo.js";
import { HttpError, sendCreated, sendOk } from "../../utils/http.js";
import {
  decrementBricksMetadataStock,
  getFallbackBricksListingById,
  resolveBricksListingMetadata,
  saveFallbackBricksListing
} from "../bricks/bricks.store.js";
import {
  decrementCementMetadataStock,
  getFallbackCementListingById,
  resolveCementListingMetadata,
  saveFallbackCementListing
} from "../cement/cement.store.js";
import {
  ensurePlumbingAnchorStoreProduct,
  resolveAuthoritativePlumbingLine
} from "../plumbing/plumbing.store.js";
import {
  ensureElectricalAnchorStoreProduct,
  resolveAuthoritativeElectricalLine
} from "../electricals/electricals.store.js";
import {
  ensurePaintAnchorStoreProduct,
  resolveAuthoritativePaintLine
} from "../paints/paints.store.js";
import { resolveSandListingMetadata } from "../sand/sand.store.js";
import { deactivateOrderTripSessions } from "../tracking/tracking.service.js";
import { refreshSellerMetricsSnapshot } from "../ranking/seller-metrics.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ordersRouter = Router();

// ---------- Types & Data Structures ----------

export type DeliveryStatus =
  | "PLACED"
  | "CONFIRMED"
  | "LOADING_VEHICLE"
  | "ASSIGNED_DRIVER"
  | "DELIVERED"
  | "REJECTED"
  | "CANCELLED";

export interface OrderItemRecord {
  id: string;
  storeProductId?: string;
  productName: string;
  sku?: string;
  unit: string;
  quantity: number;
  priceMinor: number;
  taxMinor?: number;
  discountMinor?: number;
  totalMinor: number;
  imageUrl?: string;
  category?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string; // e.g. ETORD839120
  parentCheckoutId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  storeId: string;
  storeName: string;
  sellerId?: string; // Partner ID
  sellerPhone?: string;
  addressId?: string;
  deliveryAddress: {
    contactName: string;
    mobile: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    landmark?: string;
    label?: string;
    latitude?: number;
    longitude?: number;
  };
  storeLocation?: {
    lat: number;
    lng: number;
    address?: string;
  };
  lastKnownLocation?: TruckLocationPayload | null;
  activeTripToken?: string;
  activeTripExpiresAt?: string;
  activeTripIsActive?: boolean;
  status: DeliveryStatus;
  subtotalMinor: number;
  taxMinor: number;
  discountMinor: number;
  deliveryChargeMinor: number;
  unloadingChargeMinor?: number;
  protectFeeMinor: number;
  totalMinor: number;
  currency: string;
  paymentMethod: "COD" | "MOCK_ONLINE" | "UPI" | "CARD" | "NET_BANKING" | "EMI";
  paymentStatus: "PENDING" | "PAID";
  items: OrderItemRecord[];
  vehicleNumber?: string;
  driverName?: string;
  driverPhone?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: string;
  cancelledAt?: string;
  deliveryOtp?: string;
  estimatedDeliveryDate?: string;
  gstin?: string;
  notes?: string;
  statusNote?: string;
  review?: {
    rating: number;
    comment?: string;
    createdAt: string;
  };
  statusHistory: Array<{
    status: DeliveryStatus;
    timestamp: string;
    note?: string;
    actor?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

const DELIVERY_STAGE_RANK: Record<DeliveryStatus, number> = {
  PLACED: 0,
  CONFIRMED: 1,
  LOADING_VEHICLE: 2,
  ASSIGNED_DRIVER: 3,
  DELIVERED: 4,
  REJECTED: -1,
  CANCELLED: -1
};

const TERMINAL_STATUSES = new Set<DeliveryStatus>(["DELIVERED", "REJECTED", "CANCELLED"]);

// ---------- Helper Functions & Storage ----------

export function generateOrderId(): string {
  const randomDigits = crypto.randomInt(100_000_000_000, 1_000_000_000_000).toString();
  return `ETORD${randomDigits}`;
}

// Resolve consistently relative to server/data (not process.cwd())
const ORDERS_FILE_PATH = path.resolve(__dirname, "../../../data/orders.json");

const SEED_ORDERS: OrderRecord[] = [
  {
    id: "ETORD948123",
    orderNumber: "ETORD948123",
    parentCheckoutId: "CHK-INIT-001",
    customerId: "cust-demo-1",
    customerName: "Kavitha Constructions",
    customerPhone: "9848022334",
    customerEmail: "kavitha.constructions@gmail.com",
    storeId: "store-kakinada-1",
    storeName: "Sri Lakshmi Building Materials",
    sellerId: "SELLER-10247",
    sellerPhone: "9848123456",
    deliveryAddress: {
      contactName: "Kavitha Constructions",
      mobile: "9848022334",
      line1: "Plot 42, Gachibowli Site #4, Financial District",
      line2: "Near Bio-Diversity Park",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500032",
      landmark: "Near Bio-Diversity Park",
      label: "Construction Site"
    },
    status: "CONFIRMED",
    subtotalMinor: 16850000,
    taxMinor: 0,
    discountMinor: 0,
    deliveryChargeMinor: 0,
    protectFeeMinor: 0,
    totalMinor: 16850000,
    currency: "INR",
    paymentMethod: "COD",
    paymentStatus: "PENDING",
    items: [
      {
        id: "item-1",
        productName: "UltraTech Super Cement (Grade 53 PPC)",
        unit: "bag",
        quantity: 100,
        priceMinor: 38500,
        totalMinor: 3850000,
        imageUrl: "/images/pngimages/cement.webp",
        category: "Cement"
      },
      {
        id: "item-2",
        productName: "Tata Tiscon 500D TMT Steel Rebars (12mm)",
        unit: "tonne",
        quantity: 2,
        priceMinor: 6500000,
        totalMinor: 13000000,
        imageUrl: "/images/pngimages/steel-iron-bars.webp",
        category: "Steel & Iron"
      }
    ],
    vehicleNumber: "AP 05 TX 4589",
    driverName: "S. Appa Rao",
    driverPhone: "9848999888",
    statusHistory: [
      { status: "PLACED", timestamp: new Date(Date.now() - 3600000 * 4).toISOString(), note: "Order placed via Cash on Delivery" },
      { status: "CONFIRMED", timestamp: new Date(Date.now() - 3600000 * 2).toISOString(), note: "Order accepted by Sri Lakshmi Building Materials" }
    ],
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: "ETORD947712",
    orderNumber: "ETORD947712",
    parentCheckoutId: "CHK-INIT-002",
    customerId: "cust-demo-2",
    customerName: "Sri Krishna Developers",
    customerPhone: "9848133445",
    customerEmail: "srikrishna.dev@gmail.com",
    storeId: "store-kakinada-1",
    storeName: "Sri Lakshmi Building Materials",
    sellerId: "SELLER-10247",
    sellerPhone: "9848123456",
    deliveryAddress: {
      contactName: "G. V. R. Prasad",
      mobile: "9848133445",
      line1: "Phase 2, Kukatpally Housing Board Colony",
      city: "Hyderabad",
      state: "Telangana",
      postalCode: "500072",
      label: "Site #2"
    },
    status: "DELIVERED",
    subtotalMinor: 1600000,
    taxMinor: 0,
    discountMinor: 0,
    deliveryChargeMinor: 0,
    protectFeeMinor: 0,
    totalMinor: 1600000,
    currency: "INR",
    paymentMethod: "COD",
    paymentStatus: "PAID",
    items: [
      {
        id: "item-3",
        productName: "River Sand (Washed & Screened)",
        unit: "brass",
        quantity: 2,
        priceMinor: 550000,
        totalMinor: 1100000,
        imageUrl: "/images/pngimages/sand.webp",
        category: "Sand"
      },
      {
        id: "item-4",
        productName: "20mm Blue Metal Granite Aggregates",
        unit: "brass",
        quantity: 2,
        priceMinor: 250000,
        totalMinor: 500000,
        imageUrl: "/images/pngimages/stone-aggregates.webp",
        category: "Stones"
      }
    ],
    vehicleNumber: "TS 08 UB 7712",
    driverName: "M. Nageswara Rao",
    driverPhone: "9848777666",
    review: {
      rating: 5,
      comment: "Prompt vehicle dispatch directly to our construction site. Fresh batch without any impurities, and the driver helped coordinate offloading.",
      createdAt: new Date(Date.now() - 86400000).toISOString()
    },
    statusHistory: [
      { status: "PLACED", timestamp: new Date(Date.now() - 86400000 * 2).toISOString(), note: "Order placed" },
      { status: "CONFIRMED", timestamp: new Date(Date.now() - 86400000 * 2 + 3600000).toISOString(), note: "Confirmed by seller" },
      { status: "LOADING_VEHICLE", timestamp: new Date(Date.now() - 86400000 * 2 + 7200000).toISOString(), note: "Loaded on tipper truck TS 08 UB 7712" },
      { status: "ASSIGNED_DRIVER", timestamp: new Date(Date.now() - 86400000 * 2 + 10800000).toISOString(), note: "Driver M. Nageswara Rao assigned for delivery" },
      { status: "DELIVERED", timestamp: new Date(Date.now() - 86400000).toISOString(), note: "Delivered at site and paid via Cash on Delivery" }
    ],
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    updatedAt: new Date(Date.now() - 86400000).toISOString()
  }
];

// Offline / local fallback memory store
const ordersMemoryStore = new Map<string, OrderRecord>();

function initOrdersStore(): void {
  try {
    if (fs.existsSync(ORDERS_FILE_PATH)) {
      const raw = fs.readFileSync(ORDERS_FILE_PATH, "utf8");
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) {
        for (const ord of list) {
          ordersMemoryStore.set(ord.id, ord);
          if (ord.orderNumber) ordersMemoryStore.set(ord.orderNumber, ord);
        }
        return;
      }
    }
  } catch (err) {
    console.warn("Failed to read orders.json:", err);
  }

  for (const ord of SEED_ORDERS) {
    ordersMemoryStore.set(ord.id, ord);
    if (ord.orderNumber) ordersMemoryStore.set(ord.orderNumber, ord);
  }
  persistOrdersToDisk();
}

function persistOrdersToDisk(): void {
  if (process.env.VITEST) return;
  try {
    const uniqueOrders = Array.from(new Set(ordersMemoryStore.values()));
    const dir = path.dirname(ORDERS_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(ORDERS_FILE_PATH, JSON.stringify(uniqueOrders, null, 2), "utf8");
  } catch {
    // Expected on read-only serverless filesystems (e.g., Vercel); PostgreSQL is primary store
  }
}

initOrdersStore();

export function loadOrders(): OrderRecord[] {
  return Array.from(new Set(ordersMemoryStore.values()));
}

export function saveOrders(orders: OrderRecord[]): void {
  for (const ord of orders) {
    ordersMemoryStore.set(ord.id, ord);
    if (ord.orderNumber) ordersMemoryStore.set(ord.orderNumber, ord);
  }
  persistOrdersToDisk();
}

export function saveOrder(order: OrderRecord): void {
  ordersMemoryStore.set(order.id, order);
  if (order.orderNumber) ordersMemoryStore.set(order.orderNumber, order);
  persistOrdersToDisk();
}

export function normalizeDeliveryStatus(st: string): DeliveryStatus {
  if (st === "ACCEPTED" || st === "CONFIRMED") return "CONFIRMED";
  if (st === "PREPARING" || st === "LOADING_VEHICLE") return "LOADING_VEHICLE";
  if (st === "DISPATCHED" || st === "ASSIGNED_DRIVER") return "ASSIGNED_DRIVER";
  if (st === "DELIVERED") return "DELIVERED";
  if (st === "REJECTED") return "REJECTED";
  if (st === "CANCELLED") return "CANCELLED";
  return "PLACED";
}

export function toPrismaOrderStatus(st: string): OrderStatus {
  if (st === "CONFIRMED" || st === "ACCEPTED") return OrderStatus.ACCEPTED;
  if (st === "LOADING_VEHICLE" || st === "PREPARING") return OrderStatus.PREPARING;
  if (st === "ASSIGNED_DRIVER" || st === "DISPATCHED") return OrderStatus.DISPATCHED;
  if (st === "DELIVERED") return OrderStatus.DELIVERED;
  if (st === "REJECTED") return OrderStatus.REJECTED;
  if (st === "CANCELLED") return OrderStatus.CANCELLED;
  return OrderStatus.PLACED;
}

export function buildTrackingMetadata(order: OrderRecord) {
  return {
    orderNumber: order.orderNumber,
    sellerId: order.sellerId,
    sellerPhone: order.sellerPhone,
    storeName: order.storeName,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    deliveryAddress: order.deliveryAddress,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    unloadingChargeMinor: order.unloadingChargeMinor ?? 0,
    protectFeeMinor: order.protectFeeMinor,
    vehicleNumber: order.vehicleNumber,
    driverName: order.driverName,
    driverPhone: order.driverPhone,
    rejectionReason: order.rejectionReason,
    cancellationReason: order.cancellationReason,
    cancelledBy: order.cancelledBy,
    cancelledAt: order.cancelledAt,
    deliveryOtp: order.deliveryOtp,
    estimatedDeliveryDate: order.estimatedDeliveryDate,
    gstin: order.gstin,
    notes: order.notes,
    statusNote: order.statusNote,
    review: order.review,
    statusHistory: order.statusHistory,
    items: order.items,
    storeLocation: order.storeLocation,
    lastKnownLocation: order.lastKnownLocation ?? null,
    activeTripToken: order.activeTripToken,
    activeTripExpiresAt: order.activeTripExpiresAt,
    activeTripIsActive: order.activeTripIsActive
  };
}

export function mapDbOrderToRecord(dbOrder: any): OrderRecord {
  const meta = (dbOrder.trackingMetadata && typeof dbOrder.trackingMetadata === "object"
    ? dbOrder.trackingMetadata
    : {}) as Partial<OrderRecord>;

  const normalizedStatus = normalizeDeliveryStatus(dbOrder.status);
  const dbReview = Array.isArray(dbOrder.reviews) && dbOrder.reviews.length > 0 ? dbOrder.reviews[0] : null;
  const resolvedReview = meta.review ?? (dbReview ? {
    rating: dbReview.rating,
    comment: dbReview.comment || undefined,
    createdAt: dbReview.createdAt instanceof Date ? dbReview.createdAt.toISOString() : String(dbReview.createdAt)
  } : undefined);

  const dbItems: OrderItemRecord[] = Array.isArray(dbOrder.items) && dbOrder.items.length > 0
    ? dbOrder.items.map((it: any) => ({
        id: it.id,
        storeProductId: it.storeProductId,
        productName: it.productName,
        sku: it.sku,
        unit: it.unit,
        quantity: it.quantity,
        priceMinor: it.priceMinorSnapshot,
        taxMinor: it.taxMinorSnapshot,
        discountMinor: it.discountMinorSnapshot,
        totalMinor: it.totalMinorSnapshot
      }))
    : [];

  // Prefer metadata items if DB OrderItems were empty (or enrich with imageUrl/category from metadata)
  const metaItems = Array.isArray(meta.items) ? meta.items : [];
  const resolvedItems: OrderItemRecord[] = dbItems.length > 0
    ? dbItems.map((it, idx) => ({
        ...it,
        imageUrl: metaItems[idx]?.imageUrl,
        category: metaItems[idx]?.category
      }))
    : metaItems;

  const createdAtIso = dbOrder.createdAt instanceof Date ? dbOrder.createdAt.toISOString() : String(dbOrder.createdAt || new Date().toISOString());
  const updatedAtIso = dbOrder.updatedAt instanceof Date ? dbOrder.updatedAt.toISOString() : String(dbOrder.updatedAt || createdAtIso);

  const statusHistory = Array.isArray(meta.statusHistory) && meta.statusHistory.length > 0
    ? meta.statusHistory
    : [
        {
          status: normalizedStatus,
          timestamp: updatedAtIso,
          note: "Order recorded in database",
          actor: "System"
        }
      ];

  const deliveryAddress = meta.deliveryAddress ?? (dbOrder.address
    ? {
        contactName: dbOrder.address.contactName,
        mobile: dbOrder.address.mobile,
        line1: dbOrder.address.line1,
        line2: dbOrder.address.line2 || undefined,
        city: dbOrder.address.city,
        state: dbOrder.address.state,
        postalCode: dbOrder.address.postalCode,
        label: dbOrder.address.label || undefined,
        latitude: dbOrder.address.latitude !== null && dbOrder.address.latitude !== undefined ? Number(dbOrder.address.latitude) : undefined,
        longitude: dbOrder.address.longitude !== null && dbOrder.address.longitude !== undefined ? Number(dbOrder.address.longitude) : undefined
      }
    : {
        contactName: dbOrder.customer?.name || "Customer",
        mobile: dbOrder.customer?.mobile || "",
        line1: "Delivery Address",
        city: "",
        state: "",
        postalCode: ""
      });

  const resolvedStoreLocation = meta.storeLocation ?? (
    dbOrder.store?.latitude !== null &&
    dbOrder.store?.latitude !== undefined &&
    dbOrder.store?.longitude !== null &&
    dbOrder.store?.longitude !== undefined
      ? {
          lat: Number(dbOrder.store.latitude),
          lng: Number(dbOrder.store.longitude),
          address: [dbOrder.store.addressLine1, dbOrder.store.city, dbOrder.store.state, dbOrder.store.postalCode]
            .filter(Boolean)
            .join(", ")
        }
      : undefined
  );

  const dbLastKnownLocation: TruckLocationPayload | null =
    typeof dbOrder.lastLat === "number" && typeof dbOrder.lastLng === "number"
      ? {
          orderId: dbOrder.id,
          lat: dbOrder.lastLat,
          lng: dbOrder.lastLng,
          bearing: typeof dbOrder.lastBearing === "number" ? dbOrder.lastBearing : 0,
          speedKmh: typeof dbOrder.lastSpeedKmh === "number" ? dbOrder.lastSpeedKmh : 0,
          timestamp: dbOrder.lastSeenAt ? new Date(dbOrder.lastSeenAt).getTime() : Date.now()
        }
      : null;

  const resolvedLastKnownLocation =
    dbLastKnownLocation && (!meta.lastKnownLocation || dbLastKnownLocation.timestamp >= meta.lastKnownLocation.timestamp)
      ? dbLastKnownLocation
      : (meta.lastKnownLocation ?? null);

  return {
    id: dbOrder.id,
    orderNumber: meta.orderNumber || dbOrder.id,
    parentCheckoutId: dbOrder.parentCheckoutId,
    customerId: dbOrder.customerId,
    customerName: meta.customerName || deliveryAddress.contactName || dbOrder.customer?.name || "Customer",
    customerPhone: meta.customerPhone || deliveryAddress.mobile || dbOrder.customer?.mobile || "",
    customerEmail: meta.customerEmail || dbOrder.customer?.email,
    storeId: dbOrder.storeId,
    storeName: meta.storeName || dbOrder.store?.name || "Etukas Partner Store",
    sellerId: meta.sellerId || dbOrder.store?.sellerProfile?.sellerId || undefined,
    sellerPhone: meta.sellerPhone || dbOrder.store?.phone || dbOrder.store?.sellerProfile?.user?.mobile || undefined,
    addressId: dbOrder.addressId,
    deliveryAddress,
    storeLocation: resolvedStoreLocation,
    lastKnownLocation: resolvedLastKnownLocation,
    activeTripToken: meta.activeTripToken,
    activeTripExpiresAt: meta.activeTripExpiresAt,
    activeTripIsActive: meta.activeTripIsActive,
    status: normalizedStatus,
    subtotalMinor: dbOrder.subtotalMinor,
    taxMinor: dbOrder.taxMinor,
    discountMinor: dbOrder.discountMinor,
    deliveryChargeMinor: dbOrder.deliveryChargeMinor,
    unloadingChargeMinor: meta.unloadingChargeMinor ?? 0,
    protectFeeMinor: meta.protectFeeMinor ?? 4900,
    totalMinor: dbOrder.totalMinor,
    currency: dbOrder.currency || "INR",
    paymentMethod: meta.paymentMethod || "COD",
    paymentStatus: meta.paymentStatus || (normalizedStatus === "DELIVERED" ? "PAID" : "PENDING"),
    items: resolvedItems,
    vehicleNumber: meta.vehicleNumber,
    driverName: meta.driverName,
    driverPhone: meta.driverPhone,
    rejectionReason: meta.rejectionReason,
    cancellationReason: meta.cancellationReason,
    cancelledBy: meta.cancelledBy,
    cancelledAt: meta.cancelledAt,
    deliveryOtp: meta.deliveryOtp,
    estimatedDeliveryDate: meta.estimatedDeliveryDate,
    gstin: meta.gstin,
    notes: meta.notes,
    statusNote: meta.statusNote,
    review: resolvedReview,
    statusHistory,
    createdAt: createdAtIso,
    updatedAt: updatedAtIso
  };
}

export const ORDER_DB_INCLUDE = {
  store: {
    include: {
      sellerProfile: {
        include: {
          user: { select: { mobile: true, email: true } }
        }
      }
    }
  },
  customer: { select: { id: true, name: true, mobile: true, email: true } },
  address: true,
  items: true,
  reviews: { orderBy: { createdAt: "desc" as const }, take: 1 }
};

export function orderMatchesSeller(
  order: Pick<OrderRecord, "storeId" | "sellerId">,
  profile: { id?: string; sellerId?: string | null },
  storeIds: string[]
): boolean {
  if (order.storeId && storeIds.includes(order.storeId)) return true;
  const orderSeller = order.sellerId?.trim().toLowerCase();
  const profileSeller = profile.sellerId?.trim().toLowerCase();
  if (orderSeller && profileSeller && orderSeller === profileSeller) return true;
  if (orderSeller && profile.id && orderSeller === profile.id.toLowerCase()) return true;
  return false;
}

export async function canPartnerManageOrder(order: OrderRecord, user: AuthUser): Promise<boolean> {
  if (user.roles.includes(Role.ADMIN)) return true;
  if (!user.roles.includes(Role.SELLER) && !user.roles.includes(Role.MANUFACTURER)) return false;

  try {
    const profile = await prisma.sellerProfile.findFirst({
      where: {
        OR: [
          { userId: user.id },
          { user: { email: { equals: user.email, mode: "insensitive" } } }
        ]
      },
      include: { stores: { select: { id: true } } }
    });
    if (!profile) return false;
    const storeIds = profile.stores.map((s) => s.id);
    return orderMatchesSeller(order, profile, storeIds);
  } catch {
    // Offline fallback: allow matching by user.id when DB is unreachable
    return order.sellerId === user.id || order.storeId === user.id;
  }
}

export async function canUserAccessOrder(order: OrderRecord, user: AuthUser): Promise<boolean> {
  if (user.roles.includes(Role.ADMIN)) return true;
  if (order.customerId === user.id) return true;
  if (order.customerEmail && user.email && order.customerEmail.toLowerCase() === user.email.toLowerCase()) {
    return true;
  }
  return canPartnerManageOrder(order, user);
}

/**
 * Fetches an order by ID / orderNumber / parentCheckoutId.
 * Queries PostgreSQL first (essential for stateless serverless instances on Vercel)
 * and falls back to the local memory/file store if not in DB or DB is offline.
 */
export async function findOrderById(id: string): Promise<OrderRecord | null> {
  const trimmed = id.trim();
  if (!trimmed) return null;

  // 1. Primary source of truth: PostgreSQL
  try {
    const dbOrder = await prisma.order.findFirst({
      where: {
        OR: [
          { id: trimmed },
          { id: { equals: trimmed, mode: "insensitive" } },
          { parentCheckoutId: trimmed }
        ]
      },
      include: ORDER_DB_INCLUDE
    });

    if (dbOrder) {
      const mapped = mapDbOrderToRecord(dbOrder);
      saveOrder(mapped);
      return mapped;
    }
  } catch (err) {
    console.warn("DB order lookup fallback to memory store:", err);
  }

  // 2. Fallback: local memory / file store
  const clean = trimmed.toLowerCase();
  for (const ord of ordersMemoryStore.values()) {
    if (
      ord.id.toLowerCase() === clean ||
      (ord.orderNumber && ord.orderNumber.toLowerCase() === clean) ||
      (ord.parentCheckoutId && ord.parentCheckoutId.toLowerCase() === clean)
    ) {
      return ord;
    }
  }

  return null;
}

async function syncOrderTrackingToDb(order: OrderRecord, lookupId: string): Promise<void> {
  const prismaStatus = toPrismaOrderStatus(order.status);
  const where = {
    OR: [
      { id: order.id },
      { id: lookupId }
    ]
  };
  const nowDate = new Date();
  const statusTimestamps: Record<string, unknown> = {};
  if (order.status === "CONFIRMED") {
    statusTimestamps.acceptedAt = nowDate;
  } else if (order.status === "ASSIGNED_DRIVER") {
    statusTimestamps.dispatchedAt = nowDate;
  } else if (order.status === "DELIVERED") {
    statusTimestamps.deliveredAt = nowDate;
  } else if (order.status === "REJECTED") {
    statusTimestamps.cancelledByRole = "SELLER";
  } else if (order.status === "CANCELLED") {
    const actorStr = String(order.cancelledBy || "").toLowerCase();
    statusTimestamps.cancelledByRole = actorStr.includes("customer")
      ? "CUSTOMER"
      : actorStr.includes("admin")
      ? "ADMIN"
      : "SELLER";
  }

  try {
    await prisma.order.updateMany({
      where,
      data: {
        status: prismaStatus,
        trackingMetadata: buildTrackingMetadata(order) as any,
        ...statusTimestamps
      }
    });
  } catch (err: any) {
    // Graceful fallback if new tracking/ranking columns have not been migrated yet
    try {
      await prisma.order.updateMany({
        where,
        data: { status: prismaStatus }
      });
    } catch {
      console.warn("Prisma order status sync skipped:", err?.message || err);
    }
  }

  if (order.status === "DELIVERED" && order.paymentStatus === "PAID") {
    try {
      await prisma.payment.updateMany({
        where: { orderId: { in: [order.id, lookupId] } },
        data: { status: PaymentStatus.PAID }
      });
    } catch {
      // Non-blocking payment status sync
    }
  }
}

export async function updateOrderTracking(
  id: string,
  update: OrderTrackingUpdateInput,
  actor = "Partner",
  options: { isAdmin?: boolean } = {}
): Promise<OrderRecord | null> {
  const order = await findOrderById(id);
  if (!order) return null;

  const isAdmin = Boolean(options.isAdmin);
  const previousStatus = normalizeDeliveryStatus(order.status);
  const normalizedStatus = normalizeDeliveryStatus(update.status);

  // Enforce transition rules for partners (Admin may still intervene/override)
  if (!isAdmin) {
    if (TERMINAL_STATUSES.has(previousStatus)) {
      throw new HttpError(
        409,
        "ORDER_TERMINAL_STATE",
        `Cannot update an order that is already ${previousStatus.toLowerCase()}.`
      );
    }
    if (normalizedStatus === "PLACED") {
      throw new HttpError(
        400,
        "INVALID_STATUS_TRANSITION",
        "Select a fulfillment stage (Confirmed, Loading Vehicle, Assigned Delivery, Delivered, or Rejected)."
      );
    }
    const prevRank = DELIVERY_STAGE_RANK[previousStatus];
    const nextRank = DELIVERY_STAGE_RANK[normalizedStatus];
    if (nextRank >= 0 && prevRank >= 0 && nextRank < prevRank) {
      throw new HttpError(
        400,
        "INVALID_STATUS_TRANSITION",
        `Cannot move order backward from ${previousStatus.replace(/_/g, " ")} to ${normalizedStatus.replace(/_/g, " ")}.`
      );
    }
  }

  // Compute effective fields (allow intentional clearing when "" or null is provided)
  const nextVehicleNumber =
    update.vehicleNumber !== undefined
      ? (update.vehicleNumber?.trim() || undefined)
      : order.vehicleNumber;
  const nextDriverName =
    update.driverName !== undefined
      ? (update.driverName?.trim() || undefined)
      : order.driverName;
  const nextDriverPhone =
    update.driverPhone !== undefined
      ? (update.driverPhone?.trim() || undefined)
      : order.driverPhone;
  const nextRejectionReason =
    update.rejectionReason !== undefined
      ? (update.rejectionReason?.trim() || undefined)
      : order.rejectionReason;

  // Validate stage-specific required fields
  if (normalizedStatus === "LOADING_VEHICLE" && !nextVehicleNumber) {
    throw new HttpError(400, "VEHICLE_REQUIRED", "Vehicle number is required for Loading on Vehicle stage.");
  }
  if (normalizedStatus === "ASSIGNED_DRIVER") {
    if (!nextVehicleNumber) {
      throw new HttpError(400, "VEHICLE_REQUIRED", "Vehicle number is required when assigning a delivery partner.");
    }
    if (!nextDriverName || !nextDriverPhone) {
      throw new HttpError(400, "DRIVER_DETAILS_REQUIRED", "Driver name and contact phone are required when assigning a delivery partner.");
    }
    const digits = nextDriverPhone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      throw new HttpError(400, "INVALID_DRIVER_PHONE", "Please enter a valid 10-digit driver phone number.");
    }
  }
  if (normalizedStatus === "REJECTED" && !nextRejectionReason) {
    throw new HttpError(400, "REJECTION_REASON_REQUIRED", "Rejection reason is required when rejecting an order.");
  }

  order.status = normalizedStatus;
  order.vehicleNumber = nextVehicleNumber;
  order.driverName = nextDriverName;
  order.driverPhone = nextDriverPhone;
  order.rejectionReason = normalizedStatus === "REJECTED" ? nextRejectionReason : undefined;

  // Mark COD orders as PAID once delivered
  if (normalizedStatus === "DELIVERED" && order.paymentMethod === "COD") {
    order.paymentStatus = "PAID";
  }

  const customNote = update.note?.trim() || "";
  const defaultNote =
    customNote ||
    (normalizedStatus === "CONFIRMED"
      ? "Order confirmed by seller store"
      : normalizedStatus === "LOADING_VEHICLE"
      ? `Material loading in vehicle ${nextVehicleNumber || ""}`.trim()
      : normalizedStatus === "ASSIGNED_DRIVER"
      ? `Delivery partner ${nextDriverName || "driver"} assigned (${nextVehicleNumber || "vehicle"})`
      : normalizedStatus === "DELIVERED"
      ? "Order successfully delivered at site"
      : normalizedStatus === "REJECTED"
      ? `Order rejected: ${nextRejectionReason || "Store unavailable"}`
      : normalizedStatus === "CANCELLED"
      ? "Order cancelled"
      : "Order status updated");

  // Always update statusNote on status change or explicit note so old stage notes never stick
  if (customNote) {
    order.statusNote = customNote;
  } else if (update.note === "" || update.note === null) {
    order.statusNote = undefined;
  } else if (previousStatus !== normalizedStatus) {
    order.statusNote = defaultNote;
  }

  if (!Array.isArray(order.statusHistory)) {
    order.statusHistory = [];
  }
  order.statusHistory.push({
    status: normalizedStatus,
    timestamp: new Date().toISOString(),
    note: defaultNote,
    actor
  });

  order.updatedAt = new Date().toISOString();
  saveOrder(order);

  await syncOrderTrackingToDb(order, id);

  // Deactivate any active live GPS trip tokens once the order is delivered or terminated
  if (TERMINAL_STATUSES.has(normalizedStatus)) {
    await deactivateOrderTripSessions(order.id);
  }
  if (order.storeId) {
    void refreshSellerMetricsSnapshot(order.storeId);
  }

  return order;
}

// ---------- Routes ----------

ordersRouter.use(requireAuth);

/**
 * Allocates checkout-wide fees proportionally across store sub-orders so multi-store
 * carts are never double-charged and sum(subOrderFees) === totalFeeMinor.
 */
export function allocateProportionalFees(
  storeSubtotals: number[],
  totalFeeMinor: number
): number[] {
  if (storeSubtotals.length === 0) return [];
  if (totalFeeMinor <= 0) return storeSubtotals.map(() => 0);
  const grandSubtotal = storeSubtotals.reduce((sum, v) => sum + v, 0);
  if (grandSubtotal <= 0) {
    return storeSubtotals.map((_, idx) => (idx === 0 ? totalFeeMinor : 0));
  }

  const allocations: number[] = [];
  let allocatedSoFar = 0;
  for (let i = 0; i < storeSubtotals.length; i++) {
    if (i === storeSubtotals.length - 1) {
      allocations.push(Math.max(0, totalFeeMinor - allocatedSoFar));
    } else {
      const share = Math.round((totalFeeMinor * storeSubtotals[i]) / grandSubtotal);
      allocations.push(share);
      allocatedSoFar += share;
    }
  }
  return allocations;
}

/**
 * POST /api/v1/orders
 * Places a validated checkout order using authoritative database prices, stock/MOQ checks,
 * checkout-level fee allocation, Payment records, and an atomic database transaction.
 */
ordersRouter.post("/", async (req, res, next) => {
  try {
    const input: CheckoutInput = checkoutSchema.parse(req.body);
    const paymentMethod = input.paymentMethod || "COD";

    // Reject unverified non-COD payment methods until live gateway webhook/verification is enabled
    if (paymentMethod !== "COD") {
      throw new HttpError(
        400,
        "PAYMENT_METHOD_UNAVAILABLE",
        "Online payment verification is not yet active. Please place your order using Cash on Delivery (COD)."
      );
    }

    const parentCheckoutId = randomUUID();
    const user = req.user!;

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { name: true, mobile: true, email: true }
    });
    if (!dbUser) {
      throw new HttpError(401, "UNAUTHENTICATED", "Customer account not found in database.");
    }

    // Resolve delivery address strictly from request payload or user's saved address (no fabricated address)
    let deliveryAddress = input.deliveryAddress;
    let existingAddressId: string | undefined;
    if (!deliveryAddress && input.addressId) {
      const dbAddress = await prisma.address.findFirst({
        where: { id: input.addressId, userId: user.id }
      });
      if (dbAddress) {
        existingAddressId = dbAddress.id;
        deliveryAddress = {
          contactName: dbAddress.contactName,
          mobile: dbAddress.mobile,
          line1: dbAddress.line1,
          line2: dbAddress.line2 || undefined,
          city: dbAddress.city,
          state: dbAddress.state,
          postalCode: dbAddress.postalCode,
          label: dbAddress.label,
          latitude: dbAddress.latitude !== null ? Number(dbAddress.latitude) : undefined,
          longitude: dbAddress.longitude !== null ? Number(dbAddress.longitude) : undefined
        };
      }
    }

    if (!deliveryAddress) {
      throw new HttpError(
        400,
        "DELIVERY_ADDRESS_REQUIRED",
        "A valid delivery address is required to place an order."
      );
    }

    // Collect requested items (either from checkout payload or user's DB cart)
    type RequestedLine = {
      storeProductId: string;
      quantity: number;
      plumbingSkuId?: string;
      plumbingStoreId?: string;
      electricalSkuId?: string;
      electricalStoreId?: string;
      paintSkuId?: string;
      paintStoreId?: string;
      shadeCode?: string;
      shadeName?: string;
      shadeConfirmationId?: string;
      selectedVariantOption?: string;
      variantId?: string;
      variantLabel?: string;
      packaging?: CementPackaging;
      includeUnloading?: boolean;
      unloadingFloor?: "ground" | "upper";
      upperFloorNumber?: number;
      requestedName?: string;
      imageUrl?: string;
    };
    let requestedLines: RequestedLine[] = [];

    if (input.items && input.items.length > 0) {
      for (const item of input.items) {
        if (item.plumbingSkuId && item.plumbingSkuId.trim()) {
          if (!item.storeId || !item.storeId.trim()) {
            throw new HttpError(
              400,
              "STORE_REQUIRED",
              `Select a verified dealer store for "${item.productName}".`
            );
          }
          requestedLines.push({
            storeProductId: item.storeProductId?.trim() || "",
            quantity: item.quantity,
            plumbingSkuId: item.plumbingSkuId.trim(),
            plumbingStoreId: item.storeId.trim(),
            requestedName: item.productName,
            imageUrl: item.imageUrl
          });
          continue;
        }
        if (item.electricalSkuId && item.electricalSkuId.trim()) {
          if (!item.storeId || !item.storeId.trim()) {
            throw new HttpError(
              400,
              "STORE_REQUIRED",
              `Select a verified dealer store for "${item.productName}".`
            );
          }
          requestedLines.push({
            storeProductId: item.storeProductId?.trim() || "",
            quantity: item.quantity,
            electricalSkuId: item.electricalSkuId.trim(),
            electricalStoreId: item.storeId.trim(),
            selectedVariantOption: item.selectedVariantOption?.trim() || undefined,
            requestedName: item.productName,
            imageUrl: item.imageUrl
          });
          continue;
        }
        if (item.paintSkuId && item.paintSkuId.trim()) {
          if (!item.storeId || !item.storeId.trim()) {
            throw new HttpError(
              400,
              "STORE_REQUIRED",
              `Select a verified paint dealer store for "${item.productName}".`
            );
          }
          requestedLines.push({
            storeProductId: item.storeProductId?.trim() || "",
            quantity: item.quantity,
            paintSkuId: item.paintSkuId.trim(),
            paintStoreId: item.storeId.trim(),
            shadeCode: item.shadeCode?.trim() || undefined,
            shadeName: item.shadeName?.trim() || undefined,
            shadeConfirmationId: item.shadeConfirmationId?.trim() || undefined,
            requestedName: item.productName,
            imageUrl: item.imageUrl
          });
          continue;
        }
        if (!item.storeProductId || !item.storeProductId.trim()) {
          throw new HttpError(
            400,
            "LISTING_REQUIRED",
            `Product "${item.productName}" is not linked to an active seller listing and cannot be ordered.`
          );
        }
        requestedLines.push({
          storeProductId: item.storeProductId.trim(),
          quantity: item.quantity,
          variantId: item.variantId?.trim() || undefined,
          variantLabel: item.variantLabel?.trim() || undefined,
          packaging: item.packaging,
          includeUnloading: item.includeUnloading,
          unloadingFloor: item.unloadingFloor,
          upperFloorNumber: item.upperFloorNumber,
          requestedName: item.productName,
          imageUrl: item.imageUrl
        });
      }
    } else {
      const cart = await prisma.cart.findUnique({
        where: { userId: user.id },
        include: { items: true }
      });
      if (cart && cart.items.length > 0) {
        requestedLines = cart.items.map((ci) => ({
          storeProductId: ci.storeProductId,
          quantity: ci.quantity
        }));
      }
    }

    if (requestedLines.length === 0) {
      throw new HttpError(400, "EMPTY_ORDER", "Your cart is empty. Add at least one item before placing an order.");
    }

    // Pre-resolve Plumbing master-catalog SKUs onto 1 anchor StoreProduct per store (no StoreProduct bloat)
    const plumbingAnchorByStoreId = new Map<string, any>();
    const plumbingResolvedByLineIdx = new Map<
      number,
      {
        effectiveUnitPriceMinor: number;
        productName: string;
        skuCode: string;
        unitLabel: string;
        leadTimeHours: number;
        partnerId: string;
        storeId: string;
      }
    >();
    for (let idx = 0; idx < requestedLines.length; idx++) {
      const line = requestedLines[idx];
      if (line.plumbingSkuId && line.plumbingStoreId) {
        let resolved;
        try {
          resolved = await resolveAuthoritativePlumbingLine({
            plumbingSkuId: line.plumbingSkuId,
            storeId: line.plumbingStoreId,
            quantity: line.quantity
          });
        } catch (err: any) {
          const code = err?.message || "PLUMBING_ITEM_UNAVAILABLE";
          throw new HttpError(
            code === "PLUMBING_SKU_NOT_FOUND" ? 404 : 400,
            code,
            `Plumbing item "${line.requestedName || line.plumbingSkuId}" is currently unavailable from this dealer.`
          );
        }
        let anchorSp = plumbingAnchorByStoreId.get(`plumb:${resolved.storeId}`);
        if (!anchorSp) {
          anchorSp = await ensurePlumbingAnchorStoreProduct(resolved.storeId);
          plumbingAnchorByStoreId.set(`plumb:${resolved.storeId}`, anchorSp);
        }
        line.storeProductId = anchorSp.id;
        plumbingResolvedByLineIdx.set(idx, resolved);
      } else if (line.electricalSkuId && line.electricalStoreId) {
        let resolved;
        try {
          resolved = await resolveAuthoritativeElectricalLine({
            electricalSkuId: line.electricalSkuId,
            storeId: line.electricalStoreId,
            selectedVariantOption: line.selectedVariantOption
          });
        } catch (err: any) {
          const code = err?.message || "ELECTRICAL_ITEM_UNAVAILABLE";
          throw new HttpError(
            code === "ELECTRICAL_SKU_NOT_FOUND" ? 404 : 400,
            code,
            `Electrical item "${line.requestedName || line.electricalSkuId}" is currently unavailable from this dealer.`
          );
        }
        let anchorSp = plumbingAnchorByStoreId.get(`elec:${resolved.storeId}`);
        if (!anchorSp) {
          anchorSp = await ensureElectricalAnchorStoreProduct(resolved.storeId);
          plumbingAnchorByStoreId.set(`elec:${resolved.storeId}`, anchorSp);
        }
        line.storeProductId = anchorSp.id;
        plumbingResolvedByLineIdx.set(idx, resolved);
      } else if (line.paintSkuId && line.paintStoreId) {
        let resolved;
        try {
          resolved = await resolveAuthoritativePaintLine({
            paintSkuId: line.paintSkuId,
            storeId: line.paintStoreId,
            customerId: user.id,
            shadeCode: line.shadeCode,
            shadeName: line.shadeName,
            shadeConfirmationId: line.shadeConfirmationId
          });
        } catch (err: any) {
          const code = err?.message || "PAINT_ITEM_UNAVAILABLE";
          throw new HttpError(
            code === "PAINT_SKU_NOT_FOUND" ? 404 : 400,
            code,
            `Paint item "${line.requestedName || line.paintSkuId}" is currently unavailable or shade quote is not locked.`
          );
        }
        let anchorSp = plumbingAnchorByStoreId.get(`paint:${resolved.storeId}`);
        if (!anchorSp) {
          anchorSp = await ensurePaintAnchorStoreProduct(resolved.storeId);
          plumbingAnchorByStoreId.set(`paint:${resolved.storeId}`, anchorSp);
        }
        line.storeProductId = anchorSp.id;
        plumbingResolvedByLineIdx.set(idx, resolved);
      }
    }

    // Load authoritative StoreProduct, Product, ProductVariant, and Store records from PostgreSQL
    const uniqueStoreProductIds = Array.from(
      new Set(
        requestedLines
          .filter((_, idx) => !plumbingResolvedByLineIdx.has(idx))
          .map((l) => l.storeProductId)
          .filter(Boolean)
      )
    );
    const spList =
      uniqueStoreProductIds.length > 0
        ? await prisma.storeProduct.findMany({
            where: { id: { in: uniqueStoreProductIds } },
            include: {
              product: {
                include: {
                  category: true,
                  images: { orderBy: { sortOrder: "asc" }, take: 1 },
                  variants: true
                }
              },
              store: {
                include: {
                  sellerProfile: {
                    select: {
                      sellerId: true,
                      verificationStatus: true,
                      user: { select: { mobile: true } }
                    }
                  }
                }
              }
            }
          })
        : [];

    const spById = new Map<string, any>(spList.map((sp) => [sp.id, sp]));
    for (const anchorSp of plumbingAnchorByStoreId.values()) {
      spById.set(anchorSp.id, anchorSp);
    }

    // Track aggregated stock demands per StoreProduct and per ProductVariant / metadata variant
    const requiredStockBySpId = new Map<string, number>();
    const requiredStockByVariantId = new Map<string, { qty: number; label: string; available: number }>();
    const bricksStockUpdates = new Map<
      string,
      { productId: string; meta: ReturnType<typeof resolveBricksListingMetadata> & object; variantQtys: Map<string, number> }
    >();
    const cementStockUpdates = new Map<
      string,
      { productId: string; meta: ReturnType<typeof resolveCementListingMetadata> & object; variantQtys: Map<string, number> }
    >();
    const unloadingMinorByStoreId = new Map<string, number>();
    const bricksDeliveryMinorByStoreId = new Map<string, number>();

    // Pre-pass: group multi-variant Bricks & Cement lines per StoreProduct so listing-level MOQ, bulk slabs, and unloading match cart totals
    type ResolvedSpecialLine =
      | {
          kind: "bricks";
          variant: BricksVariant;
          unitPriceMinor: number;
          effectiveUnit: string;
          effectiveProductName: string;
        }
      | {
          kind: "cement";
          variant: CementVariant;
          packaging: CementPackaging;
          unitPriceMinor: number;
          effectiveUnit: string;
          effectiveProductName: string;
        }
      | {
          kind: "sand";
          variant: { id: string };
          unitPriceMinor: number;
          effectiveUnit: string;
          effectiveProductName: string;
        };
    const resolvedSpecialByLineIdx = new Map<number, ResolvedSpecialLine>();

    const linesBySpId = new Map<string, Array<{ idx: number; line: RequestedLine }>>();
    for (let idx = 0; idx < requestedLines.length; idx++) {
      if (plumbingResolvedByLineIdx.has(idx)) continue;
      const line = requestedLines[idx];
      const sp = spById.get(line.storeProductId);
      if (!sp) {
        throw new HttpError(
          404,
          "LISTING_NOT_AVAILABLE",
          `Product listing "${line.requestedName || line.storeProductId}" was not found.`
        );
      }
      if (!sp.isActive || !sp.store?.isActive) {
        throw new HttpError(
          400,
          "LISTING_NOT_AVAILABLE",
          `Product "${sp.product.name}" is currently inactive or unavailable.`
        );
      }
      const list = linesBySpId.get(sp.id) ?? [];
      list.push({ idx, line });
      linesBySpId.set(sp.id, list);
    }

    for (const [spId, entries] of linesBySpId.entries()) {
      const sp = spById.get(spId)!;
      const bricksMeta = resolveBricksListingMetadata(sp);
      const cementMeta = !bricksMeta ? resolveCementListingMetadata(sp) : null;
      const sandMeta = !bricksMeta && !cementMeta ? resolveSandListingMetadata(sp) : null;

      if (bricksMeta) {
        const allVariants = bricksMeta.variants ?? [];
        const variantQtys = new Map<string, number>();
        const matchedEntries: Array<{ idx: number; line: RequestedLine; variant: BricksVariant }> = [];
        let totalPieces = 0;
        let rawCbm = 0;
        let includeUnloading = false;

        for (const { idx, line } of entries) {
          let matched: BricksVariant | undefined;
          if (line.variantId) {
            matched = allVariants.find((v) => v.id === line.variantId);
          }
          if (!matched && line.variantLabel) {
            const target = line.variantLabel.toLowerCase();
            matched = allVariants.find(
              (v) => v.label.toLowerCase() === target || v.short_label.toLowerCase() === target
            );
          }
          if (!matched && line.requestedName) {
            const lowerName = line.requestedName.toLowerCase();
            const sorted = [...allVariants].sort((a, b) => b.label.length - a.label.length);
            matched = sorted.find(
              (v) =>
                lowerName.includes(v.label.toLowerCase()) ||
                lowerName.includes(v.short_label.toLowerCase())
            );
          }
          if (!matched && !line.variantId && !line.variantLabel) {
            const activeVariants = allVariants.filter((v) => v.is_active !== false);
            matched =
              activeVariants.find(
                (v) => Math.round(v.price_per_piece_inr * 100) === sp.priceMinor
              ) ??
              [...activeVariants].sort(
                (a, b) => a.price_per_piece_inr - b.price_per_piece_inr
              )[0];
          }
          if (!matched || matched.is_active === false) {
            throw new HttpError(
              400,
              "VARIANT_NOT_AVAILABLE",
              `Selected size variant for "${sp.product.name}" is unavailable.`
            );
          }
          if (matched.min_order_quantity > 1 && line.quantity < matched.min_order_quantity) {
            throw new HttpError(
              400,
              "MIN_ORDER_QUANTITY",
              `Minimum order quantity for "${sp.product.name} (${matched.label})" is ${matched.min_order_quantity}.`
            );
          }
          const nextVarQty = (variantQtys.get(matched.id) ?? 0) + line.quantity;
          if (nextVarQty > matched.stock_quantity) {
            throw new HttpError(
              400,
              "INSUFFICIENT_STOCK",
              `Insufficient stock for "${sp.product.name} (${matched.label})". Available: ${matched.stock_quantity}.`
            );
          }
          variantQtys.set(matched.id, nextVarQty);
          totalPieces += line.quantity;
          rawCbm += line.quantity / Math.max(1, matched.blocks_per_cbm);
          if (line.includeUnloading !== false) {
            includeUnloading = true;
          }
          matchedEntries.push({ idx, line, variant: matched });
        }

        const totalCbm = Number(rawCbm.toFixed(2));
        const totalStockNeeded = (requiredStockBySpId.get(sp.id) ?? 0) + totalPieces;
        if (totalStockNeeded > sp.stockQuantity) {
          throw new HttpError(
            400,
            "INSUFFICIENT_STOCK",
            `Insufficient stock for "${sp.product.name}". Available: ${sp.stockQuantity}.`
          );
        }
        requiredStockBySpId.set(sp.id, totalStockNeeded);

        const moqRequired = bricksMeta.moq;
        const moqMet =
          bricksMeta.moq_unit === "CBM"
            ? totalCbm + 0.001 >= moqRequired
            : totalPieces >= moqRequired;
        if (!moqMet) {
          throw new HttpError(
            400,
            "MIN_ORDER_QUANTITY",
            `Minimum order quantity for "${sp.product.name}" is ${moqRequired} ${bricksMeta.moq_unit}.`
          );
        }

        const slab = getApplicableBulkSlab({
          totalPieces,
          totalCbm,
          slabs: bricksMeta.bulk_slabs ?? []
        });
        const discountFactor = slab ? 1 - slab.discount_percent / 100 : 1;
        const effectiveUnit =
          bricksMeta.sub_category === "aac-blocks" || bricksMeta.sub_category === "concrete-blocks"
            ? "block"
            : "brick";

        for (const entry of matchedEntries) {
          resolvedSpecialByLineIdx.set(entry.idx, {
            kind: "bricks",
            variant: entry.variant,
            unitPriceMinor: Math.max(
              1,
              Math.round(entry.variant.price_per_piece_inr * discountFactor * 100)
            ),
            effectiveUnit,
            effectiveProductName: `${sp.product.name} — ${entry.variant.label}`
          });
        }

        bricksStockUpdates.set(sp.id, {
          productId: sp.productId,
          meta: bricksMeta,
          variantQtys
        });

        if (includeUnloading && bricksMeta.unloading?.mode === "extra") {
          const unloadingInr = calculateUnloadingChargeInr({
            totalPieces,
            totalCbm,
            subCategory: bricksMeta.sub_category,
            unloading: bricksMeta.unloading
          });
          if (unloadingInr > 0) {
            unloadingMinorByStoreId.set(
              sp.store.id,
              (unloadingMinorByStoreId.get(sp.store.id) ?? 0) + Math.round(unloadingInr * 100)
            );
          }
        }

        const perBrickPerKmRate = Number(bricksMeta.delivery_charge_per_brick_per_km_inr ?? 0);
        if (perBrickPerKmRate > 0) {
          const custLat = parseCoordinate(deliveryAddress?.latitude);
          const custLng = parseCoordinate(deliveryAddress?.longitude);
          const stLat = parseCoordinate((sp.store as any)?.latitude);
          const stLng = parseCoordinate((sp.store as any)?.longitude);
          if (custLat !== null && custLng !== null && stLat !== null && stLng !== null) {
            const distKm = calculateDistanceKm(custLat, custLng, stLat, stLng);
            const bricksDeliveryInr = calculateBricksDeliveryChargeInr({
              totalPieces,
              distanceKm: distKm,
              ratePerBrickPerKmInr: perBrickPerKmRate
            });
            if (bricksDeliveryInr > 0) {
              bricksDeliveryMinorByStoreId.set(
                sp.store.id,
                (bricksDeliveryMinorByStoreId.get(sp.store.id) ?? 0) +
                  Math.round(bricksDeliveryInr * 100)
              );
            }
          }
        }
      } else if (cementMeta) {
        const allVariants = cementMeta.variants ?? [];
        const variantQtys = new Map<string, number>();
        const matchedEntries: Array<{
          idx: number;
          line: RequestedLine;
          variant: CementVariant;
          packaging: CementPackaging;
        }> = [];
        let totalBags = 0;
        let floor: "ground" | "upper" = "ground";
        let upperFloorNumber = 1;

        for (const { idx, line } of entries) {
          let matched: CementVariant | undefined;
          if (line.variantId) {
            matched = allVariants.find((v) => v.id === line.variantId);
          }
          if (!matched && line.variantLabel) {
            const labelLower = line.variantLabel.toLowerCase();
            matched = allVariants.find(
              (v) =>
                labelLower.includes(v.grade.toLowerCase()) ||
                v.name.toLowerCase() === labelLower
            );
          }
          if (!matched && line.requestedName) {
            const nameLower = line.requestedName.toLowerCase();
            matched = allVariants.find(
              (v) =>
                nameLower.includes(v.grade.toLowerCase()) ||
                nameLower.includes(v.name.toLowerCase())
            );
          }
          if (!matched && !line.variantId && !line.variantLabel) {
            const activeVariants = allVariants.filter((v) => v.is_active !== false);
            matched =
              activeVariants.find(
                (v) => Math.round(v.base_price_per_bag_inr * 100) === sp.priceMinor
              ) ??
              [...activeVariants].sort(
                (a, b) => a.base_price_per_bag_inr - b.base_price_per_bag_inr
              )[0];
          }
          if (!matched || matched.is_active === false) {
            throw new HttpError(
              400,
              "VARIANT_NOT_AVAILABLE",
              `Selected cement grade for "${sp.product.name}" is unavailable.`
            );
          }

          const requestedPkg =
            line.packaging ??
            (line.variantLabel?.toLowerCase().includes("laminated") ||
            line.requestedName?.toLowerCase().includes("laminated")
              ? "laminated"
              : line.variantLabel?.toLowerCase().includes("hdpe") ||
                line.requestedName?.toLowerCase().includes("hdpe")
              ? "hdpe"
              : matched.default_packaging);
          const packaging: CementPackaging =
            matched.packaging_support === "laminated"
              ? "laminated"
              : matched.packaging_support === "hdpe"
              ? "hdpe"
              : requestedPkg;

          const nextVarQty = (variantQtys.get(matched.id) ?? 0) + line.quantity;
          if (nextVarQty > matched.stock_bags) {
            throw new HttpError(
              400,
              "INSUFFICIENT_STOCK",
              `Insufficient stock for "${cementMeta.brand_name} ${matched.grade}". Available: ${matched.stock_bags} bags.`
            );
          }
          variantQtys.set(matched.id, nextVarQty);
          totalBags += line.quantity;

          if (line.unloadingFloor === "upper") {
            floor = "upper";
            upperFloorNumber = Math.max(upperFloorNumber, line.upperFloorNumber ?? 1);
          }
          matchedEntries.push({ idx, line, variant: matched, packaging });
        }

        const totalStockNeeded = (requiredStockBySpId.get(sp.id) ?? 0) + totalBags;
        if (totalStockNeeded > sp.stockQuantity) {
          throw new HttpError(
            400,
            "INSUFFICIENT_STOCK",
            `Insufficient stock for "${sp.product.name}". Available: ${sp.stockQuantity} bags.`
          );
        }
        requiredStockBySpId.set(sp.id, totalStockNeeded);

        const moqBags = cementMeta.moq_bags ?? sp.minOrderQuantity;
        if (totalBags < moqBags) {
          throw new HttpError(
            400,
            "MIN_ORDER_QUANTITY",
            `Minimum order quantity for "${cementMeta.brand_name || sp.product.name}" is ${moqBags} bags.`
          );
        }

        const slab = getApplicableCementBulkSlab(totalBags, cementMeta.bulk_slabs ?? []);
        const slabDiscountPerBag = slab?.discount_per_bag_inr ?? 0;

        for (const entry of matchedEntries) {
          const bagPriceInr = Math.max(
            1,
            entry.variant.base_price_per_bag_inr +
              (entry.packaging === "laminated" ? entry.variant.laminated_extra_per_bag_inr : 0) -
              slabDiscountPerBag
          );
          resolvedSpecialByLineIdx.set(entry.idx, {
            kind: "cement",
            variant: entry.variant,
            packaging: entry.packaging,
            unitPriceMinor: Math.round(bagPriceInr * 100),
            effectiveUnit: "Bag (50kg)",
            effectiveProductName: `${cementMeta.brand_name || sp.product.name} — ${entry.variant.name} [${entry.packaging === "laminated" ? "Laminated" : "HDPE"}]`
          });
        }

        cementStockUpdates.set(sp.id, {
          productId: sp.productId,
          meta: cementMeta,
          variantQtys
        });

        const cementUnloadingInr = calculateCementUnloadingInr({
          totalBags,
          floor,
          upperFloorNumber,
          unloading: cementMeta.unloading
        });
        if (cementUnloadingInr > 0) {
          unloadingMinorByStoreId.set(
            sp.store.id,
            (unloadingMinorByStoreId.get(sp.store.id) ?? 0) + Math.round(cementUnloadingInr * 100)
          );
        }
      } else if (sandMeta) {
        const loadPricing = sandMeta.vehicle_load_pricing ?? {};
        let totalQty = 0;

        for (const { idx, line } of entries) {
          const loadKey = line.variantId as SandVehicleLoadKey | undefined;
          const labelLower = (line.variantLabel || line.requestedName || "").toLowerCase();
          let matchedLoadKey: SandVehicleLoadKey | undefined =
            loadKey && loadPricing[loadKey]?.enabled ? loadKey : undefined;

          if (!matchedLoadKey && labelLower) {
            const matchedEntry = Object.entries(loadPricing).find(
              ([k, val]) =>
                val?.enabled &&
                (labelLower.includes(k.toLowerCase()) ||
                  labelLower.includes(val.label.toLowerCase()))
            );
            if (matchedEntry) matchedLoadKey = matchedEntry[0] as SandVehicleLoadKey;
          }

          if (matchedLoadKey && loadPricing[matchedLoadKey]) {
            const entry = loadPricing[matchedLoadKey]!;
            resolvedSpecialByLineIdx.set(idx, {
              kind: "sand",
              variant: { id: matchedLoadKey },
              unitPriceMinor: Math.max(100, Math.round(entry.price_inr * 100)),
              effectiveUnit: "Load",
              effectiveProductName: `${sp.product.name} — ${entry.label}`
            });
            totalQty += line.quantity;
          } else {
            const moqVal = Math.max(1, sandMeta.moq_value || sp.minOrderQuantity || 1);
            if (line.quantity < moqVal) {
              throw new HttpError(
                400,
                "MIN_ORDER_QUANTITY",
                `Minimum order quantity for "${sp.product.name}" is ${moqVal} ${sandMeta.moq_unit}.`
              );
            }
            const unitLabel =
              sandMeta.pricing_unit === "per_cft"
                ? "CFT"
                : sandMeta.pricing_unit === "per_vehicle_load"
                ? "Load"
                : "Tonne";
            resolvedSpecialByLineIdx.set(idx, {
              kind: "sand",
              variant: { id: sandMeta.pricing_unit },
              unitPriceMinor: Math.max(100, sp.priceMinor || Math.round(sandMeta.base_price_inr * 100)),
              effectiveUnit: unitLabel,
              effectiveProductName: sp.product.name
            });
            totalQty += line.quantity;
          }
        }

        const totalStockNeeded = (requiredStockBySpId.get(sp.id) ?? 0) + totalQty;
        if (totalStockNeeded > sp.stockQuantity) {
          throw new HttpError(
            400,
            "INSUFFICIENT_STOCK",
            `Insufficient stock for "${sp.product.name}". Available: ${sp.stockQuantity}.`
          );
        }
        requiredStockBySpId.set(sp.id, totalStockNeeded);

        if (
          sandMeta.transport_charge_mode === "extra_per_km" &&
          Number(sandMeta.transport_rate_per_km_inr ?? 0) > 0
        ) {
          const custLat = parseCoordinate(deliveryAddress?.latitude);
          const custLng = parseCoordinate(deliveryAddress?.longitude);
          const stLat = parseCoordinate((sp.store as any)?.latitude);
          const stLng = parseCoordinate((sp.store as any)?.longitude);
          const distKm =
            custLat !== null && custLng !== null && stLat !== null && stLng !== null
              ? Math.max(5, Math.round(calculateDistanceKm(custLat, custLng, stLat, stLng)))
              : 15;
          const transportInr = Math.round(distKm * Number(sandMeta.transport_rate_per_km_inr));
          if (transportInr > 0) {
            bricksDeliveryMinorByStoreId.set(
              sp.store.id,
              (bricksDeliveryMinorByStoreId.get(sp.store.id) ?? 0) + Math.round(transportInr * 100)
            );
          }
        }
      }
    }

    type ValidatedItem = OrderItemRecord & {
      storeId: string;
      storeName: string;
      sellerId?: string;
      sellerPhone?: string;
      variantId?: string;
    };
    const validatedItems: ValidatedItem[] = [];

    for (let idx = 0; idx < requestedLines.length; idx++) {
      const line = requestedLines[idx];
      const sp = spById.get(line.storeProductId)!;
      const plumbingResolved = plumbingResolvedByLineIdx.get(idx);
      const special = resolvedSpecialByLineIdx.get(idx);

      let matchedVariant: (typeof sp.product.variants)[number] | undefined;
      let unitPriceMinor: number;
      let effectiveUnit: string;
      let effectiveProductName: string;
      let effectiveSku = sp.sku;

      if (plumbingResolved) {
        unitPriceMinor = plumbingResolved.effectiveUnitPriceMinor;
        effectiveUnit = plumbingResolved.unitLabel;
        effectiveProductName = plumbingResolved.productName;
        effectiveSku = plumbingResolved.skuCode;
      } else if (special) {
        unitPriceMinor = special.unitPriceMinor;
        effectiveUnit = special.effectiveUnit;
        effectiveProductName = special.effectiveProductName;
      } else {
        // Match TMT variant if product defines variants
        if (sp.product.variants.length > 0) {
          if (line.variantId) {
            matchedVariant = sp.product.variants.find((v: any) => v.id === line.variantId);
          }
          if (!matchedVariant && line.variantLabel) {
            const targetLabel = line.variantLabel.toLowerCase();
            matchedVariant = sp.product.variants.find((v: any) => v.label.toLowerCase() === targetLabel);
          }
          if (!matchedVariant && line.requestedName) {
            const lowerName = line.requestedName.toLowerCase();
            // Prefer longer labels first so "8mm Lite" matches before "8mm"
            const sortedVariants = [...sp.product.variants].sort((a, b) => b.label.length - a.label.length);
            matchedVariant = sortedVariants.find((v) => lowerName.includes(v.label.toLowerCase()));
          }
          if ((line.variantId || line.variantLabel) && !matchedVariant) {
            throw new HttpError(
              400,
              "VARIANT_NOT_AVAILABLE",
              `Selected variant for "${sp.product.name}" is not available.`
            );
          }
        }

        if (matchedVariant) {
          if (!matchedVariant.isActive) {
            throw new HttpError(
              400,
              "VARIANT_NOT_AVAILABLE",
              `Variant "${matchedVariant.label}" for "${sp.product.name}" is currently unavailable.`
            );
          }
          if (line.quantity < matchedVariant.minOrderQuantity) {
            throw new HttpError(
              400,
              "MIN_ORDER_QUANTITY",
              `Minimum order quantity for "${sp.product.name} (${matchedVariant.label})" is ${matchedVariant.minOrderQuantity}.`
            );
          }
          const prevVar = requiredStockByVariantId.get(matchedVariant.id)?.qty ?? 0;
          const nextVarQty = prevVar + line.quantity;
          if (nextVarQty > matchedVariant.stockQuantity) {
            throw new HttpError(
              400,
              "INSUFFICIENT_STOCK",
              `Insufficient stock for "${sp.product.name} (${matchedVariant.label})". Available: ${matchedVariant.stockQuantity}.`
            );
          }
          requiredStockByVariantId.set(matchedVariant.id, {
            qty: nextVarQty,
            label: `${sp.product.name} (${matchedVariant.label})`,
            available: matchedVariant.stockQuantity
          });

          unitPriceMinor = Math.round(matchedVariant.pricePerBundleInr * 100);
          effectiveUnit = "bundle";
          effectiveProductName = line.requestedName?.includes(matchedVariant.label)
            ? line.requestedName
            : `${sp.product.name} (${matchedVariant.label})`;
        } else {
          if (line.quantity < sp.minOrderQuantity) {
            throw new HttpError(
              400,
              "MIN_ORDER_QUANTITY",
              `Minimum order quantity for "${sp.product.name}" is ${sp.minOrderQuantity}.`
            );
          }
          const nextSpQty = (requiredStockBySpId.get(sp.id) ?? 0) + line.quantity;
          if (nextSpQty > sp.stockQuantity) {
            throw new HttpError(
              400,
              "INSUFFICIENT_STOCK",
              `Insufficient stock for "${sp.product.name}". Available: ${sp.stockQuantity}.`
            );
          }
          requiredStockBySpId.set(sp.id, nextSpQty);

          unitPriceMinor = sp.priceMinor;
          effectiveUnit = sp.product.unit || "piece";
          effectiveProductName = sp.product.name;
        }
      }

      if (unitPriceMinor <= 0) {
        throw new HttpError(400, "INVALID_LISTING_PRICE", `Listing "${sp.product.name}" has an invalid price.`);
      }

      const itemDiscountMinor =
        !plumbingResolved && !special && !matchedVariant
          ? Math.max(0, (sp.discountMinor ?? 0) * line.quantity)
          : 0;

      validatedItems.push({
        id: `item-${Date.now()}-${idx}`,
        storeProductId: sp.id,
        variantId: plumbingResolved
          ? line.plumbingSkuId || line.electricalSkuId || line.paintSkuId
          : special
          ? special.variant.id
          : matchedVariant?.id,
        productName: effectiveProductName,
        sku: effectiveSku,
        unit: effectiveUnit,
        quantity: line.quantity,
        priceMinor: unitPriceMinor,
        taxMinor: 0,
        discountMinor: itemDiscountMinor,
        totalMinor: unitPriceMinor * line.quantity,
        imageUrl: sp.product.images?.[0]?.url || line.imageUrl,
        category: sp.product.category?.name || "Building Material",
        storeId: sp.store.id,
        storeName: sp.store.name,
        sellerId: sp.store.sellerProfile?.sellerId || undefined,
        sellerPhone: sp.store.phone || sp.store.sellerProfile?.user?.mobile || undefined
      });
    }

    // Group validated items by storeId
    const itemsByStore = new Map<string, ValidatedItem[]>();
    for (const item of validatedItems) {
      const group = itemsByStore.get(item.storeId) ?? [];
      group.push(item);
      itemsByStore.set(item.storeId, group);
    }

    const storeEntries = Array.from(itemsByStore.entries());
    const storeSubtotals = storeEntries.map(([, groupItems]) =>
      groupItems.reduce((sum, it) => sum + it.totalMinor, 0)
    );
    const standardDeliverySubtotals = storeEntries.map(([groupStoreId], idx) =>
      (bricksDeliveryMinorByStoreId.get(groupStoreId) ?? 0) > 0 ? 0 : storeSubtotals[idx]
    );
    const standardDeliveryTotalSubtotal = standardDeliverySubtotals.reduce(
      (sum, v) => sum + v,
      0
    );

    // Checkout-wide fee calculation matching CheckoutPage (allocated once across the checkout)
    const checkoutDeliveryFeeMinor =
      standardDeliveryTotalSubtotal > 0
        ? standardDeliveryTotalSubtotal > 500000
          ? 0
          : 25000
        : 0;
    const checkoutProtectFeeMinor = 4900;
    const standardDeliveryAllocations = allocateProportionalFees(
      standardDeliverySubtotals,
      checkoutDeliveryFeeMinor
    );
    const deliveryAllocations = storeEntries.map(([groupStoreId], idx) => {
      const customBricksDelivery = bricksDeliveryMinorByStoreId.get(groupStoreId) ?? 0;
      return customBricksDelivery > 0
        ? customBricksDelivery
        : standardDeliveryAllocations[idx];
    });
    const protectAllocations = allocateProportionalFees(storeSubtotals, checkoutProtectFeeMinor);

    const nowIso = new Date().toISOString();

    const persistCheckoutTransaction = async (includeTrackingMetadata: boolean): Promise<OrderRecord[]> => {
      return prisma.$transaction(async (tx) => {
        // 1. Resolve or create delivery address inside the transaction
        let resolvedAddressId = existingAddressId;
        if (resolvedAddressId) {
          const checkAddr = await tx.address.findFirst({
            where: { id: resolvedAddressId, userId: user.id }
          });
          if (!checkAddr) resolvedAddressId = undefined;
        }
        if (!resolvedAddressId) {
          const createdAddr = await tx.address.create({
            data: {
              userId: user.id,
              label: deliveryAddress!.label || "Home",
              contactName: deliveryAddress!.contactName,
              mobile: deliveryAddress!.mobile,
              line1: deliveryAddress!.line1,
              line2: deliveryAddress!.line2,
              city: deliveryAddress!.city,
              state: deliveryAddress!.state,
              postalCode: deliveryAddress!.postalCode,
              latitude: deliveryAddress!.latitude ?? undefined,
              longitude: deliveryAddress!.longitude ?? undefined
            }
          });
          resolvedAddressId = createdAddr.id;
        }

        // 2. Atomically decrement StoreProduct and ProductVariant stock to prevent overselling
        for (const [spId, qty] of requiredStockBySpId.entries()) {
          const dec = await tx.storeProduct.updateMany({
            where: { id: spId, isActive: true, stockQuantity: { gte: qty } },
            data: { stockQuantity: { decrement: qty } }
          });
          if (dec.count === 0) {
            throw new HttpError(409, "INSUFFICIENT_STOCK", "Stock changed during checkout. Please review your cart.");
          }
          await tx.inventoryMovement.create({
            data: {
              storeProductId: spId,
              type: InventoryMovementType.STOCK_OUT,
              quantity: qty,
              reason: `Checkout ${parentCheckoutId}`
            }
          });
        }

        for (const [variantId, info] of requiredStockByVariantId.entries()) {
          const decVar = await tx.productVariant.updateMany({
            where: { id: variantId, isActive: true, stockQuantity: { gte: info.qty } },
            data: { stockQuantity: { decrement: info.qty } }
          });
          if (decVar.count === 0) {
            throw new HttpError(409, "INSUFFICIENT_STOCK", `Insufficient stock for ${info.label}.`);
          }
        }

        // Decrement variant-level stock inside Bricks/Cement JSON metadata if DB supports product.update
        if (typeof (tx as any).product?.update === "function") {
          for (const [, upd] of bricksStockUpdates.entries()) {
            const nextMeta = decrementBricksMetadataStock(upd.meta, upd.variantQtys);
            try {
              await (tx as any).product.update({
                where: { id: upd.productId },
                data: { tmtMetadata: { _kind: "bricks", ...nextMeta } as any }
              });
            } catch {}
          }
          for (const [, upd] of cementStockUpdates.entries()) {
            const nextMeta = decrementCementMetadataStock(upd.meta, upd.variantQtys);
            try {
              await (tx as any).product.update({
                where: { id: upd.productId },
                data: { tmtMetadata: { _kind: "cement", ...nextMeta } as any }
              });
            } catch {}
          }
        }

        // 3. Create one Order + OrderItems + Payment per store
        const txOrders: OrderRecord[] = [];

        for (let i = 0; i < storeEntries.length; i++) {
          const [groupStoreId, groupItems] = storeEntries[i];
          let orderNumber = generateOrderId();
          while (await tx.order.findUnique({ where: { id: orderNumber }, select: { id: true } })) {
            orderNumber = generateOrderId();
          }

          const first = groupItems[0];
          const cleanItems: OrderItemRecord[] = groupItems.map(
            ({ storeId: _s, storeName: _sn, sellerId: _sel, sellerPhone: _sp, variantId: _vid, ...rest }) => rest
          );

          const subtotalMinor = storeSubtotals[i];
          const taxMinor = 0;
          const discountMinor = cleanItems.reduce((sum, it) => sum + (it.discountMinor ?? 0), 0);
          const deliveryChargeMinor = deliveryAllocations[i];
          const unloadingChargeMinor = unloadingMinorByStoreId.get(groupStoreId) ?? 0;
          const protectFeeMinor = protectAllocations[i];
          const totalMinor = subtotalMinor + deliveryChargeMinor + unloadingChargeMinor + protectFeeMinor;

          const newOrder: OrderRecord = {
            id: orderNumber,
            orderNumber,
            parentCheckoutId,
            customerId: user.id,
            customerName: deliveryAddress!.contactName,
            customerPhone: deliveryAddress!.mobile,
            customerEmail: dbUser.email || user.email,
            storeId: groupStoreId,
            storeName: first.storeName,
            sellerId: first.sellerId,
            sellerPhone: first.sellerPhone,
            addressId: resolvedAddressId,
            deliveryAddress: deliveryAddress!,
            status: "PLACED",
            subtotalMinor,
            taxMinor,
            discountMinor,
            deliveryChargeMinor,
            unloadingChargeMinor,
            protectFeeMinor,
            totalMinor,
            currency: "INR",
            paymentMethod: "COD",
            paymentStatus: "PENDING",
            items: cleanItems,
            gstin: input.gstin,
            notes: input.notes,
            statusHistory: [
              {
                status: "PLACED",
                timestamp: nowIso,
                note: `Order placed via Cash on Delivery. Sent to ${first.storeName} for confirmation.`,
                actor: "Customer"
              }
            ],
            createdAt: nowIso,
            updatedAt: nowIso
          };

          await tx.order.create({
            data: {
              id: newOrder.id,
              parentCheckoutId,
              customerId: user.id,
              storeId: groupStoreId,
              addressId: resolvedAddressId,
              status: OrderStatus.PLACED,
              subtotalMinor: newOrder.subtotalMinor,
              taxMinor: newOrder.taxMinor,
              discountMinor: newOrder.discountMinor,
              deliveryChargeMinor: newOrder.deliveryChargeMinor,
              totalMinor: newOrder.totalMinor,
              ...(includeTrackingMetadata ? { trackingMetadata: buildTrackingMetadata(newOrder) as any } : {}),
              items: {
                create: cleanItems.map((it) => ({
                  storeProductId: it.storeProductId!,
                  productName: it.productName,
                  sku: it.sku || "",
                  unit: it.unit,
                  quantity: it.quantity,
                  priceMinorSnapshot: it.priceMinor,
                  taxMinorSnapshot: 0,
                  discountMinorSnapshot: it.discountMinor ?? 0,
                  totalMinorSnapshot: it.totalMinor
                }))
              },
              payment: {
                create: {
                  provider: PaymentProvider.COD,
                  status: PaymentStatus.PENDING,
                  amountMinor: newOrder.totalMinor,
                  currency: "INR",
                  idempotencyKey: `${parentCheckoutId}-${newOrder.id}`
                }
              }
            }
          });

          txOrders.push(newOrder);
        }

        // 4. Clear cart items only after all orders & payments succeed in the same transaction
        const cart = await tx.cart.findUnique({ where: { userId: user.id }, select: { id: true } });
        if (cart) {
          await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        }

        return txOrders;
      });
    };

    let createdOrders: OrderRecord[];
    try {
      createdOrders = await persistCheckoutTransaction(true);
    } catch (err) {
      if (isMissingColumnError(err, "trackingMetadata")) {
        createdOrders = await persistCheckoutTransaction(false);
      } else {
        throw err;
      }
    }

    for (const [spId, upd] of bricksStockUpdates.entries()) {
      const fb = getFallbackBricksListingById(spId);
      if (fb) {
        const nextMeta = decrementBricksMetadataStock(fb.metadata, upd.variantQtys);
        saveFallbackBricksListing({
          ...fb,
          metadata: nextMeta,
          variants: nextMeta.variants,
          updatedAt: new Date().toISOString()
        });
      }
    }
    for (const [spId, upd] of cementStockUpdates.entries()) {
      const fb = getFallbackCementListingById(spId);
      if (fb) {
        const nextMeta = decrementCementMetadataStock(fb.metadata, upd.variantQtys);
        saveFallbackCementListing({
          ...fb,
          metadata: nextMeta,
          variants: nextMeta.variants,
          updatedAt: new Date().toISOString()
        });
      }
    }

    for (const created of createdOrders) {
      saveOrder(created);
      try {
        await prisma.adminNotification.create({
          data: {
            type: AdminNotificationType.SYSTEM,
            title: `New Material Order: ${created.orderNumber}`,
            body: `${created.customerName} placed order for ${created.items.length} items (Total: ₹${(created.totalMinor / 100).toLocaleString("en-IN")})`,
            metadata: { orderId: created.id, orderNumber: created.orderNumber, storeName: created.storeName } as any
          }
        });
      } catch {}
    }

    const primaryOrder = createdOrders[0];
    return sendCreated(res, {
      order: primaryOrder,
      orders: createdOrders,
      orderNumber: primaryOrder.orderNumber,
      parentCheckoutId,
      message: "Order placed successfully! Thanks for ordering in Etukas."
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/orders
 * Returns the logged-in customer's own placed orders (PostgreSQL first, merged with fallback).
 */
ordersRouter.get("/", async (req, res, next) => {
  try {
    const user = req.user!;
    const userEmailLower = (user.email || "").toLowerCase();

    const orderMap = new Map<string, OrderRecord>();

    // 1. Primary: PostgreSQL
    try {
      const dbOrders = await prisma.order.findMany({
        where: { customerId: user.id },
        include: ORDER_DB_INCLUDE,
        orderBy: { createdAt: "desc" }
      });
      for (const dbOrd of dbOrders) {
        const mapped = mapDbOrderToRecord(dbOrd);
        orderMap.set(mapped.id, mapped);
      }
    } catch {}

    // 2. Fallback: file/memory orders for this customer only (never demo orders, never substring phone match)
    const fileOrders = loadOrders().filter((o) => {
      if (o.customerId === "cust-demo-1" || o.customerId === "cust-demo-2") return false;
      if (o.customerId === user.id) return true;
      if (userEmailLower && (o.customerEmail || "").toLowerCase() === userEmailLower) return true;
      return false;
    });

    for (const ord of fileOrders) {
      if (!orderMap.has(ord.id)) {
        orderMap.set(ord.id, { ...ord, status: normalizeDeliveryStatus(ord.status) });
      }
    }

    const result = Array.from(orderMap.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return sendOk(res, result);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/orders/:id
 * Fetches order details by Order ID for live tracking (authorized customer, owning partner, or admin only).
 */
ordersRouter.get("/:id", async (req, res, next) => {
  try {
    const order = await findOrderById(req.params.id);
    if (!order) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    const allowed = await canUserAccessOrder(order, req.user!);
    if (!allowed) {
      throw new HttpError(403, "FORBIDDEN", "You do not have permission to view this order");
    }
    return sendOk(res, order);
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/v1/orders/:id/tracking
 * Live status update on order — strictly restricted to Admin or the owning Store Partner.
 */
ordersRouter.patch(
  "/:id/tracking",
  requireRole(Role.SELLER, Role.MANUFACTURER, Role.ADMIN),
  async (req, res, next) => {
    try {
      const existing = await findOrderById(req.params.id);
      if (!existing) {
        throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
      }
      const isAdmin = req.user!.roles.includes(Role.ADMIN);
      if (!isAdmin) {
        const canManage = await canPartnerManageOrder(existing, req.user!);
        if (!canManage) {
          throw new HttpError(403, "FORBIDDEN", "You do not have permission to update tracking for this order");
        }
      }
      const updateInput = orderTrackingUpdateSchema.parse(req.body);
      const updated = await updateOrderTracking(
        req.params.id,
        updateInput,
        isAdmin ? "Admin" : "Store Partner",
        { isAdmin }
      );
      if (!updated) {
        throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
      }
      return sendOk(res, updated);
    } catch (error) {
      next(error);
    }
  }
);

export const CANCELLABLE_ORDER_STATUSES = new Set<DeliveryStatus>(["PLACED", "CONFIRMED"]);

export function canCustomerCancelStatus(status: string): boolean {
  return CANCELLABLE_ORDER_STATUSES.has(normalizeDeliveryStatus(status));
}

export async function cancelCustomerOrder(
  id: string,
  user: AuthUser,
  reason: string
): Promise<OrderRecord> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 5) {
    throw new HttpError(400, "CANCELLATION_REASON_REQUIRED", "Please provide a cancellation reason (at least 5 characters).");
  }

  const order = await findOrderById(id);
  if (!order) {
    throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
  }

  const isAdmin = user.roles.includes(Role.ADMIN);
  const isOwner =
    order.customerId === user.id ||
    (Boolean(order.customerEmail) && Boolean(user.email) && order.customerEmail!.toLowerCase() === user.email.toLowerCase());

  if (!isOwner && !isAdmin) {
    throw new HttpError(403, "FORBIDDEN", "You can only cancel your own orders");
  }

  const currentStatus = normalizeDeliveryStatus(order.status);
  if (currentStatus === "CANCELLED") {
    throw new HttpError(409, "ORDER_ALREADY_CANCELLED", "This order has already been cancelled.");
  }
  if (!canCustomerCancelStatus(currentStatus)) {
    throw new HttpError(
      409,
      "CANNOT_CANCEL_AFTER_LOADING",
      "This order can no longer be cancelled because vehicle loading has already started or the order is finalized."
    );
  }

  const nowIso = new Date().toISOString();
  order.status = "CANCELLED";
  order.cancellationReason = cleanReason;
  order.cancelledBy = "Customer";
  order.cancelledAt = nowIso;
  order.statusNote = `Cancelled by customer: ${cleanReason}`;
  if (!Array.isArray(order.statusHistory)) {
    order.statusHistory = [];
  }
  order.statusHistory.push({
    status: "CANCELLED",
    timestamp: nowIso,
    note: `Cancelled by customer: ${cleanReason}`,
    actor: "Customer"
  });
  order.updatedAt = nowIso;

  saveOrder(order);
  await syncOrderTrackingToDb(order, id);
  await deactivateOrderTripSessions(order.id);
  if (order.storeId) {
    void refreshSellerMetricsSnapshot(order.storeId);
  }

  // Notify the fulfilling Partner / Seller with the customer's cancellation reason
  const displayId = order.orderNumber || order.id;
  const notifTitle = `Order Cancelled by Customer (#${displayId})`;
  const notifBody = `${order.customerName} cancelled order #${displayId}. Reason: ${cleanReason}`;

  try {
    let sellerUserId: string | null = null;
    if (order.storeId) {
      const store = await prisma.store.findUnique({
        where: { id: order.storeId },
        select: { sellerProfile: { select: { userId: true } } }
      });
      sellerUserId = store?.sellerProfile?.userId ?? null;
    }
    if (!sellerUserId && order.sellerId) {
      const sp = await prisma.sellerProfile.findFirst({
        where: { sellerId: { equals: order.sellerId, mode: "insensitive" } },
        select: { userId: true }
      });
      sellerUserId = sp?.userId ?? null;
    }
    if (sellerUserId) {
      await prisma.notification.create({
        data: {
          userId: sellerUserId,
          title: notifTitle,
          body: notifBody
        }
      });
    }
  } catch (err) {
    console.warn("[orders] Could not create partner cancellation notification:", err);
  }

  // Notify Admin as well
  try {
    await prisma.adminNotification.create({
      data: {
        type: AdminNotificationType.SYSTEM,
        title: notifTitle,
        body: notifBody,
        metadata: {
          orderId: order.id,
          orderNumber: displayId,
          storeId: order.storeId,
          storeName: order.storeName,
          cancellationReason: cleanReason
        } as any
      }
    });
  } catch {}

  return order;
}

/**
 * POST /api/v1/orders/:id/cancel
 * Customer cancels their own order before vehicle loading with a mandatory reason.
 */
ordersRouter.post("/:id/cancel", async (req, res, next) => {
  try {
    const input = cancelOrderSchema.parse(req.body);
    const cancelled = await cancelCustomerOrder(req.params.id, req.user!, input.reason);
    return sendOk(res, {
      message: "Order cancelled successfully. The store partner has been notified.",
      order: cancelled
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/v1/orders/:id/reviews
 * Customer submits rating & review after the order is delivered
 */
ordersRouter.post("/:id/reviews", async (req, res, next) => {
  try {
    const input = orderReviewSchema.parse(req.body);
    const order = await findOrderById(req.params.id);
    if (!order) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }

    if (order.customerId && req.user?.id && order.customerId !== req.user.id && !req.user.roles?.includes("ADMIN")) {
      throw new HttpError(403, "FORBIDDEN", "You can only submit reviews for your own orders");
    }

    if (order.status !== "DELIVERED") {
      throw new HttpError(400, "ORDER_NOT_DELIVERED", "Reviews can only be submitted after the product is delivered.");
    }

    const reviewRecord = {
      rating: input.rating,
      comment: input.comment || undefined,
      createdAt: new Date().toISOString()
    };

    order.review = reviewRecord;
    order.updatedAt = new Date().toISOString();

    if (!Array.isArray(order.statusHistory)) {
      order.statusHistory = [];
    }
    order.statusHistory.push({
      status: "DELIVERED",
      timestamp: new Date().toISOString(),
      note: `Customer submitted ${input.rating}★ review: "${input.comment || "Delivered successfully"}"`,
      actor: "Customer"
    });

    saveOrder(order);
    await syncOrderTrackingToDb(order, req.params.id);

    try {
      if (req.user?.id) {
        await prisma.review.upsert({
          where: {
            userId_orderId: {
              userId: req.user.id,
              orderId: order.id
            }
          },
          update: {
            rating: input.rating,
            comment: input.comment || null
          },
          create: {
            userId: req.user.id,
            orderId: order.id,
            rating: input.rating,
            comment: input.comment || null
          }
        });
        if (order.storeId) {
          void refreshSellerMetricsSnapshot(order.storeId);
        }
      }
    } catch (dbErr) {
      console.warn("[orders] Could not sync review to Prisma DB:", dbErr);
    }

    return sendCreated(res, {
      message: "Review submitted successfully! Thank you for your feedback.",
      review: reviewRecord,
      order
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/v1/orders/:id/reviews
 * Returns review for an order if submitted
 */
ordersRouter.get("/:id/reviews", async (req, res, next) => {
  try {
    const order = await findOrderById(req.params.id);
    if (!order) {
      throw new HttpError(404, "ORDER_NOT_FOUND", "Order not found");
    }
    const allowed = await canUserAccessOrder(order, req.user!);
    if (!allowed) {
      throw new HttpError(403, "FORBIDDEN", "You do not have permission to view this order review");
    }
    return sendOk(res, order.review || null);
  } catch (error) {
    next(error);
  }
});
