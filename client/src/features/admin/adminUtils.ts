import {
  AD_BANNER_MAX_BYTES,
  AD_BANNER_PAGES,
  AD_BANNER_RECOMMENDED_WIDTH,
  DEFAULT_AD_BANNER_PAGE_KEY,
  getAdBannerPageConfig,
  type AdBannerPageConfig,
  type AdBannerPageKey,
  type AdBannerSectionDefinition,
  type AdBannerSectionId
} from "@etukas/shared";
import type {
  AdminAdBannerImage,
  AdminAnalyticsResponse,
  AdminCustomerRecord,
  AdminSeller,
  OrderRecord,
  SellerEnquiry
} from "../../services/api";
import { formatDeliveryStatusLabel, isOrderTrackingTerminal } from "../checkout/DeliveryStepsTracker";

export type AdminSellerStatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";
export type AdminPartnerCategoryFilter = "ALL" | "SELLERS" | "TECHNICIANS" | "MACHINERY";
export type AdminCustomerFilter = "ALL" | "NEW_7D" | "WITH_LOCATION" | "WITH_ORDERS";
export const PARTNERS_PAGE_SIZE = 20;
export const ORDERS_PAGE_SIZE = 20;
export const CUSTOMERS_PAGE_SIZE = 20;

const MACHINERY_KEYWORDS = [
  "jcb",
  "borewell",
  "rmc",
  "crane",
  "roller",
  "tractor",
  "excavator",
  "machinery",
  "earthmover",
  "mixer",
  "tipper",
  "lorry",
  "equipment"
];

