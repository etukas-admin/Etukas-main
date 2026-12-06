import type { AdBannerImage, AdminSeller, OrderRecord, SellerEnquiry } from "../../services/api";
import { isOrderTrackingTerminal } from "../checkout/DeliveryStepsTracker";

export type AdminSellerStatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export type AdminOverviewMetrics = {
  totalPartners: number;
  approvedPartners: number;
  pendingPartners: number;
  rejectedPartners: number;
  totalOrders: number;
  activeDeliveries: number;
  deliveredOrders: number;
  totalRevenueMinor: number;
  openChatCount: number;
  enquiriesCount: number;
};

export function normalizeAdminOrderStatus(status?: string | null): string {
  const normalized = String(status || "").trim().toUpperCase();
  if (normalized === "ACCEPTED") return "CONFIRMED";
  if (normalized === "PREPARING") return "LOADING_VEHICLE";
  if (normalized === "DISPATCHED") return "ASSIGNED_DRIVER";
  return normalized || "PLACED";
}

export function computeAdminOverviewMetrics(
  sellers: readonly AdminSeller[],
  orders: readonly OrderRecord[],
  openChatCount: number,
  enquiriesCount: number
): AdminOverviewMetrics {
  let approvedPartners = 0;
  let pendingPartners = 0;
  let rejectedPartners = 0;

  for (const seller of sellers) {
    if (seller.verificationStatus === "APPROVED") approvedPartners += 1;
    else if (seller.verificationStatus === "REJECTED") rejectedPartners += 1;
    else pendingPartners += 1;
  }

  let activeDeliveries = 0;
  let deliveredOrders = 0;
  let totalRevenueMinor = 0;

  for (const order of orders) {
    const status = normalizeAdminOrderStatus(order.status);
    if (!isOrderTrackingTerminal(status)) {
      activeDeliveries += 1;
    }
    if (status === "DELIVERED") {
      deliveredOrders += 1;
    }
    if (status !== "REJECTED" && status !== "CANCELLED") {
      totalRevenueMinor += order.totalMinor || 0;
    }
  }

  return {
    totalPartners: sellers.length,
    approvedPartners,
    pendingPartners,
    rejectedPartners,
    totalOrders: orders.length,
    activeDeliveries,
    deliveredOrders,
    totalRevenueMinor,
    openChatCount,
    enquiriesCount
  };
}

export function filterAdminSellers(
  sellers: readonly AdminSeller[],
  search: string,
  statusFilter: AdminSellerStatusFilter = "ALL"
): AdminSeller[] {
  const term = search.trim().toLowerCase();

  return sellers.filter((seller) => {
    if (statusFilter !== "ALL" && seller.verificationStatus !== statusFilter) {
      return false;
    }
    if (!term) {
      return true;
    }

    const haystack = [
      seller.businessName,
      seller.contactPerson,
      seller.businessType,
      seller.sellerId,
      seller.gstin,
      seller.user?.name,
      seller.user?.email,
      seller.user?.mobile,
      ...seller.stores.flatMap((store) => [
        store.name,
        store.city,
        store.state,
        store.postalCode,
        store.phone
      ])
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(term);
  });
}

export function filterAdminOrders(
  orders: readonly OrderRecord[],
  search: string,
  statusFilter = "ALL"
): OrderRecord[] {
  const term = search.trim().toLowerCase();
  const normalizedFilter = statusFilter === "ALL" ? "ALL" : normalizeAdminOrderStatus(statusFilter);

  return orders.filter((order) => {
    const orderStatus = normalizeAdminOrderStatus(order.status);
    if (normalizedFilter !== "ALL" && orderStatus !== normalizedFilter) {
      return false;
    }
    if (!term) {
      return true;
    }

    const haystack = [
      order.id,
      order.orderNumber,
      order.customerName,
      order.customerPhone,
      order.storeName,
      order.sellerId,
      order.vehicleNumber,
      order.driverName,
      order.deliveryAddress?.city,
      order.deliveryAddress?.line1
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(term);
  });
}

export function validateOrderTrackingForm(input: {
  status: string;
  vehicleNumber: string;
  driverName: string;
  driverPhone: string;
  rejectionReason: string;
}): string | null {
  const status = normalizeAdminOrderStatus(input.status);

  if (
    (status === "LOADING_VEHICLE" || status === "ASSIGNED_DRIVER") &&
    !input.vehicleNumber.trim()
  ) {
    return "Please enter the vehicle number.";
  }

  if (status === "ASSIGNED_DRIVER") {
    if (!input.driverName.trim() || !input.driverPhone.trim()) {
      return "Please enter driver name and contact number.";
    }
    const digits = input.driverPhone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) {
      return "Please enter a valid 10-digit driver phone number.";
    }
  }

  if (status === "REJECTED" && !input.rejectionReason.trim()) {
    return "Please provide a rejection reason.";
  }

  return null;
}

export function filterAdminAdBanners(
  banners: readonly AdBannerImage[],
  sectionFilter: "ALL" | 1 | 2 | 3,
  currentOnly: boolean
): AdBannerImage[] {
  return banners.filter((banner) => {
    if (sectionFilter !== "ALL" && banner.section !== sectionFilter) {
      return false;
    }
    if (currentOnly && !banner.isCurrent) {
      return false;
    }
    return true;
  });
}

export function filterAdminEnquiries(
  enquiries: readonly SellerEnquiry[],
  search: string
): SellerEnquiry[] {
  const term = search.trim().toLowerCase();
  if (!term) {
    return [...enquiries];
  }
  return enquiries.filter((enquiry) =>
    [
      enquiry.businessName,
      enquiry.contactPerson,
      enquiry.email,
      enquiry.mobile,
      enquiry.city,
      enquiry.state,
      enquiry.status
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(term)
  );
}

export function formatChatTimestamp(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const timeStr = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isSameDay) {
    return timeStr;
  }
  const dateStr = date.toLocaleDateString([], { day: "numeric", month: "short" });
  return `${dateStr}, ${timeStr}`;
}
