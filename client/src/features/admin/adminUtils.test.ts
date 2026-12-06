import { describe, expect, it } from "vitest";
import type { AdBannerImage, AdminSeller, OrderRecord } from "../../services/api";
import {
  computeAdminOverviewMetrics,
  filterAdminAdBanners,
  filterAdminOrders,
  filterAdminSellers,
  formatChatTimestamp,
  normalizeAdminOrderStatus,
  validateOrderTrackingForm
} from "./adminUtils";

function makeSeller(overrides: Partial<AdminSeller> & Pick<AdminSeller, "id">): AdminSeller {
  return {
    sellerId: "ETPARTNER001",
    contactPerson: "Ramesh Kumar",
    businessName: "Sri Sai Traders",
    businessType: "SELLER",
    gstin: "37ABCDE1234F1Z5",
    verificationStatus: "PENDING",
    rejectionReason: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    user: { name: "Ramesh Kumar", email: "ramesh@example.com", mobile: "9876543210" },
    stores: [
      {
        id: "store-1",
        name: "Sri Sai Traders",
        phone: "9876543210",
        addressLine1: "Main Road",
        city: "Kakinada",
        state: "Andhra Pradesh",
        postalCode: "533001",
        isActive: true
      }
    ],
    ...overrides
  };
}

function makeOrder(overrides: Partial<OrderRecord> & Pick<OrderRecord, "id" | "status">): OrderRecord {
  return {
    orderNumber: overrides.id.toUpperCase(),
    parentCheckoutId: "chk-1",
    customerId: "cust-1",
    customerName: "Suresh",
    customerPhone: "9123456789",
    storeId: "store-1",
    storeName: "Sri Sai Traders",
    sellerId: "ETPARTNER001",
    deliveryAddress: {
      contactName: "Suresh",
      mobile: "9123456789",
      line1: "Plot 12",
      city: "Kakinada",
      state: "Andhra Pradesh",
      postalCode: "533001"
    },
    subtotalMinor: 100000,
    taxMinor: 18000,
    discountMinor: 0,
    deliveryChargeMinor: 5000,
    protectFeeMinor: 0,
    totalMinor: 123000,
    currency: "INR",
    paymentMethod: "COD",
    paymentStatus: "PENDING",
    items: [],
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides
  } as OrderRecord;
}

