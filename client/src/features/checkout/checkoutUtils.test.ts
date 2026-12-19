import { describe, expect, it } from "vitest";
import {
  clearPendingCheckout,
  computeCheckoutPricing,
  computeDiscountPercent,
  FREE_STANDARD_DELIVERY_THRESHOLD_MINOR,
  getCategoryOrderMeta,
  isValidGstin,
  normalizeCheckoutItem,
  PENDING_CHECKOUT_STORAGE_KEY,
  PENDING_CHECKOUT_TTL_MS,
  PROTECT_PROMISE_FEE_MINOR,
  readPendingCheckout,
  resolveItemUnitOriginalMinor,
  sanitizeReturnTo,
  savePendingCheckout,
  STANDARD_DELIVERY_FEE_MINOR
} from "./checkoutUtils";

describe("checkoutUtils", () => {
  it("never fabricates a markup when partner discount is 0 or missing", () => {
    expect(resolveItemUnitOriginalMinor(700, 0)).toBe(700);
    expect(resolveItemUnitOriginalMinor(700, undefined)).toBe(700);
    expect(resolveItemUnitOriginalMinor(700, null)).toBe(700);
    expect(computeDiscountPercent(700, 700)).toBe(0);
    expect(computeDiscountPercent(0, 0)).toBe(0);
  });

  it("computes real partner discount percentage from discountMinor", () => {
    // Partner sells at ₹700 after ₹100 per-unit discount (original list ₹800 => 13%)
    const original = resolveItemUnitOriginalMinor(70000, 10000);
    expect(original).toBe(80000);
    expect(computeDiscountPercent(original, 70000)).toBe(13);
  });

  it("preserves all trade SKU fields (plumbing, electricals, paints) during normalization", () => {
    const normalized = normalizeCheckoutItem({
      id: "trade-1",
      plumbingSkuId: "pl-sku-1",
      plumbingFamilyId: "pl-fam-1",
      electricalSkuId: "el-sku-1",
      electricalFamilyId: "el-fam-1",
      paintSkuId: "pt-sku-1",
      paintFamilyId: "pt-fam-1",
      shadeCode: "AP-0319",
      shadeName: "Soft Linen",
      shadeConfirmationId: "conf-99",
      selectedVariantOption: "Red",
      partnerId: "partner-1",
      leadTimeHours: 24,
      productName: "Asian Paints Royale Shyne",
      unit: "4L",
      quantity: 2,
      priceMinor: 240000,
      originalPriceMinor: 300000,
      category: "Paints",
      storeId: "store-1",
      storeName: "Sri Balaji Paints"
    });

    expect(normalized.plumbingSkuId).toBe("pl-sku-1");
    expect(normalized.plumbingFamilyId).toBe("pl-fam-1");
    expect(normalized.electricalSkuId).toBe("el-sku-1");
    expect(normalized.electricalFamilyId).toBe("el-fam-1");
    expect(normalized.paintSkuId).toBe("pt-sku-1");
    expect(normalized.paintFamilyId).toBe("pt-fam-1");
    expect(normalized.shadeCode).toBe("AP-0319");
    expect(normalized.shadeName).toBe("Soft Linen");
    expect(normalized.shadeConfirmationId).toBe("conf-99");
    expect(normalized.selectedVariantOption).toBe("Red");
    expect(normalized.partnerId).toBe("partner-1");
    expect(normalized.leadTimeHours).toBe(24);
    expect(normalized.nonReturnable).toBe(true);
    expect(normalized.originalPriceMinor).toBe(300000);
  });

  it("applies standard delivery fee below ₹5,000 and waives it above ₹5,000", () => {
    const smallOrder = normalizeCheckoutItem({
      id: "small-1",
      productName: "PVC Elbow",
      unit: "piece",
      quantity: 2,
      priceMinor: 50000, // ₹1,000 total
      category: "Plumbing",
      storeId: "s1",
      storeName: "Yard 1"
    });
    const smallPricing = computeCheckoutPricing([smallOrder]);
    expect(smallPricing.discountMinor).toBe(0);
    expect(smallPricing.totalSavingsMinor).toBe(0);
    expect(smallPricing.standardDeliveryFeeMinor).toBe(STANDARD_DELIVERY_FEE_MINOR);
    expect(smallPricing.protectPromiseFeeMinor).toBe(PROTECT_PROMISE_FEE_MINOR);
    expect(smallPricing.totalAmountMinor).toBe(
      100000 + STANDARD_DELIVERY_FEE_MINOR + PROTECT_PROMISE_FEE_MINOR
    );

    const largeOrder = normalizeCheckoutItem({
      id: "large-1",
      productName: "Red Clay Bricks",
      unit: "brick",
      quantity: 1000,
      priceMinor: 700, // ₹7,000 total > ₹5,000 threshold
      discountMinor: 50, // ₹0.50 off per brick => ₹500 total savings
      category: "Bricks and blocks",
      storeId: "s1",
      storeName: "Kiln 1"
    });
    expect(700000).toBeGreaterThan(FREE_STANDARD_DELIVERY_THRESHOLD_MINOR);
    const largePricing = computeCheckoutPricing([largeOrder]);
    expect(largePricing.sellingPriceMinor).toBe(750000);
    expect(largePricing.discountedPriceMinor).toBe(700000);
    expect(largePricing.discountMinor).toBe(50000);
    expect(largePricing.standardDeliveryFeeMinor).toBe(0);
    expect(largePricing.totalAmountMinor).toBe(700000 + PROTECT_PROMISE_FEE_MINOR);
  });

  it("handles bricks batch bulk slab, unloading, and per-km delivery accurately", () => {
    const bricksBatch = normalizeCheckoutItem({
      id: "br-1",
      storeProductId: "sp-br-1",
      productName: "Red Clay Bricks",
      unit: "brick",
      quantity: 2000,
      priceMinor: 700,
      originalPriceMinor: 700,
      category: "Bricks and blocks",
      storeId: "s-br",
      storeName: "Guntur Kilns",
      _batchPricing: {
        kind: "bricks",
        subCategory: "red-clay-bricks",
        basePiecePriceInr: 7,
        blocksPerCbm: 450,
        moq: 1000,
        moqUnit: "Bricks",
        bulkSlabs: [{ min_qty: 2000, discount_percent: 10 }],
        unloading: {
          mode: "extra",
          charge_per_1000_bricks_inr: 400,
          charge_per_cbm_inr: 0
        },
        deliveryChargePerBrickPerKmInr: 0.1,
        distanceKm: 5
      }
    });

    const pricing = computeCheckoutPricing([bricksBatch]);
    // 2000 * ₹7 = ₹14,000 list; 10% slab => ₹12,600 net; ₹1,400 savings
    expect(pricing.sellingPriceMinor).toBe(1400000);
    expect(pricing.discountedPriceMinor).toBe(1260000);
    expect(pricing.discountMinor).toBe(140000);
    // Unloading: 2 * ₹400 = ₹800
    expect(pricing.unloadingTotalMinor).toBe(80000);
    // Custom bricks delivery: 2000 * 5 * ₹0.10 = ₹1,000 (standard fee skipped)
    expect(pricing.bricksDeliveryTotalMinor).toBe(100000);
    expect(pricing.standardDeliveryFeeMinor).toBe(0);
    expect(pricing.deliveryFeeMinor).toBe(100000);
    expect(pricing.canDecrementByItemId.get("br-1")).toBe(true);
    expect(pricing.totalAmountMinor).toBe(
      1260000 + 80000 + 100000 + PROTECT_PROMISE_FEE_MINOR
    );
  });

  it("handles cement batch bulk slab and floor unloading accurately", () => {
    const cementBatch = normalizeCheckoutItem({
      id: "cm-1",
      storeProductId: "sp-cm-1",
      productName: "UltraTech OPC 53",
      unit: "Bag (50kg)",
      quantity: 50,
      priceMinor: 38000,
      originalPriceMinor: 39000,
      category: "Cement",
      storeId: "s-cm",
      storeName: "Prime Cement Depot",
      _batchPricing: {
        kind: "cement",
        basePricePerBagInr: 380,
        laminatedExtraPerBagInr: 10,
        packaging: "laminated",
        moqBags: 50,
        bulkSlabs: [{ min_bags: 50, discount_per_bag_inr: 15 }],
        unloading: {
          mode: "extra",
          charge_per_bag_inr: 10,
          upper_floor_extra_per_bag_inr: 5
        },
        unloadingFloor: "upper",
        upperFloorNumber: 2
      }
    });

    const pricing = computeCheckoutPricing([cementBatch]);
    // List: 50 * ₹390 = ₹19,500; Net: 50 * (390 - 15) = ₹18,750; Savings: ₹750
    expect(pricing.sellingPriceMinor).toBe(1950000);
    expect(pricing.discountedPriceMinor).toBe(1875000);
    expect(pricing.discountMinor).toBe(75000);
    // MOQ reached exactly at 50 bags => cannot decrement
    expect(pricing.canDecrementByItemId.get("cm-1")).toBe(false);
    // Free standard delivery > ₹5,000
    expect(pricing.standardDeliveryFeeMinor).toBe(0);
    expect(pricing.unloadingTotalMinor).toBeGreaterThan(0);
  });

  it("returns category-specific quality notes and null for generic products", () => {
    const customPaint = normalizeCheckoutItem({
      id: "p1",
      productName: "Royale Shyne",
      shadeCode: "AP-0319",
      unit: "4L",
      quantity: 1,
      priceMinor: 250000,
      category: "Paints",
      storeId: "s1",
      storeName: "Paint House"
    });
    const customPaintMeta = getCategoryOrderMeta(customPaint);
    expect(customPaintMeta.qualityCheck?.title).toContain("Custom-Tinted");
    expect(customPaintMeta.qualityCheck?.tone).toBe("amber");

    const tmtMeta = getCategoryOrderMeta(
      normalizeCheckoutItem({
        id: "t1",
        productName: "Vizag Steel Fe 500D 12mm",
        unit: "bundle",
        quantity: 5,
        priceMinor: 500000,
        category: "Steel and iron bars",
        storeId: "s1",
        storeName: "Steel Yard"
      })
    );
    expect(tmtMeta.qualityCheck?.title).toContain("Weighbridge");

    const plumbingLeadMeta = getCategoryOrderMeta(
      normalizeCheckoutItem({
        id: "pl1",
        plumbingSkuId: "pl-1",
        leadTimeHours: 24,
        productName: "Jaquar Basin Mixer",
        unit: "Piece",
        quantity: 1,
        priceMinor: 350000,
        category: "Plumbing",
        storeId: "s1",
        storeName: "Bath Showroom"
      })
    );
    expect(plumbingLeadMeta.deliveryLabel).toContain("24 hrs");
    expect(plumbingLeadMeta.qualityCheck?.title).toContain("Brand Seal");

    const genericMeta = getCategoryOrderMeta(
      normalizeCheckoutItem({
        id: "g1",
        productName: "Measuring Wheel",
        unit: "piece",
        quantity: 1,
        priceMinor: 90000,
        category: "General Hardware",
        storeId: "s1",
        storeName: "Hardware Shop"
      })
    );
    expect(genericMeta.qualityCheck).toBeNull();
  });

  it("validates 15-character uppercase alphanumeric GSTIN", () => {
    expect(isValidGstin("37AAAAA0000A1Z5")).toBe(true);
    expect(isValidGstin("37aaaaa0000a1z5")).toBe(true);
    expect(isValidGstin("12345")).toBe(false);
    expect(isValidGstin("37AAAAA0000A1Z!")).toBe(false);
  });

  it("saves, reads, clears, and expires pending checkout payloads in sessionStorage", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as any).window;
    (globalThis as any).window = {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        }
      }
    };

    try {
      const sampleItem = normalizeCheckoutItem({
        id: "pending-1",
        productName: "UltraTech OPC 53",
        unit: "Bag",
        quantity: 20,
        priceMinor: 39000,
        category: "Cement",
        storeId: "s-1",
        storeName: "Prime Cement"
      });

      savePendingCheckout({
        cartItems: [sampleItem],
        hasCementItems: true,
        initialNotes: "Unload near gate"
      });

      const restored = readPendingCheckout();
      expect(restored).not.toBeNull();
      expect(restored?.hasCementItems).toBe(true);
      expect(restored?.initialNotes).toBe("Unload near gate");
      expect(restored?.cartItems?.[0]?.productName).toBe("UltraTech OPC 53");

      // Expired beyond TTL => returns null and clears key
      const expired = readPendingCheckout(
        (restored?.savedAt ?? 0) + PENDING_CHECKOUT_TTL_MS + 1000
      );
      expect(expired).toBeNull();
      expect(store.has(PENDING_CHECKOUT_STORAGE_KEY)).toBe(false);

      // Malformed JSON => returns null and clears key
      store.set(PENDING_CHECKOUT_STORAGE_KEY, "{not-valid-json");
      expect(readPendingCheckout()).toBeNull();
      expect(store.has(PENDING_CHECKOUT_STORAGE_KEY)).toBe(false);

      // Explicit clear
      savePendingCheckout({ directItem: sampleItem });
      expect(store.has(PENDING_CHECKOUT_STORAGE_KEY)).toBe(true);
      clearPendingCheckout();
      expect(store.has(PENDING_CHECKOUT_STORAGE_KEY)).toBe(false);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as any).window;
      } else {
        (globalThis as any).window = prevWindow;
      }
    }
  });

  it("sanitizes returnTo to safe relative app paths only", () => {
    expect(sanitizeReturnTo("/checkout")).toBe("/checkout");
    expect(sanitizeReturnTo("/orders")).toBe("/orders");
    expect(sanitizeReturnTo("  /checkout  ")).toBe("/checkout");
    expect(sanitizeReturnTo("https://evil.com")).toBeNull();
    expect(sanitizeReturnTo("//evil.com/checkout")).toBeNull();
    expect(sanitizeReturnTo("/\\evil.com")).toBeNull();
    expect(sanitizeReturnTo("javascript:alert(1)")).toBeNull();
    expect(sanitizeReturnTo("")).toBeNull();
    expect(sanitizeReturnTo(null)).toBeNull();
    expect(sanitizeReturnTo(undefined)).toBeNull();
    expect(sanitizeReturnTo(42)).toBeNull();
  });
});
