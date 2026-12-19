/**
 * CartPage – Main shopping cart view for Etukas.
 *
 * Layout:
 *   Desktop: 68% cart items | 32% sticky order summary
 *   Mobile:  full-width stacked, compact sticky summary at bottom
 *
 * Features:
 *   • Seller-wise cart grouping
 *   • Product-category–specific quantity controls
 *   • Remove with confirmation
 *   • Clear cart with confirmation
 *   • Empty-cart illustration
 *   • Loading / error / unauthenticated states
 *   • Responsive & accessible
 */

import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Package,
  ArrowRight,
  RefreshCw,
  Wrench,
} from "lucide-react";
import { SellerGroupSection } from "./SellerGroup";
import { TmtCartBatchCard } from "./TmtCartBatchCard";
import { BricksCartBatchCard } from "./BricksCartBatchCard";
import { CementCartBatchCard } from "./CementCartBatchCard";
import { PlumbingCartBatchCard } from "../plumbing/components/PlumbingCartBatchCard";
import { usePlumbingCart } from "../plumbing/plumbingCartStore";
import { ElectricalCartBatchCard } from "../electricals/components/ElectricalCartBatchCard";
import { useElectricalCart } from "../electricals/electricalCartStore";
import { PaintCartBatchCard } from "../paints/components/PaintCartBatchCard";
import { usePaintsCart } from "../paints/paintsCartStore";
import { OrderSummary } from "./OrderSummary";
import { resolveItemUnitOriginalMinor } from "../checkout/checkoutUtils";
import { ConfirmDialog } from "./ConfirmDialog";
import { useCartQuery, useClearCart } from "./useCart";
import { enrichCartItems, groupByStore } from "./cartTypes";
import { useTmtCart } from "../tmt/tmtCartStore";
import { computeBricksBatchTotals, useBricksCart } from "../bricks/bricksCartStore";
import { computeCementBatchTotals, useCementCart } from "../cement/cementCartStore";
import { TMT_WEIGHBRIDGE_NOTE } from "../../types/tmt";
import { BRICKS_BREAKAGE_NOTE } from "../../types/bricks";
import { CEMENT_MONSOON_STORAGE_NOTE } from "../../types/cement";
import { formatMoney } from "../../lib/utils";
import { getProductImageUrl, getStoredUser, marketplaceApi } from "../../services/api";
import { queryKeys } from "../../lib/queryKeys";
import { FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";
import { getSelectedAddress } from "../location/locationStore";
import { buildBricksCheckoutFields } from "../bricks/bricksCheckoutHelper";
import { ComplementaryProductsStrip } from "../products/ComplementaryProductsStrip";
import { NearbyProsStrip } from "../technicians/components/NearbyProsStrip";

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyCart() {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 text-center">
      {/* Illustration */}
      <div className="relative mb-6">
        <div className="flex h-28 w-28 items-center justify-center rounded-full bg-etukas-pink">
          <ShoppingCart size={48} className="text-etukas-red opacity-70" />
        </div>
        <div className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full bg-orange-100">
          <Package size={18} className="text-orange-500" />
        </div>
      </div>

      <h2 className="text-2xl font-extrabold text-etukas-black">Your cart is empty</h2>
      <p className="mt-2 max-w-xs text-sm text-gray-500">
        Looks like you haven't added any building materials yet. Explore our product catalogue to get started.
      </p>

      <Link
        to="/products"
        className="mt-8 inline-flex items-center gap-2 rounded-xl bg-etukas-red px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 active:scale-95"
      >
        <ShoppingBag size={16} />
        Start Shopping
        <ArrowRight size={16} />
      </Link>
    </div>
  );
}

// ─── Unauthenticated State ────────────────────────────────────────────────────