export function classifyAdminPartnerCategory(
  seller: AdminSeller
): Exclude<AdminPartnerCategoryFilter, "ALL"> {
  const businessType = String(seller.businessType || "").trim().toUpperCase();
  const sellerId = String(seller.sellerId || "").trim().toUpperCase();

  if (
    businessType.includes("MACHINERY") ||
    businessType.includes("EQUIPMENT") ||
    businessType.includes("VEHICLE") ||
    businessType.includes("RENTAL") ||
    sellerId.startsWith("MACH") ||
    sellerId.startsWith("EQUIP") ||
    sellerId.startsWith("VEH")
  ) {
    return "MACHINERY";
  }

  const nameHaystack = [
    seller.businessName,
    seller.contactPerson,
    ...(seller.stores || []).map((s) => s.name)
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (
    businessType.includes("TECHNICIAN") ||
    businessType.includes("PROFESSIONAL") ||
    businessType.includes("SERVICE") ||
    sellerId.startsWith("TECH")
  ) {
    return "TECHNICIANS";
  }

  if (MACHINERY_KEYWORDS.some((kw) => nameHaystack.includes(kw))) {
    return "MACHINERY";
  }

  return "SELLERS";
}

export function getPartnerCategoryLabel(
  category: Exclude<AdminPartnerCategoryFilter, "ALL">
): string {
  switch (category) {
    case "TECHNICIANS":
      return "Technician / Professional";
    case "MACHINERY":
      return "Machinery / Vehicle";
    case "SELLERS":
    default:
      return "Seller";
  }
}

export function sortAdminSellersByLatest(sellers: readonly AdminSeller[]): AdminSeller[] {
  return [...sellers].sort((a, b) => {
    const aActive = a.verificationStatus === "APPROVED" || (a.stores || []).some((s) => s.isActive);
    const bActive = b.verificationStatus === "APPROVED" || (b.stores || []).some((s) => s.isActive);
    if (aActive !== bActive) {
      return aActive ? -1 : 1;
    }
    const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (Number.isFinite(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return a.id.localeCompare(b.id);
  });
}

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
  totalCustomers: number;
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
  enquiriesCount: number,
  customersCount = 0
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
    enquiriesCount,
    totalCustomers: customersCount
  };
}

export function filterAdminSellers(
  sellers: readonly AdminSeller[],
  search: string,
  statusFilter: AdminSellerStatusFilter = "ALL",
  categoryFilter: AdminPartnerCategoryFilter = "ALL"
): AdminSeller[] {
  const term = search.trim().toLowerCase();

  const filtered = sellers.filter((seller) => {
    if (statusFilter !== "ALL" && seller.verificationStatus !== statusFilter) {
      return false;
    }
    if (categoryFilter !== "ALL" && classifyAdminPartnerCategory(seller) !== categoryFilter) {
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
      ...(seller.stores || []).flatMap((store) => [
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

  return sortAdminSellersByLatest(filtered);
}

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): {
  pageItems: T[];
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
} {
  const safeSize = Math.max(1, Math.trunc(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const currentPage = Math.min(totalPages, Math.max(1, Math.trunc(page || 1)));
  const zeroStart = (currentPage - 1) * safeSize;
  const pageItems = items.slice(zeroStart, zeroStart + safeSize);

  return {
    pageItems,
    currentPage,
    totalPages,
    startIndex: totalItems === 0 ? 0 : zeroStart + 1,
    endIndex: totalItems === 0 ? 0 : zeroStart + pageItems.length,
    totalItems
  };
}

export function buildPartnersExportData(sellers: readonly AdminSeller[]): {
  headers: string[];
  rows: (string | number)[][];
} {
  const headers = [
    "Partner ID",
    "Business Name",
    "Contact Person",
    "Category",
    "Business Type",
    "Verification Status",
    "Email",
    "Mobile",
    "GSTIN",
    "Total Stores",
    "Active Stores",
    "Primary City",
    "State",
    "Postal Code",
    "Primary Address",
    "Coordinates",
    "Rejection Reason",
    "Registered Date"
  ];

  const rows = sellers.map((seller) => {
    const stores = seller.stores || [];
    const primaryStore = stores[0];
    const activeStores = stores.filter((s) => s.isActive).length;
    const category = getPartnerCategoryLabel(classifyAdminPartnerCategory(seller));
    const coords =
      primaryStore?.latitude != null && primaryStore?.longitude != null
        ? `${primaryStore.latitude}, ${primaryStore.longitude}`
        : "";

    return [
      seller.sellerId || seller.id,
      seller.businessName || "",
      seller.contactPerson || "",
      category,
      seller.businessType || "",
      seller.verificationStatus,
      seller.user?.email || "",
      seller.user?.mobile || "",
      seller.gstin || "",
      stores.length,
      activeStores,
      primaryStore?.city || "",
      primaryStore?.state || "",
      primaryStore?.postalCode || "",
      primaryStore?.addressLine1 || "",
      coords,
      seller.rejectionReason || "",
      seller.createdAt ? new Date(seller.createdAt).toLocaleDateString("en-IN") : ""
    ];
  });

  return { headers, rows };
}

export function sortAdminOrdersByLatestActive(orders: readonly OrderRecord[]): OrderRecord[] {
  return [...orders].sort((a, b) => {
    const aActive = isOrderTrackingTerminal(a.status) ? 1 : 0;
    const bActive = isOrderTrackingTerminal(b.status) ? 1 : 0;
    if (aActive !== bActive) {
      return aActive - bActive;
    }
    const timeA = Date.parse(a.createdAt || "") || 0;
    const timeB = Date.parse(b.createdAt || "") || 0;
    return timeB - timeA;
  });
}

export function filterAdminOrders(
  orders: readonly OrderRecord[],
  search: string,
  statusFilter = "ALL"
): OrderRecord[] {
  const term = search.trim().toLowerCase();
  const normalizedFilter = statusFilter === "ALL" ? "ALL" : normalizeAdminOrderStatus(statusFilter);

  const filtered = orders.filter((order) => {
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

  return sortAdminOrdersByLatestActive(filtered);
}

export function buildOrdersExportData(orders: readonly OrderRecord[]): {
  headers: string[];
  rows: (string | number)[][];
} {
  const headers = [
    "Order ID",
    "Order Date",
    "Customer Name",
    "Customer Phone",
    "Delivery Address",
    "City",
    "Partner Store",
    "Partner ID",
    "Items",
    "Item Count",
    "Total (INR)",
    "Payment Method",
    "Payment Status",
    "Delivery Status",
    "Vehicle Number",
    "Driver Name",
    "Driver Phone",
    "Rejection / Cancellation Reason"
  ];

  const rows = orders.map((order) => {
    const addr = order.deliveryAddress;
    const fullAddress = addr
      ? [addr.line1, addr.line2, addr.city, addr.state, addr.postalCode].filter(Boolean).join(", ")
      : "";
    const items = Array.isArray(order.items) ? order.items : [];
    const itemsSummary = items
      .map((item) => `${item.productName} (${item.quantity} ${item.unit || ""})`.trim())
      .join("; ");
    const itemCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const totalInr = Number(((order.totalMinor ?? 0) / 100).toFixed(2));
    const reason = order.rejectionReason || order.cancellationReason || "";

    return [
      order.orderNumber || order.id,
      order.createdAt ? order.createdAt.slice(0, 10) : "",
      order.customerName || "",
      order.customerPhone || addr?.mobile || "",
      fullAddress,
      addr?.city || "",
      order.storeName || "",
      order.sellerId || "",
      itemsSummary,
      itemCount,
      totalInr,
      order.paymentMethod || "",
      order.paymentStatus || "",
      formatDeliveryStatusLabel(normalizeAdminOrderStatus(order.status)),
      order.vehicleNumber || "",
      order.driverName || "",
      order.driverPhone || "",
      reason
    ];
  });

  return { headers, rows };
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
  banners: readonly AdminAdBannerImage[],
  sectionFilter: "ALL" | AdBannerSectionId,
  currentOnly: boolean,
  pageFilter: "ALL" | AdBannerPageKey = "ALL"
): AdminAdBannerImage[] {
  return banners.filter((banner) => {
    const pageKey = banner.pageKey ?? DEFAULT_AD_BANNER_PAGE_KEY;
    if (pageFilter !== "ALL" && pageKey !== pageFilter) {
      return false;
    }
    if (sectionFilter !== "ALL" && banner.section !== sectionFilter) {
      return false;
    }
    if (currentOnly && !banner.isCurrent) {
      return false;
    }
    return true;
  });
}

export type AdminBannerSectionGroup = {
  section: AdBannerSectionDefinition;
  banners: AdminAdBannerImage[];
};

export type AdminBannerPageGroup = {
  page: AdBannerPageConfig;
  sections: AdminBannerSectionGroup[];
};

/**
 * Organizes uploaded ad banners into the hierarchical Admin tree:
 * Page Banners -> Section (e.g. Top Side Banners) -> Banner 1..N (sorted live-first).
 */
export function groupAdminAdBannersByPageAndSection(
  banners: readonly AdminAdBannerImage[]
): AdminBannerPageGroup[] {
  const byPage = new Map<AdBannerPageKey, Map<number, AdminAdBannerImage[]>>();

  for (const banner of banners) {
    const pageKey = getAdBannerPageConfig(banner.pageKey).key;
    let sectionsMap = byPage.get(pageKey);
    if (!sectionsMap) {
      sectionsMap = new Map<number, AdminAdBannerImage[]>();
      byPage.set(pageKey, sectionsMap);
    }
    const list = sectionsMap.get(banner.section) ?? [];
    list.push(banner);
    sectionsMap.set(banner.section, list);
  }

  const groups: AdminBannerPageGroup[] = [];

  for (const page of AD_BANNER_PAGES) {
    const sectionsMap = byPage.get(page.key);
    if (!sectionsMap || sectionsMap.size === 0) {
      continue;
    }

    const sectionGroups: AdminBannerSectionGroup[] = [];
    for (const sectionDef of page.sections) {
      const items = sectionsMap.get(sectionDef.id);
      if (!items || items.length === 0) continue;
      const sorted = [...items].sort((a, b) => {
        if (a.bannerNumber !== b.bannerNumber) {
          return a.bannerNumber - b.bannerNumber;
        }
        if (a.isCurrent !== b.isCurrent) {
          return a.isCurrent ? -1 : 1;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
      sectionGroups.push({ section: sectionDef, banners: sorted });
    }

    if (sectionGroups.length > 0) {
      groups.push({ page, sections: sectionGroups });
    }
  }

  return groups;
}

export const MAX_SOURCE_BANNER_BYTES = 10 * 1024 * 1024;

export type ConvertedBannerImage = {
  file: File;
  originalBytes: number;
  convertedBytes: number;
  originalType: string;
  width: number;
  height: number;
  converted: boolean;
};

/**
 * Scales banner dimensions proportionally down to `maxWidth` without upscaling small images.
 */
export function computeScaledBannerDimensions(
  width: number,
  height: number,
  maxWidth: number = AD_BANNER_RECOMMENDED_WIDTH
): { width: number; height: number } {
  const safeWidth = Number.isFinite(width) && width > 0 ? Math.round(width) : 1;
  const safeHeight = Number.isFinite(height) && height > 0 ? Math.round(height) : 1;
  const safeMaxWidth =
    Number.isFinite(maxWidth) && maxWidth > 0 ? Math.round(maxWidth) : AD_BANNER_RECOMMENDED_WIDTH;

  if (safeWidth <= safeMaxWidth) {
    return { width: safeWidth, height: safeHeight };
  }
  return {
    width: safeMaxWidth,
    height: Math.max(1, Math.round((safeHeight * safeMaxWidth) / safeWidth))
  };
}

export function formatFileSizeKb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 KB";
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function replaceExtensionWithWebp(filename: string): string {
  const trimmed = filename.trim() || "banner";
  const dotIndex = trimmed.lastIndexOf(".");
  const base = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
  return `${base}.webp`;
}

function loadImageDimensionsAndElement(file: File): Promise<{
  image: HTMLImageElement;
  cleanup: () => void;
}> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ image: img, cleanup: () => URL.revokeObjectURL(objectUrl) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode the selected image."));
    };
    img.src = objectUrl;
  });
}

function renderCanvasToWebpBlob(
  image: HTMLImageElement,
  width: number,
  height: number,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      resolve(null);
      return;
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, width, height);
    canvas.toBlob((blob) => resolve(blob), "image/webp", quality);
  });
}

/**
 * Optimizes an uploaded banner image in the browser to WebP (`<= maxBytes`), scaling oversized
 * artwork (e.g. 3198×1560) proportionally down to `maxWidth` (1600px) while keeping crisp quality.
 */
export async function convertBannerFileToWebP(
  file: File,
  options?: { maxWidth?: number; maxBytes?: number }
): Promise<ConvertedBannerImage> {
  const maxWidth = options?.maxWidth ?? AD_BANNER_RECOMMENDED_WIDTH;
  const maxBytes = options?.maxBytes ?? AD_BANNER_MAX_BYTES;
  const { image, cleanup } = await loadImageDimensionsAndElement(file);

  try {
    const naturalWidth = image.naturalWidth || maxWidth;
    const naturalHeight = image.naturalHeight || Math.round(maxWidth / 2);

    if (file.type === "image/webp" && file.size <= maxBytes && naturalWidth <= maxWidth) {
      return {
        file,
        originalBytes: file.size,
        convertedBytes: file.size,
        originalType: file.type,
        width: naturalWidth,
        height: naturalHeight,
        converted: false
      };
    }

    const scaled = computeScaledBannerDimensions(naturalWidth, naturalHeight, maxWidth);
    const passes: Array<{ width: number; height: number; qualities: number[] }> = [
      { width: scaled.width, height: scaled.height, qualities: [0.86, 0.78, 0.7, 0.6, 0.5] },
      {
        width: Math.max(1, Math.round(scaled.width * 0.8)),
        height: Math.max(1, Math.round(scaled.height * 0.8)),
        qualities: [0.72, 0.58]
      }
    ];

    let browserSupportsWebp = true;
    for (const pass of passes) {
      for (const quality of pass.qualities) {
        const blob = await renderCanvasToWebpBlob(image, pass.width, pass.height, quality);
        if (!blob || blob.type !== "image/webp") {
          browserSupportsWebp = false;
          break;
        }
        if (blob.size <= maxBytes) {
          const webpFile = new File([blob], replaceExtensionWithWebp(file.name), {
            type: "image/webp",
            lastModified: Date.now()
          });
          return {
            file: webpFile,
            originalBytes: file.size,
            convertedBytes: webpFile.size,
            originalType: file.type,
            width: pass.width,
            height: pass.height,
            converted: true
          };
        }
      }
      if (!browserSupportsWebp) break;
    }

    if (!browserSupportsWebp && file.size <= maxBytes) {
      return {
        file,
        originalBytes: file.size,
        convertedBytes: file.size,
        originalType: file.type,
        width: naturalWidth,
        height: naturalHeight,
        converted: false
      };
    }

    throw new Error(
      `Could not optimize this image under ${Math.round(maxBytes / 1024)} KB. Please export a smaller WebP or JPEG.`
    );
  } finally {
    cleanup();
  }
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      const delimiter = result.indexOf(",");
      if (delimiter < 0) reject(new Error("Could not read the selected image."));
      else resolve(result.slice(delimiter + 1));
    };
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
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

export function formatDurationHuman(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return "0s";
  }
  const rounded = Math.round(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
}

export function formatCustomerLocationLabel(location: AdminCustomerRecord["location"]): string {
  const parts = [location.city, location.state].filter(Boolean);
  if (parts.length > 0) {
    return location.postalCode ? `${parts.join(", ")} - ${location.postalCode}` : parts.join(", ");
  }
  if (location.label) {
    return location.label;
  }
  if (location.postalCode) {
    return `PIN ${location.postalCode}`;
  }
  return "Location not shared";
}

export function filterAdminCustomers(
  customers: readonly AdminCustomerRecord[],
  search: string,
  filter: AdminCustomerFilter = "ALL",
  now = new Date()
): AdminCustomerRecord[] {
  const term = search.trim().toLowerCase();
  const sevenDaysAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

  return customers.filter((customer) => {
    if (filter === "NEW_7D") {
      const joinedMs = Date.parse(customer.joinedAt);
      if (!Number.isFinite(joinedMs) || joinedMs < sevenDaysAgoMs) {
        return false;
      }
    } else if (filter === "WITH_LOCATION") {
      const loc = customer.location;
      if (!loc.city && !loc.state && !loc.label && !loc.postalCode) {
        return false;
      }
    } else if (filter === "WITH_ORDERS" && customer.ordersCount <= 0) {
      return false;
    }

    if (!term) {
      return true;
    }

    const haystack = [
      customer.name,
      customer.mobile,
      customer.email,
      customer.location.city,
      customer.location.district,
      customer.location.state,
      customer.location.postalCode,
      customer.location.label,
      customer.lastBrowsedCategory
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(term);
  });
}

export function buildCustomersExportData(customers: readonly AdminCustomerRecord[]): {
  headers: string[];
  rows: (string | number)[][];
} {
  const headers = [
    "Customer ID",
    "Full Name",
    "Mobile Number",
    "Email Address",
    "City",
    "State",
    "Postal Code",
    "Location Label",
    "Location Source",
    "Coordinates",
    "Saved Addresses",
    "Total Site Visits",
    "Total Time Spent (s)",
    "Total Time Spent",
    "Last Browsed Category",
    "Orders Count",
    "Total Spend (INR)",
    "Joined Date",
    "Last Active"
  ];

  const rows = customers.map((customer) => {
    const coords =
      customer.location.latitude !== null && customer.location.longitude !== null
        ? `${customer.location.latitude}, ${customer.location.longitude}`
        : "";

    return [
      customer.id,
      customer.name,
      customer.mobile,
      customer.email,
      customer.location.city || "",
      customer.location.state || "",
      customer.location.postalCode || "",
      customer.location.label || "",
      customer.location.source,
      coords,
      customer.savedAddressesCount,
      customer.visitsCount,
      customer.totalTimeSpentSeconds,
      formatDurationHuman(customer.totalTimeSpentSeconds),
      customer.lastBrowsedCategory || "",
      customer.ordersCount,
      Number((customer.totalSpendMinor / 100).toFixed(2)),
      customer.joinedAt ? customer.joinedAt.slice(0, 10) : "",
      customer.lastActiveAt ? customer.lastActiveAt.slice(0, 16).replace("T", " ") : ""
    ];
  });

  return { headers, rows };
}

export function buildAnalyticsPitchExportData(analytics: AdminAnalyticsResponse): {
  headers: string[];
  rows: (string | number)[][];
} {
  const headers = [
    "Section",
    "Metric / Segment",
    "Visits / Count",
    "Unique Visitors",
    "Page Views",
    "Avg Time Spent",
    "Total Engagement Time",
    "Audience Share (%)"
  ];

  const rows: (string | number)[][] = [
    [
      "Executive Summary",
      `Range (${analytics.range.toUpperCase()})`,
      analytics.summary.totalVisits,
      analytics.summary.uniqueVisitors,
      analytics.summary.totalPageViews,
      formatDurationHuman(analytics.summary.avgTimeSpentSeconds),
      formatDurationHuman(analytics.summary.totalTimeSpentSeconds),
      100
    ],
    [
      "Customer Acquisition",
      "Registered Customers in Range",
      analytics.summary.customerSignupsInRange,
      analytics.summary.totalRegisteredCustomers,
      analytics.summary.avgPagesPerVisit,
      `${analytics.summary.signupConversionPct}% conversion`,
      `${analytics.summary.returningVisitors} returning visitors`,
      analytics.summary.signupConversionPct
    ]
  ];

  for (const cat of analytics.categoryBreakdown) {
    rows.push([
      "Brand Category Demand",
      cat.categoryLabel,
      cat.visits,
      cat.uniqueVisitors,
      cat.pageViews,
      formatDurationHuman(cat.avgTimeSeconds),
      formatDurationHuman(cat.totalTimeSeconds),
      cat.sharePct
    ]);
  }

  for (const loc of analytics.topLocations) {
    rows.push([
      "Regional Audience",
      loc.state ? `${loc.city}, ${loc.state}` : loc.city,
      loc.visits,
      loc.uniqueVisitors,
      "-",
      formatDurationHuman(loc.avgTimeSeconds),
      "-",
      loc.sharePct
    ]);
  }

  for (const dev of analytics.deviceBreakdown) {
    rows.push([
      "Device Split",
      dev.deviceType.toUpperCase(),
      dev.visits,
      "-",
      "-",
      formatDurationHuman(dev.avgTimeSeconds),
      "-",
      dev.sharePct
    ]);
  }

  return { headers, rows };
}