describe("adminUtils", () => {
  it("computes overview metrics excluding cancelled/delivered/rejected from activeDeliveries", () => {
    const sellers = [
      makeSeller({ id: "s1", verificationStatus: "APPROVED" }),
      makeSeller({ id: "s2", verificationStatus: "PENDING" }),
      makeSeller({ id: "s3", verificationStatus: "REJECTED" })
    ];
    const orders = [
      makeOrder({ id: "o1", status: "PLACED", totalMinor: 10000 }),
      makeOrder({ id: "o2", status: "ASSIGNED_DRIVER", totalMinor: 20000 }),
      makeOrder({ id: "o3", status: "DELIVERED", totalMinor: 30000 }),
      makeOrder({ id: "o4", status: "CANCELLED", totalMinor: 40000 }),
      makeOrder({ id: "o5", status: "REJECTED", totalMinor: 50000 })
    ];

    const metrics = computeAdminOverviewMetrics(sellers, orders, 4, 7);
    expect(metrics.totalPartners).toBe(3);
    expect(metrics.approvedPartners).toBe(1);
    expect(metrics.pendingPartners).toBe(1);
    expect(metrics.rejectedPartners).toBe(1);
    expect(metrics.totalOrders).toBe(5);
    expect(metrics.activeDeliveries).toBe(2);
    expect(metrics.deliveredOrders).toBe(1);
    expect(metrics.totalRevenueMinor).toBe(60000);
    expect(metrics.openChatCount).toBe(4);
    expect(metrics.enquiriesCount).toBe(7);
  });

  it("filters partners by status and search across sellerId, GSTIN, mobile, and city", () => {
    const sellers = [
      makeSeller({ id: "s1", sellerId: "ETP101", verificationStatus: "APPROVED" }),
      makeSeller({
        id: "s2",
        sellerId: "ETP202",
        gstin: "36XYZAB9999K1Z2",
        verificationStatus: "PENDING",
        user: { name: "Kiran", email: "kiran@example.com", mobile: "9988776655" },
        stores: [
          {
            id: "st2",
            name: "Kiran Steels",
            phone: "9988776655",
            addressLine1: "Road 4",
            city: "Hyderabad",
            state: "Telangana",
            postalCode: "500081",
            isActive: false
          }
        ]
      })
    ];

    expect(filterAdminSellers(sellers, "", "PENDING")).toHaveLength(1);
    expect(filterAdminSellers(sellers, "ETP202", "ALL")).toHaveLength(1);
    expect(filterAdminSellers(sellers, "36XYZAB", "ALL")).toHaveLength(1);
    expect(filterAdminSellers(sellers, "9988776655", "ALL")).toHaveLength(1);
    expect(filterAdminSellers(sellers, "Hyderabad", "APPROVED")).toHaveLength(0);
  });

  it("normalizes legacy order statuses and validates tracking transitions", () => {
    expect(normalizeAdminOrderStatus("ACCEPTED")).toBe("CONFIRMED");
    expect(normalizeAdminOrderStatus("PREPARING")).toBe("LOADING_VEHICLE");
    expect(normalizeAdminOrderStatus("DISPATCHED")).toBe("ASSIGNED_DRIVER");

    const orders = [
      makeOrder({ id: "o1", status: "ACCEPTED" as OrderRecord["status"] }),
      makeOrder({ id: "o2", status: "DELIVERED" })
    ];
    expect(filterAdminOrders(orders, "", "CONFIRMED")).toHaveLength(1);

    expect(
      validateOrderTrackingForm({
        status: "LOADING_VEHICLE",
        vehicleNumber: "",
        driverName: "",
        driverPhone: "",
        rejectionReason: ""
      })
    ).toBe("Please enter the vehicle number.");

    expect(
      validateOrderTrackingForm({
        status: "ASSIGNED_DRIVER",
        vehicleNumber: "AP05TX1234",
        driverName: "Raju",
        driverPhone: "12345",
        rejectionReason: ""
      })
    ).toBe("Please enter a valid 10-digit driver phone number.");

    expect(
      validateOrderTrackingForm({
        status: "ASSIGNED_DRIVER",
        vehicleNumber: "AP05TX1234",
        driverName: "Raju",
        driverPhone: "9876543210",
        rejectionReason: ""
      })
    ).toBeNull();
  });

  it("filters AdBanners by section/live status and formats chat timestamps cleanly", () => {
    const banners: AdBannerImage[] = [
      {
        id: "a1",
        section: 1,
        bannerNumber: 1,
        imageUrl: "/1.png",
        contentType: "image/png",
        sizeBytes: 1000,
        isCurrent: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z"
      },
      {
        id: "a2",
        section: 2,
        bannerNumber: 1,
        imageUrl: "/2.png",
        contentType: "image/png",
        sizeBytes: 1000,
        isCurrent: false,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z"
      }
    ];

    expect(filterAdminAdBanners(banners, "ALL", true)).toHaveLength(1);
    expect(filterAdminAdBanners(banners, 2, false)).toHaveLength(1);
    expect(filterAdminAdBanners(banners, 2, true)).toHaveLength(0);

    const sameDay = formatChatTimestamp("2026-12-06T09:15:00.000Z", new Date("2026-12-06T12:00:00.000Z"));
    const olderDay = formatChatTimestamp("2026-12-01T09:15:00.000Z", new Date("2026-12-06T12:00:00.000Z"));
    expect(sameDay).not.toContain(",");
    expect(olderDay).toContain(",");
  });
});