function SignInPrompt() {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 text-center">
      <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-etukas-pink mb-5">
        <ShoppingBag size={36} className="text-etukas-red opacity-70" />
      </div>
      <h2 className="text-xl font-extrabold text-etukas-black">Sign in to view your cart</h2>
      <p className="mt-2 max-w-xs text-sm text-gray-500">
        Your cart items are saved when you're signed in.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/login"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
        >
          Sign In
        </Link>
        <Link
          to="/register"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
        >
          Create Account
        </Link>
      </div>
      <Link
        to="/products"
        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-etukas-red hover:underline"
      >
        Browse Materials <ArrowRight size={13} />
      </Link>
    </div>
  );
}

// ─── Loading Skeleton ─────────────────────────────────────────────────────────

function CartSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      {[1, 2].map((i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
          <div className="h-14 bg-orange-50/60 border-b border-gray-100" />
          <div className="p-4 space-y-3">
            {[1, 2].map((j) => (
              <div key={j} className="flex gap-4 rounded-2xl border border-gray-100 p-4">
                <div className="h-24 w-24 shrink-0 rounded-xl bg-gray-100" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3 w-16 rounded bg-gray-100" />
                  <div className="h-4 w-3/4 rounded bg-gray-200" />
                  <div className="h-3 w-1/2 rounded bg-gray-100" />
                  <div className="mt-4 flex gap-2">
                    <div className="h-9 w-32 rounded-lg bg-gray-100" />
                  </div>
                </div>
                <div className="h-6 w-20 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Error State ──────────────────────────────────────────────────────────────

function CartError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-50 mb-4">
        <ShoppingCart size={32} className="text-etukas-red opacity-60" />
      </div>
      <h2 className="text-lg font-bold text-etukas-black">Couldn't load your cart</h2>
      <p className="mt-1 text-sm text-gray-500">Something went wrong. Please try again.</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
      >
        <RefreshCw size={15} />
        Try Again
      </button>
    </div>
  );
}

// ─── Mobile Sticky Summary Bar ────────────────────────────────────────────────

function MobileStickyBar({
  total,
  itemCount,
  onCheckout,
  disabled,
}: {
  total: number;
  itemCount: number;
  onCheckout: () => void;
  disabled: boolean;
}) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 px-4 pb-safe pt-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-gray-500">{itemCount} {itemCount === 1 ? "item" : "items"}</p>
          <p className="text-lg font-extrabold text-etukas-black">{formatMoney(total)}</p>
        </div>
        <button
          type="button"
          onClick={onCheckout}
          disabled={disabled}
          className="flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Checkout
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function CartPage() {
  const currentUser = getStoredUser();
  const cart = useCartQuery();
  const serviceBookingsQuery = useQuery({
    queryKey: queryKeys.technicians.customerBookings(),
    queryFn: ({ signal }) => marketplaceApi.getCustomerServiceBookings({ signal }),
    enabled: Boolean(currentUser),
    staleTime: 60 * 1000
  });
  const totalServiceBookingsCount = serviceBookingsQuery.data?.length ?? 0;
  const activeServiceBookingsCount = (serviceBookingsQuery.data ?? []).filter(
    (b) => !["COMPLETED", "CANCELLED", "DECLINED"].includes(String(b.status))
  ).length;
  const clearCart = useClearCart();
  const tmtCart = useTmtCart();
  const bricksCart = useBricksCart();
  const cementCart = useCementCart();
  const plumbingCart = usePlumbingCart();
  const electricalCart = useElectricalCart();
  const paintsCart = usePaintsCart();
  const navigate = useNavigate();
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Enrich + group cart items
  const enrichedItems = useMemo(
    () => (cart.data?.items ? enrichCartItems(cart.data.items) : []),
    [cart.data?.items]
  );
  const sellerGroups = useMemo(() => groupByStore(enrichedItems), [enrichedItems]);
  const dbTotalQty = useMemo(
    () => enrichedItems.reduce((sum, item) => sum + item.quantity, 0),
    [enrichedItems]
  );

  const suggestionContext = useMemo(() => {
    const categories = new Set<string>();
    const excludeIds = new Set<string>();
    const storeIds = new Set<string>();

    if (tmtCart.batches.length > 0) categories.add("steel-iron-bars");
    if (bricksCart.batches.length > 0) categories.add("bricks-blocks");
    if (cementCart.batches.length > 0) categories.add("cement");
    if (plumbingCart.batches.length > 0) categories.add("plumbing");
    if (electricalCart.batches.length > 0) categories.add("electrical-materials");
    if (paintsCart.batches.length > 0) categories.add("paints");

    for (const b of tmtCart.batches) {
      if (b.storeProductId) excludeIds.add(b.storeProductId);
      if (b.storeId) storeIds.add(b.storeId);
    }
    for (const b of bricksCart.batches) {
      if (b.storeProductId) excludeIds.add(b.storeProductId);
      if (b.storeId) storeIds.add(b.storeId);
    }
    for (const b of cementCart.batches) {
      if (b.storeProductId) excludeIds.add(b.storeProductId);
      if (b.storeId) storeIds.add(b.storeId);
    }
    for (const b of plumbingCart.batches) {
      if (b.storeId) storeIds.add(b.storeId);
    }
    for (const b of electricalCart.batches) {
      if (b.storeId) storeIds.add(b.storeId);
    }
    for (const b of paintsCart.batches) {
      if (b.storeId) storeIds.add(b.storeId);
    }
    for (const item of enrichedItems) {
      excludeIds.add(item.storeProduct.id);
      storeIds.add(item.storeProduct.store.id);
      const slug = item.storeProduct.product.category?.slug;
      if (slug) categories.add(slug);
    }

    return {
      sourceCategories: Array.from(categories),
      excludeProductIds: Array.from(excludeIds),
      cartStoreIds: Array.from(storeIds)
    };
  }, [tmtCart.batches, bricksCart.batches, cementCart.batches, plumbingCart.batches, electricalCart.batches, paintsCart.batches, enrichedItems]);

  const hasTmtBatches = tmtCart.batches.length > 0;
  const hasBricksBatches = bricksCart.batches.length > 0;
  const hasCementBatches = cementCart.batches.length > 0;
  const hasPlumbingBatches = plumbingCart.batches.length > 0;
  const hasElectricalBatches = electricalCart.batches.length > 0;
  const hasPaintBatches = paintsCart.batches.length > 0;
  const hasDbItems = Boolean(cart.data && cart.data.items.length > 0);
  const hasAnyItems =
    hasDbItems ||
    hasTmtBatches ||
    hasBricksBatches ||
    hasCementBatches ||
    hasPlumbingBatches ||
    hasElectricalBatches ||
    hasPaintBatches;

  const combinedCartTotals = useMemo(() => {
    const dbTotals = cart.data?.totals ?? {
      subtotalMinor: 0,
      taxMinor: 0,
      discountMinor: 0,
      totalMinor: 0
    };
    const tmtMinor = tmtCart.summary.totalMinor;
    const bricksMinor = bricksCart.summary.totalMinor;
    const cementMinor = cementCart.summary.totalMinor;
    const plumbingMinor = plumbingCart.summary.totalMinor;
    const electricalMinor = electricalCart.summary.totalMinor;
    const paintMinor = paintsCart.summary.totalMinor;
    return {
      subtotalMinor:
        dbTotals.subtotalMinor + tmtMinor + bricksMinor + cementMinor + plumbingMinor + electricalMinor + paintMinor,
      taxMinor: dbTotals.taxMinor,
      discountMinor: dbTotals.discountMinor,
      totalMinor:
        dbTotals.totalMinor + tmtMinor + bricksMinor + cementMinor + plumbingMinor + electricalMinor + paintMinor
    };
  }, [
    cart.data?.totals,
    tmtCart.summary.totalMinor,
    bricksCart.summary.totalMinor,
    cementCart.summary.totalMinor,
    plumbingCart.summary.totalMinor,
    electricalCart.summary.totalMinor,
    paintsCart.summary.totalMinor
  ]);

  const combinedSummaryCart = useMemo(
    () => ({
      id: cart.data?.id ?? "tmt-local-cart",
      items: cart.data?.items ?? [],
      totals: combinedCartTotals
    }),
    [cart.data?.id, cart.data?.items, combinedCartTotals]
  );

  const combinedItemCount =
    (cart.data?.items.length ?? 0) +
    tmtCart.summary.totalLines +
    bricksCart.summary.totalLines +
    cementCart.summary.totalLines +
    plumbingCart.summary.totalLines +
    electricalCart.summary.totalLines +
    paintsCart.summary.totalLines;
  const combinedTotalQty =
    dbTotalQty +
    tmtCart.summary.totalBundles +
    bricksCart.summary.totalLines +
    cementCart.summary.totalBags +
    plumbingCart.summary.totalUnits +
    electricalCart.summary.totalUnits +
    paintsCart.summary.totalUnits;

  const unlinkedBatches = useMemo(() => {
    const list: string[] = [];
    for (const b of bricksCart.batches) {
      if (!b.storeProductId) list.push(b.itemName);
    }
    for (const b of cementCart.batches) {
      if (!b.storeProductId) list.push(b.brandName);
    }
    return list;
  }, [bricksCart.batches, cementCart.batches]);
  const hasUnlinkedBatch = unlinkedBatches.length > 0;

  const handleCheckout = () => {
    if (hasUnlinkedBatch) return;
    const tmtCheckoutItems = tmtCart.batches.flatMap((batch) =>
      batch.lines.map((line) => ({
        id: `${batch.id}__${line.label}`,
        storeProductId: batch.storeProductId,
        variantId: line.variantId,
        variantLabel: line.label,
        brandSlug: batch.brandSlug,
        grade: batch.grade,
        productName: `${batch.brandName} ${batch.grade} ${line.label} (${batch.rodLengthMeters}m)`,
        unit: "bundle",
        quantity: line.bundles,
        priceMinor: Math.round(line.pricePerBundleInr * 100),
        originalPriceMinor: Math.round(line.pricePerBundleInr * 100),
        imageUrl: batch.imageUrl,
        category: "Steel and iron bars",
        storeId: batch.storeId,
        storeName: batch.storeName
      }))
    );

    const bricksCheckoutItems = bricksCart.batches.flatMap((batch) => {
      const totals = computeBricksBatchTotals(batch);
      const discountRatio =
        totals.materialSubtotalInr > 0
          ? totals.netMaterialInr / totals.materialSubtotalInr
          : 1;
      const lineItems = batch.lines.map((line) => ({
        id: `${batch.id}__${line.label}`,
        storeProductId: batch.storeProductId,
        variantId: line.variantId,
        variantLabel: line.label,
        includeUnloading: batch.unloading.mode === "extra",
        productName: `${batch.itemName} — ${line.label}`,
        unit:
          batch.subCategory === "aac-blocks" || batch.subCategory === "concrete-blocks"
            ? "block"
            : "brick",
        quantity: line.pieces,
        priceMinor: Math.round(line.pricePerPieceInr * discountRatio * 100),
        originalPriceMinor: Math.round(line.pricePerPieceInr * 100),
        imageUrl: batch.imageUrl,
        category: "Bricks and blocks",
        storeId: batch.storeId,
        storeName: batch.storeName,
        _batchPricing: {
          kind: "bricks" as const,
          subCategory: batch.subCategory,
          basePiecePriceInr: line.pricePerPieceInr,
          blocksPerCbm: line.blocksPerCbm,
          moq: batch.moq,
          moqUnit: batch.moqUnit,
          bulkSlabs: batch.bulkSlabs,
          unloading: batch.unloading,
          deliveryChargePerBrickPerKmInr: batch.deliveryChargePerBrickPerKmInr ?? 0,
          distanceKm: batch.distanceKm ?? null
        }
      }));
      const addonItems = batch.addons
        .filter((addon) => Boolean(addon.storeProductId))
        .map((addon) => ({
          id: `${batch.id}__addon__${addon.id}`,
          storeProductId: addon.storeProductId,
          variantId: addon.variantId,
          variantLabel: addon.variantLabel,
          productName: addon.name,
          unit: addon.unit,
          quantity: addon.quantity,
          priceMinor: Math.round(addon.unitPriceInr * 100),
          originalPriceMinor: Math.round(addon.unitPriceInr * 100),
          imageUrl: batch.imageUrl,
          category: "Masonry Add-On",
          storeId: addon.storeId || batch.storeId,
          storeName: addon.storeName || batch.storeName
        }));
      return [...lineItems, ...addonItems];
    });

    const cementCheckoutItems = cementCart.batches.flatMap((batch) => {
      const totals = computeCementBatchTotals(batch);
      return batch.lines.map((line) => {
        const unitPriceInr =
          line.basePricePerBagInr +
          (line.packaging === "laminated" ? line.laminatedExtraPerBagInr : 0) -
          totals.slabDiscountPerBag;
        return {
          id: `${batch.id}__${line.variantId}`,
          storeProductId: batch.storeProductId,
          variantId: line.variantId,
          variantLabel: `${line.grade} (${line.packaging.toUpperCase()})`,
          brandSlug: batch.brandSlug,
          grade: line.grade,
          packaging: line.packaging,
          unloadingFloor: batch.unloadingFloor,
          upperFloorNumber: batch.upperFloorNumber,
          productName: `${batch.brandName} ${line.name} [${line.packaging === "laminated" ? "Laminated" : "HDPE"}]`,
          unit: "Bag (50kg)",
          quantity: line.bags,
          priceMinor: Math.round(unitPriceInr * 100),
          originalPriceMinor: Math.round(
            (line.basePricePerBagInr +
              (line.packaging === "laminated" ? line.laminatedExtraPerBagInr : 0)) *
              100
          ),
          imageUrl: batch.imageUrl,
          category: "Cement",
          storeId: batch.storeId,
          storeName: batch.storeName,
          _batchPricing: {
            kind: "cement" as const,
            basePricePerBagInr: line.basePricePerBagInr,
            laminatedExtraPerBagInr: line.laminatedExtraPerBagInr,
            packaging: line.packaging,
            moqBags: batch.moqBags,
            bulkSlabs: batch.bulkSlabs,
            unloading: batch.unloading,
            unloadingFloor: batch.unloadingFloor,
            upperFloorNumber: batch.upperFloorNumber
          }
        };
      });
    });

    const plumbingCheckoutItems = plumbingCart.batches.flatMap((batch) =>
      batch.lines.map((line) => ({
        id: `${batch.id}__${line.plumbingSkuId}`,
        plumbingSkuId: line.plumbingSkuId,
        plumbingFamilyId: batch.familyId,
        partnerId: batch.partnerId,
        leadTimeHours: line.leadTimeHours,
        productName: `${batch.familyName} — ${line.variantLabel}`,
        unit: line.unitLabel,
        quantity: line.quantity,
        priceMinor: Math.round(line.effectivePriceInr * 100),
        originalPriceMinor: Math.round(line.mrpInr * 100),
        imageUrl: batch.imageUrl || FALLBACK_PRODUCT_IMAGE,
        category: "Plumbing",
        storeId: batch.storeId,
        storeName: batch.storeName
      }))
    );

    const electricalCheckoutItems = electricalCart.batches.flatMap((batch) =>
      batch.lines.map((line) => ({
        id: `${batch.id}__${line.lineKey}`,
        electricalSkuId: line.electricalSkuId,
        electricalFamilyId: batch.familyId,
        selectedVariantOption: line.selectedVariantOption,
        partnerId: batch.partnerId,
        leadTimeHours: line.leadTimeHours,
        productName: `${batch.familyName} — ${line.variantLabel}${
          line.selectedVariantOption ? ` [${line.selectedVariantOption}]` : ""
        }`,
        unit: line.unitLabel,
        quantity: line.quantity,
        priceMinor: Math.round(line.effectivePriceInr * 100),
        originalPriceMinor: Math.round(line.mrpInr * 100),
        imageUrl: batch.imageUrl || FALLBACK_PRODUCT_IMAGE,
        category: "Electricals",
        storeId: batch.storeId,
        storeName: batch.storeName
      }))
    );

    const paintCheckoutItems = paintsCart.batches.flatMap((batch) =>
      batch.lines.map((line) => ({
        id: `${batch.id}__${line.lineKey}`,
        paintSkuId: line.paintSkuId,
        paintFamilyId: batch.familyId,
        shadeCode: line.shadeCode,
        shadeName: line.shadeName,
        shadeConfirmationId: line.shadeConfirmationId,
        partnerId: batch.partnerId,
        leadTimeHours: line.leadTimeHours,
        productName: `${batch.familyName} — ${line.variantLabel}${
          line.shadeCode ? ` [Shade: ${line.shadeCode}]` : ""
        }`,
        unit: line.variantLabel,
        quantity: line.quantity,
        priceMinor: Math.round(line.effectiveUnitPriceInr * 100),
        originalPriceMinor: Math.round(line.mrpInr * 100),
        imageUrl: batch.imageUrl || FALLBACK_PRODUCT_IMAGE,
        category: "Paints",
        storeId: batch.storeId,
        storeName: batch.storeName
      }))
    );

    const activeAddress = getSelectedAddress();
    const dbCheckoutItems = enrichedItems.map((item) => ({
      id: item.id,
      storeProductId: item.storeProduct.id,
      productName: item.storeProduct.product.name,
      unit: item.storeProduct.product.unit || "piece",
      quantity: item.quantity,
      priceMinor: item.storeProduct.priceMinor,
      originalPriceMinor: resolveItemUnitOriginalMinor(
        item.storeProduct.priceMinor,
        item.storeProduct.discountMinor
      ),
      discountMinor: item.storeProduct.discountMinor ?? 0,
      minOrderQuantity: item.storeProduct.minOrderQuantity,
      stockQuantity: item.storeProduct.stockQuantity,
      deliveryEta: item.storeProduct.deliveryEta,
      imageUrl: getProductImageUrl(
        item.storeProduct.product.images?.[0],
        item.storeProduct.product.id,
        FALLBACK_PRODUCT_IMAGE
      ),
      category: item.storeProduct.product.category?.name || "Building Material",
      storeId: item.storeProduct.store.id,
      storeName: item.storeProduct.store.name,
      ...buildBricksCheckoutFields(item.storeProduct, activeAddress)
    }));

    const noteParts: string[] = [];
    if (hasTmtBatches) noteParts.push(TMT_WEIGHBRIDGE_NOTE);
    if (bricksCart.batches.some((b) => b.showBreakageNote)) {
      noteParts.push(BRICKS_BREAKAGE_NOTE);
    }
    if (hasCementBatches) noteParts.push(CEMENT_MONSOON_STORAGE_NOTE);

    navigate("/checkout", {
      state: {
        cartItems: [
          ...tmtCheckoutItems,
          ...bricksCheckoutItems,
          ...cementCheckoutItems,
          ...plumbingCheckoutItems,
          ...electricalCheckoutItems,
          ...paintCheckoutItems,
          ...dbCheckoutItems
        ],
        hasTmtItems: hasTmtBatches,
        hasBricksItems: hasBricksBatches,
        hasCementItems: hasCementBatches,
        hasPlumbingItems: hasPlumbingBatches,
        hasElectricalItems: hasElectricalBatches,
        hasPaintItems: hasPaintBatches,
        initialNotes: noteParts.length > 0 ? noteParts.join(" | ") : undefined
      }
    });
  };

  const handleClearCart = () => {
    const ids = cart.data?.items.map((i) => i.id) ?? [];
    tmtCart.clearAll();
    bricksCart.clearAll();
    cementCart.clearAll();
    plumbingCart.clearAll();
    electricalCart.clearAll();
    paintsCart.clearAll();
    if (ids.length === 0) {
      setShowClearConfirm(false);
      return;
    }
    clearCart.mutate(ids, {
      onSuccess: () => setShowClearConfirm(false),
    });
  };

  // ─── Render states ──────────────────────────────────────────────────────────

  const isAuthError =
    cart.error &&
    (String(cart.error).includes("401") ||
      String(cart.error).includes("Unauthorized") ||
      String(cart.error).includes("AUTH") ||
      (cart.error as any)?.status === 401);

  return (
    <>
      <main className="mx-auto max-w-7xl px-4 py-5 sm:py-8 lg:px-6 pb-32 lg:pb-8">
        {/* Page header */}
        <div className="mb-5 sm:mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-etukas-black">Shopping Cart</h1>
            {hasAnyItems && (
              <p className="mt-1 text-sm text-gray-500">
                {combinedItemCount} {combinedItemCount === 1 ? "item" : "items"}
                {hasTmtBatches ? ` • ${tmtCart.summary.totalTons.toFixed(2)} Tons TMT Steel` : ""}
                {hasBricksBatches ? ` • ${bricksCart.summary.totalPieces.toLocaleString("en-IN")} Bricks/Blocks` : ""}
                {hasCementBatches ? ` • ${cementCart.summary.totalBags} Cement Bags (${cementCart.summary.totalTons.toFixed(2)} MT)` : ""}
              </p>
            )}
          </div>

          {/* Clear cart button */}
          {hasAnyItems && (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-500 transition hover:border-red-200 hover:bg-red-50 hover:text-etukas-red"
            >
              <Trash2 size={14} />
              Clear Cart
            </button>
          )}
        </div>

        {/* Booked Service Requests Tracker Banner (only when signed-in customer has bookings) */}
        {currentUser && totalServiceBookingsCount > 0 && (
          <div className="mb-5 rounded-2xl border border-orange-200 bg-orange-50/70 p-3.5 sm:p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                  <Wrench size={16} />
                </span>
                <div>
                  <p className="text-xs font-bold text-gray-900">
                    Booked Technicians &amp; Professionals Services
                  </p>
                  <p className="text-[11px] text-gray-600">
                    {activeServiceBookingsCount > 0
                      ? `${activeServiceBookingsCount} active service ${activeServiceBookingsCount === 1 ? "booking" : "bookings"} — track appointment status and completion PIN.`
                      : `${totalServiceBookingsCount} booked ${totalServiceBookingsCount === 1 ? "service" : "services"} — view history or leave a review.`}
                  </p>
                </div>
              </div>
              <Link
                to="/account?tab=services"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-orange-600 transition active:scale-95"
              >
                <span>View Booked Services</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        )}

        {/* Content area */}
        {cart.isLoading && !hasTmtBatches && !hasBricksBatches && !hasCementBatches && !hasPlumbingBatches && !hasElectricalBatches && !hasPaintBatches ? (
          <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
            <CartSkeleton />
            <div className="hidden lg:block">
              <div className="h-96 animate-pulse rounded-2xl bg-gray-100" />
            </div>
          </div>
        ) : (!currentUser || isAuthError) && !hasTmtBatches && !hasBricksBatches && !hasCementBatches && !hasPlumbingBatches && !hasElectricalBatches && !hasPaintBatches ? (
          <SignInPrompt />
        ) : cart.error && !hasTmtBatches && !hasBricksBatches && !hasCementBatches && !hasPlumbingBatches && !hasElectricalBatches && !hasPaintBatches && !isAuthError ? (
          <CartError onRetry={() => cart.refetch()} />
        ) : !hasAnyItems ? (
          <EmptyCart />
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
            {/* ── Left: TMT Steel Batches + Bricks Batches + Cement Batches + Seller-grouped items ── */}
            <div className="space-y-6">
              {tmtCart.batches.map((batch) => (
                <TmtCartBatchCard
                  key={batch.id}
                  batch={batch}
                  onUpdateLineQuantity={tmtCart.updateLineQuantity}
                  onRemoveBatch={tmtCart.removeBatch}
                />
              ))}

              {bricksCart.batches.map((batch) => (
                <BricksCartBatchCard
                  key={batch.id}
                  batch={batch}
                  onUpdateLineQuantity={bricksCart.updateLineQuantity}
                  onUpdateAddonQuantity={bricksCart.updateAddonQuantity}
                  onRemoveBatch={bricksCart.removeBatch}
                />
              ))}

              {cementCart.batches.map((batch) => (
                <CementCartBatchCard
                  key={batch.id}
                  batch={batch}
                  onUpdateLineQuantity={cementCart.updateLineQuantity}
                  onSetUnloading={cementCart.setBatchUnloading}
                  onRemoveBatch={cementCart.removeBatch}
                />
              ))}

              {plumbingCart.batches.map((batch) => (
                <PlumbingCartBatchCard
                  key={batch.id}
                  batch={batch}
                  onUpdateLineQuantity={plumbingCart.updateLineQuantity}
                  onRemoveBatch={plumbingCart.removeBatch}
                />
              ))}

              {electricalCart.batches.map((batch) => (
                <ElectricalCartBatchCard
                  key={batch.id}
                  batch={batch}
                  onUpdateLineQuantity={electricalCart.updateLineQuantity}
                  onRemoveBatch={electricalCart.removeBatch}
                />
              ))}

              {paintsCart.batches.map((batch) => (
                <PaintCartBatchCard
                  key={batch.id}
                  batch={batch}
                  onUpdateLineQuantity={paintsCart.updateLineQuantity}
                  onRemoveBatch={paintsCart.removeBatch}
                />
              ))}

              {sellerGroups.map((group, idx) => (
                <SellerGroupSection key={group.storeId} group={group} index={idx} />
              ))}

              {/* Complementary Construction Suggestions */}
              {suggestionContext.sourceCategories.length > 0 && (
                <ComplementaryProductsStrip
                  sourceCategories={suggestionContext.sourceCategories}
                  excludeProductIds={suggestionContext.excludeProductIds}
                  cartStoreIds={suggestionContext.cartStoreIds}
                  title="Complete Your Construction Order"
                  subtitle="In-stock materials frequently ordered together for your site"
                />
              )}

              {hasAnyItems && (
                <NearbyProsStrip
                  tradeSlug={
                    hasPlumbingBatches
                      ? "plumber"
                      : hasElectricalBatches
                      ? "electrician"
                      : hasPaintBatches
                      ? "painter"
                      : "mason-worker"
                  }
                />
              )}

              {/* Continue shopping – desktop */}
              <div className="hidden lg:block">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-etukas-red hover:underline"
                >
                  ← Continue Shopping
                </Link>
              </div>
            </div>

            {/* ── Right: Order Summary (sticky on desktop) ── */}
            <div className="hidden lg:block">
              <div className="sticky top-[calc(var(--etukas-header-height,64px)+1rem)] space-y-3">
                {hasUnlinkedBatch ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-700" />
                      <span>
                        Remove reference-only items ({unlinkedBatches.join(", ")}) or select a verified local seller before checkout.
                      </span>
                    </div>
                  </div>
                ) : null}
                <OrderSummary
                  cart={combinedSummaryCart}
                  itemCount={combinedItemCount}
                  totalQty={combinedTotalQty}
                  onCheckout={handleCheckout}
                  checkoutDisabled={!hasAnyItems || hasUnlinkedBatch}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Mobile sticky checkout bar */}
      {hasAnyItems && (
        <MobileStickyBar
          total={combinedCartTotals.totalMinor}
          itemCount={combinedItemCount}
          onCheckout={handleCheckout}
          disabled={hasUnlinkedBatch}
        />
      )}

      {/* Clear cart confirmation dialog */}
      <ConfirmDialog
        open={showClearConfirm}
        title="Clear your entire cart?"
        description="All items from all sellers will be removed. This action cannot be undone."
        confirmLabel="Yes, clear cart"
        variant="danger"
        loading={clearCart.isPending}
        onConfirm={handleClearCart}
        onCancel={() => setShowClearConfirm(false)}
      />
    </>
  );
}
