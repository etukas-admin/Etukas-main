import { describe, expect, it } from "vitest";
import type {
  AdminAdBannerImage,
  AdminAnalyticsResponse,
  AdminCustomerRecord,
  AdminSeller,
  OrderRecord
} from "../../services/api";
import { buildSpreadsheetCsv, escapeCsvCell } from "../../lib/exportSpreadsheet";
import { computeWeightPresetSum } from "./AdminRankingManager";
import {
  buildAnalyticsPitchExportData,
  buildCustomersExportData,
  buildOrdersExportData,
  buildPartnersExportData,
  classifyAdminPartnerCategory,
  computeAdminOverviewMetrics,
  computeScaledBannerDimensions,
  filterAdminAdBanners,
  filterAdminCustomers,
  filterAdminOrders,
  filterAdminSellers,
  formatChatTimestamp,
  formatDurationHuman,
  formatFileSizeKb,
  groupAdminAdBannersByPageAndSection,
  normalizeAdminOrderStatus,
  ORDERS_PAGE_SIZE,
  paginateItems,
  PARTNERS_PAGE_SIZE,
  sortAdminOrdersByLatestActive,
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
    const banners: AdminAdBannerImage[] = [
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

  it("classifies partner categories, sorts latest/active first, and paginates 20 per page", () => {
    const sellerPartner = makeSeller({
      id: "p-seller",
      sellerId: "ETP001",
      businessType: "RETAILER",
      verificationStatus: "APPROVED",
      createdAt: "2026-12-01T10:00:00.000Z"
    });
    const techPartner = makeSeller({
      id: "p-tech",
      sellerId: "TECH101",
      businessType: "TECHNICIAN",
      businessName: "Kumar Plumbing Works",
      verificationStatus: "PENDING",
      createdAt: "2026-12-03T10:00:00.000Z",
      stores: []
    });
    const machinePartner = makeSeller({
      id: "p-mach",
      sellerId: "ETP555",
      businessType: "SELLER",
      businessName: "Surya JCB & Crane Rentals",
      verificationStatus: "APPROVED",
      createdAt: "2026-12-05T10:00:00.000Z"
    });

    expect(classifyAdminPartnerCategory(sellerPartner)).toBe("SELLERS");
    expect(classifyAdminPartnerCategory(techPartner)).toBe("TECHNICIANS");
    expect(classifyAdminPartnerCategory(machinePartner)).toBe("MACHINERY");

    const all = [techPartner, sellerPartner, machinePartner];
    expect(filterAdminSellers(all, "", "ALL", "SELLERS")).toHaveLength(1);
    expect(filterAdminSellers(all, "", "ALL", "TECHNICIANS")).toHaveLength(1);
    expect(filterAdminSellers(all, "", "ALL", "MACHINERY")).toHaveLength(1);

    // Active/approved sorted before pending, and newer createdAt first
    const ordered = filterAdminSellers(all, "", "ALL", "ALL");
    expect(ordered.map((p) => p.id)).toEqual(["p-mach", "p-seller", "p-tech"]);

    // Pagination at 20 per page
    const twentyFive = Array.from({ length: 25 }, (_, i) => i + 1);
    const page1 = paginateItems(twentyFive, 1, PARTNERS_PAGE_SIZE);
    expect(page1.pageItems).toHaveLength(20);
    expect(page1.totalPages).toBe(2);
    expect(page1.startIndex).toBe(1);
    expect(page1.endIndex).toBe(20);

    const page2 = paginateItems(twentyFive, 2, PARTNERS_PAGE_SIZE);
    expect(page2.pageItems).toEqual([21, 22, 23, 24, 25]);
    expect(page2.startIndex).toBe(21);
    expect(page2.endIndex).toBe(25);

    const empty = paginateItems([], 3, PARTNERS_PAGE_SIZE);
    expect(empty.currentPage).toBe(1);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);
  });

  it("builds safe Excel-compatible CSV export data for partners", () => {
    const partner = makeSeller({
      id: "s-exp",
      sellerId: "ETP999",
      businessName: 'Apex "Steels", Ltd',
      rejectionReason: "=CMD()"
    });

    const { headers, rows } = buildPartnersExportData([partner]);
    expect(headers).toContain("Partner ID");
    expect(headers).toContain("Category");
    expect(rows).toHaveLength(1);

    expect(escapeCsvCell("=CMD()")).toBe("'=CMD()");
    expect(escapeCsvCell('Apex "Steels", Ltd')).toBe('"Apex ""Steels"", Ltd"');

    const csv = buildSpreadsheetCsv(headers, rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("ETP999");
    expect(csv).toContain("'=CMD()");
  });

  it("sorts orders active-first and latest-first, paginating at 20 per page", () => {
    expect(ORDERS_PAGE_SIZE).toBe(20);

    const oldActive = makeOrder({
      id: "ord-old-active",
      status: "PLACED",
      createdAt: "2026-12-01T10:00:00.000Z"
    });
    const newTerminal = makeOrder({
      id: "ord-new-delivered",
      status: "DELIVERED",
      createdAt: "2026-12-06T10:00:00.000Z"
    });
    const newActive = makeOrder({
      id: "ord-new-active",
      status: "ASSIGNED_DRIVER",
      createdAt: "2026-12-05T10:00:00.000Z"
    });
    const cancelledOrder = makeOrder({
      id: "ord-cancelled",
      status: "CANCELLED",
      createdAt: "2026-12-02T10:00:00.000Z"
    });

    const sorted = sortAdminOrdersByLatestActive([oldActive, newTerminal, newActive, cancelledOrder]);
    expect(sorted.map((o) => o.id)).toEqual([
      "ord-new-active",
      "ord-old-active",
      "ord-new-delivered",
      "ord-cancelled"
    ]);

    const filteredAll = filterAdminOrders([oldActive, newTerminal, newActive, cancelledOrder], "", "ALL");
    expect(filteredAll.map((o) => o.id)).toEqual([
      "ord-new-active",
      "ord-old-active",
      "ord-new-delivered",
      "ord-cancelled"
    ]);
  });

  it("builds safe Excel-compatible CSV export data for orders", () => {
    const order = makeOrder({
      id: "ord-101",
      orderNumber: "ETORD101",
      status: "LOADING_VEHICLE",
      customerName: 'Raju, "Builder"',
      totalMinor: 245050,
      vehicleNumber: "AP05TR1234",
      driverName: "Venkat",
      driverPhone: "9988776655",
      rejectionReason: "=SUM(A1:A2)",
      items: [
        {
          id: "item-1",
          productName: "Ultratech Cement",
          unit: "bag",
          quantity: 10,
          priceMinor: 20000,
          totalMinor: 200000
        },
        {
          id: "item-2",
          productName: "River Sand",
          unit: "ton",
          quantity: 2,
          priceMinor: 22525,
          totalMinor: 45050
        }
      ]
    });

    const { headers, rows } = buildOrdersExportData([order]);
    expect(headers).toContain("Order ID");
    expect(headers).toContain("Total (INR)");
    expect(rows).toHaveLength(1);
    expect(rows[0][0]).toBe("ETORD101");
    expect(rows[0][8]).toBe("Ultratech Cement (10 bag); River Sand (2 ton)");
    expect(rows[0][9]).toBe(12);
    expect(rows[0][10]).toBe(2450.5);

    const csv = buildSpreadsheetCsv(headers, rows);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Raju, ""Builder"""');
    expect(csv).toContain("'=SUM(A1:A2)");
  });

  it("filters and groups page-specific Admin ad banners with nicknames cleanly", () => {
    const banners: AdminAdBannerImage[] = [
      {
        id: "b-bricks-2",
        pageKey: "bricks-blocks",
        section: 1,
        bannerNumber: 2,
        nickname: "AAC Deal",
        imageUrl: "/bricks2.png",
        contentType: "image/png",
        sizeBytes: 1200,
        isCurrent: true,
        createdAt: "2026-12-02T10:00:00.000Z",
        updatedAt: "2026-12-02T10:00:00.000Z"
      },
      {
        id: "b-bricks-1",
        pageKey: "bricks-blocks",
        section: 1,
        bannerNumber: 1,
        nickname: "Red Clay Offer",
        imageUrl: "/bricks1.png",
        contentType: "image/png",
        sizeBytes: 1200,
        isCurrent: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z"
      },
      {
        id: "b-home-1",
        pageKey: "home",
        section: 1,
        bannerNumber: 1,
        imageUrl: "/home1.png",
        contentType: "image/png",
        sizeBytes: 1200,
        isCurrent: true,
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z"
      }
    ];

    expect(filterAdminAdBanners(banners, "ALL", true, "bricks-blocks")).toHaveLength(2);
    expect(filterAdminAdBanners(banners, "ALL", true, "cement")).toHaveLength(0);

    const grouped = groupAdminAdBannersByPageAndSection(banners);
    expect(grouped.map((g) => g.page.key)).toEqual(["home", "bricks-blocks"]);
    expect(grouped[1].sections[0].section.label).toBe("Top Side Banners");
    expect(grouped[1].sections[0].banners.map((b) => b.bannerNumber)).toEqual([1, 2]);
    expect(grouped[1].sections[0].banners[0].nickname).toBe("Red Clay Offer");
  });

  it("computes scaled banner dimensions without upscaling and formats file sizes", () => {
    expect(computeScaledBannerDimensions(3198, 1560, 1600)).toEqual({
      width: 1600,
      height: 780
    });
    expect(computeScaledBannerDimensions(1600, 780, 1600)).toEqual({
      width: 1600,
      height: 780
    });
    expect(computeScaledBannerDimensions(1200, 600, 1600)).toEqual({
      width: 1200,
      height: 600
    });

    expect(formatFileSizeKb(512)).toBe("1 KB");
    expect(formatFileSizeKb(130362)).toBe("127 KB");
    expect(formatFileSizeKb(2.4 * 1024 * 1024)).toBe("2.4 MB");
  });

  it("formats durations, filters customers, and builds customer & brand-ad pitch exports", () => {
    expect(formatDurationHuman(0)).toBe("0s");
    expect(formatDurationHuman(45)).toBe("45s");
    expect(formatDurationHuman(195)).toBe("3m 15s");
    expect(formatDurationHuman(4500)).toBe("1h 15m");

    const now = new Date("2026-12-17T12:00:00.000Z");
    const customers: AdminCustomerRecord[] = [
      {
        id: "cust-1",
        name: "Raju Builder",
        email: "raju@example.com",
        mobile: "9876543210",
        isActive: true,
        joinedAt: "2026-12-16T08:00:00.000Z",
        lastActiveAt: "2026-12-17T08:00:00.000Z",
        location: {
          city: "Vijayawada",
          district: "NTR",
          state: "Andhra Pradesh",
          postalCode: "520001",
          label: "MG Road",
          latitude: 16.5,
          longitude: 80.6,
          source: "signup"
        },
        savedAddressesCount: 1,
        visitsCount: 4,
        totalTimeSpentSeconds: 320,
        lastBrowsedCategory: "Cement",
        ordersCount: 2,
        totalSpendMinor: 450000,
        lastOrderAt: "2026-12-17T07:00:00.000Z"
      },
      {
        id: "cust-2",
        name: "Anil Kumar",
        email: "anil@example.com",
        mobile: "9111122222",
        isActive: true,
        joinedAt: "2026-11-01T08:00:00.000Z",
        lastActiveAt: null,
        location: {
          city: null,
          district: null,
          state: null,
          postalCode: null,
          label: null,
          latitude: null,
          longitude: null,
          source: "unknown"
        },
        savedAddressesCount: 0,
        visitsCount: 0,
        totalTimeSpentSeconds: 0,
        lastBrowsedCategory: null,
        ordersCount: 0,
        totalSpendMinor: 0,
        lastOrderAt: null
      }
    ];

    expect(filterAdminCustomers(customers, "vijayawada", "ALL", now)).toHaveLength(1);
    expect(filterAdminCustomers(customers, "", "NEW_7D", now)).toHaveLength(1);
    expect(filterAdminCustomers(customers, "", "WITH_LOCATION", now)).toHaveLength(1);
    expect(filterAdminCustomers(customers, "", "WITH_ORDERS", now)).toHaveLength(1);

    const customerExport = buildCustomersExportData(customers);
    expect(customerExport.headers).toContain("Mobile Number");
    expect(customerExport.rows[0]).toContain("9876543210");
    expect(customerExport.rows[0]).toContain("Vijayawada");

    const analyticsSample: AdminAnalyticsResponse = {
      range: "30d",
      generatedAt: "2026-12-17T12:00:00.000Z",
      summary: {
        totalVisits: 100,
        uniqueVisitors: 60,
        returningVisitors: 25,
        totalPageViews: 340,
        avgTimeSpentSeconds: 185,
        totalTimeSpentSeconds: 18500,
        avgPagesPerVisit: 3.4,
        activeVisitorsNow: 3,
        customerSignupsInRange: 12,
        totalRegisteredCustomers: 50,
        signupConversionPct: 20
      },
      dailyTraffic: [],
      hourlyDistribution: [],
      categoryBreakdown: [
        {
          categoryKey: "cement",
          categoryLabel: "Cement",
          visits: 42,
          uniqueVisitors: 30,
          pageViews: 120,
          totalTimeSeconds: 8400,
          avgTimeSeconds: 200,
          sharePct: 42
        }
      ],
      topLocations: [
        {
          city: "Kakinada",
          state: "Andhra Pradesh",
          visits: 40,
          uniqueVisitors: 25,
          avgTimeSeconds: 190,
          sharePct: 40
        }
      ],
      deviceBreakdown: [
        {
          deviceType: "mobile",
          visits: 75,
          sharePct: 75,
          avgTimeSeconds: 175
        }
      ],
      topPages: [],
      recentVisits: []
    };

    const pitchExport = buildAnalyticsPitchExportData(analyticsSample);
    expect(pitchExport.headers).toContain("Brand Category Demand".replace("Brand Category Demand", "Metric / Segment"));
    expect(pitchExport.rows.some((r) => r[0] === "Brand Category Demand" && r[1] === "Cement")).toBe(
      true
    );
  });

  it("validates admin ranking weight preset sums equal 1.00 (100%)", () => {
    expect(
      computeWeightPresetSum({
        wPrice: 0.28,
        wDistance: 0.14,
        wReliability: 0.25,
        wRating: 0.15,
        wVelocity: 0.1,
        wFreshness: 0.08
      })
    ).toBe(1);

    expect(
      computeWeightPresetSum({
        wPrice: 0.25,
        wDistance: 0.2,
        wReliability: 0.2,
        wRating: 0.15,
        wVelocity: 0.1,
        wFreshness: 0.05
      })
    ).toBe(0.95);

    expect(
      computeWeightPresetSum({
        wPrice: 0.35,
        wDistance: 0.2,
        wReliability: 0.25,
        wRating: 0.15,
        wVelocity: 0.1,
        wFreshness: 0.05
      })
    ).toBe(1.1);
  });
});
