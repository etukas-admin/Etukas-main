import { useState, useMemo, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Phone,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Tag,
  CreditCard,
  Banknote,
  Smartphone,
  Building2,
  Lock,
  Sparkles,
  Check,
  ShoppingBag,
  Clock,
  FileText
} from "lucide-react";
import {
  AUTH_CHANGE_EVENT,
  marketplaceApi,
  getStoredUser,
  getProductImageUrl,
  type Cart,
  type OrderRecord,
  type CheckoutInput,
  type User
} from "../../services/api";
import { useCartQuery } from "../cart/useCart";
import { clearTmtCartBatches } from "../tmt/tmtCartStore";
import { clearBricksCartBatches } from "../bricks/bricksCartStore";
import { buildBricksCheckoutFields } from "../bricks/bricksCheckoutHelper";
import { clearCementCartBatches } from "../cement/cementCartStore";
import { clearPlumbingCartBatches } from "../plumbing/plumbingCartStore";
import { clearElectricalCartBatches } from "../electricals/electricalCartStore";
import { clearPaintsCartBatches } from "../paints/paintsCartStore";
import { getSelectedAddress, DEFAULT_CONSTRUCTION_SITE, type DeliveryAddress } from "../location/locationStore";
import { FALLBACK_PRODUCT_IMAGE } from "../../utils/imageFallback";
import { formatMoney } from "../../lib/utils";
import { OrderConfirmedView } from "./OrderConfirmedView";
import { CheckoutItemCard } from "./CheckoutItemCard";
import {
  clearPendingCheckout,
  computeCheckoutPricing,
  isValidGstin,
  normalizeCheckoutItem,
  readPendingCheckout,
  resolveItemUnitOriginalMinor,
  savePendingCheckout,
  type NormalizedCheckoutItem
} from "./checkoutUtils";

function mapDbCartItemToCheckoutItem(
  item: Cart["items"][number],
  selectedAddress: DeliveryAddress | null
): NormalizedCheckoutItem {
  const unitPriceMinor = item.storeProduct.priceMinor;
  const discountMinor = item.storeProduct.discountMinor ?? 0;
  return normalizeCheckoutItem({
    id: item.id,
    storeProductId: item.storeProduct.id,
    productName: item.storeProduct.product.name,
    unit: item.storeProduct.product.unit || "piece",
    quantity: item.quantity,
    priceMinor: unitPriceMinor,
    originalPriceMinor: resolveItemUnitOriginalMinor(unitPriceMinor, discountMinor),
    discountMinor,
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
    storeName: item.storeProduct.store.name || "Etukas Verified Partner Store",
    ...buildBricksCheckoutFields(item.storeProduct, selectedAddress)
  });
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as {
    directItem?: any;
    cartItems?: any[];
    hasTmtItems?: boolean;
    hasBricksItems?: boolean;
    hasCementItems?: boolean;
    hasPlumbingItems?: boolean;
    hasElectricalItems?: boolean;
    hasPaintItems?: boolean;
    initialNotes?: string;
  } | null) ?? null;

  const hasRouteItems = Boolean(
    routeState?.directItem ||
      (Array.isArray(routeState?.cartItems) && routeState.cartItems.length > 0)
  );
  const restoredPending = useMemo(
    () => (hasRouteItems ? null : readPendingCheckout()),
    [hasRouteItems, location.state]
  );

  const directItem = routeState?.directItem ?? restoredPending?.directItem;
  const stateCartItems =
    Array.isArray(routeState?.cartItems) && routeState.cartItems.length > 0
      ? routeState.cartItems
      : restoredPending?.cartItems;
  const checkoutFlags = {
    hasTmtItems: Boolean(routeState?.hasTmtItems ?? restoredPending?.hasTmtItems),
    hasBricksItems: Boolean(routeState?.hasBricksItems ?? restoredPending?.hasBricksItems),
    hasCementItems: Boolean(routeState?.hasCementItems ?? restoredPending?.hasCementItems),
    hasPlumbingItems: Boolean(routeState?.hasPlumbingItems ?? restoredPending?.hasPlumbingItems),
    hasElectricalItems: Boolean(
      routeState?.hasElectricalItems ?? restoredPending?.hasElectricalItems
    ),
    hasPaintItems: Boolean(routeState?.hasPaintItems ?? restoredPending?.hasPaintItems)
  };
  const initialNotes = (routeState?.initialNotes ?? restoredPending?.initialNotes) as
    | string
    | undefined;

  const queryClient = useQueryClient();
  const cartQuery = useCartQuery();
  const [currentUser, setCurrentUser] = useState<User | null>(() => getStoredUser());

  useEffect(() => {
    const syncAuth = () => setCurrentUser(getStoredUser());
    window.addEventListener(AUTH_CHANGE_EVENT, syncAuth);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, syncAuth);
  }, []);

  // Persist pending checkout for guests so items survive /login and /register
  useEffect(() => {
    if (!currentUser && hasRouteItems) {
      savePendingCheckout({
        directItem: routeState?.directItem
          ? normalizeCheckoutItem(routeState.directItem)
          : undefined,
        cartItems:
          Array.isArray(routeState?.cartItems) && routeState.cartItems.length > 0
            ? routeState.cartItems.map((it) => normalizeCheckoutItem(it))
            : undefined,
        ...checkoutFlags,
        initialNotes
      });
    } else if (currentUser && hasRouteItems) {
      clearPendingCheckout();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, hasRouteItems, location.state]);

  // ─── Address State ───
  const initialAddress = useMemo(() => {
    const loc = getSelectedAddress() || DEFAULT_CONSTRUCTION_SITE;
    return {
      contactName: currentUser?.name || loc.recipient || "",
      mobile: currentUser?.mobile || "",
      line1: loc.line1 || "",
      line2: loc.line2 || "",
      landmark: loc.landmark || "",
      city: loc.city || "",
      state: loc.state || "",
      postalCode: loc.postalCode || "",
      label: (loc.label as string) || "Home",
      latitude: loc.latitude,
      longitude: loc.longitude
    };
  }, [currentUser]);

  const [address, setAddress] = useState(initialAddress);
  const [isEditingAddress, setIsEditingAddress] = useState(false);

  // Fill blank contact details after sign-in
  useEffect(() => {
    if (!currentUser) return;
    setAddress((prev) => ({
      ...prev,
      contactName: prev.contactName.trim() ? prev.contactName : currentUser.name || "",
      mobile: prev.mobile.trim() ? prev.mobile : currentUser.mobile || ""
    }));
  }, [currentUser]);

  const isAddressComplete = Boolean(
    address.contactName.trim().length >= 2 &&
      address.mobile.replace(/\D/g, "").length >= 10 &&
      address.line1.trim().length >= 3 &&
      address.city.trim().length >= 2 &&
      address.state.trim().length >= 2 &&
      address.postalCode.trim().length >= 4
  );

  // ─── Step State: 1 = Address, 2 = Confirm details, 3 = Payments ───
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(() =>
    currentUser?.mobile && (getSelectedAddress()?.line1 || DEFAULT_CONSTRUCTION_SITE.line1)
      ? 2
      : 1
  );

  // ─── Item Quantities State ───
  const initialItems = useMemo<NormalizedCheckoutItem[]>(() => {
    if (directItem) {
      return [normalizeCheckoutItem(directItem)];
    }
    if (stateCartItems && Array.isArray(stateCartItems) && stateCartItems.length > 0) {
      return stateCartItems.map((item: any) => normalizeCheckoutItem(item));
    }
    if (cartQuery.data && cartQuery.data.items.length > 0) {
      const selectedAddress = getSelectedAddress();
      return cartQuery.data.items.map((item) =>
        mapDbCartItemToCheckoutItem(item, selectedAddress)
      );
    }
    return [];
  }, [cartQuery.data, directItem, stateCartItems]);

  const [items, setItems] = useState<NormalizedCheckoutItem[]>(initialItems);

  // Sync items when cart data arrives (unless direct buy item or passed cart items were provided)
  useEffect(() => {
    if (directItem) {
      setItems([normalizeCheckoutItem(directItem)]);
      return;
    }
    if (stateCartItems && Array.isArray(stateCartItems) && stateCartItems.length > 0) {
      return;
    }
    if (cartQuery.data && cartQuery.data.items.length > 0) {
      const selectedAddress = getSelectedAddress();
      setItems(
        cartQuery.data.items.map((item) =>
          mapDbCartItemToCheckoutItem(item, selectedAddress)
        )
      );
    }
  }, [cartQuery.data, directItem, stateCartItems]);

  const updateItemQty = (id: string, newQty: number) => {
    if (newQty < 1) return;
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const clamped =
          it.stockQuantity !== undefined ? Math.min(newQty, it.stockQuantity) : newQty;
        return { ...it, quantity: Math.max(1, clamped) };
      })
    );
  };

  // ─── GSTIN, Summary & Notes State ───
  const [showGstinForm, setShowGstinForm] = useState(false);
  const [gstinDraft, setGstinDraft] = useState("");
  const [gstinError, setGstinError] = useState<string | null>(null);
  const [gstinNumber, setGstinNumber] = useState("");
  const [orderNotes, setOrderNotes] = useState(initialNotes || "");
  const [showStep3Summary, setShowStep3Summary] = useState(false);

  // ─── Payment Selection State (COD Enabled & Active First!) ───
  const [selectedPayment, setSelectedPayment] = useState<
    "COD" | "UPI" | "CARD" | "EMI" | "NET_BANKING"
  >("COD");
  const [isCodExpanded, setIsCodExpanded] = useState(true);

  // ─── Placed Order State ───
  const [placedOrder, setPlacedOrder] = useState<OrderRecord | null>(null);

  const resolvedPricing = useMemo(() => computeCheckoutPricing(items), [items]);

  const {
    sellingPriceMinor,
    unloadingTotalMinor,
    discountMinor,
    protectPromiseFeeMinor,
    deliveryFeeMinor,
    totalAmountMinor,
    totalSavingsMinor
  } = resolvedPricing;

  // ─── Order Creation Mutation ───
  const orderMutation = useMutation({
    mutationFn: async (payload: CheckoutInput) => {
      const res = await marketplaceApi.createOrder(payload);
      return res;
    },
    onSuccess: (data) => {
      clearPendingCheckout();
      if (!directItem) {
        if (checkoutFlags.hasTmtItems) {
          clearTmtCartBatches();
        }
        if (checkoutFlags.hasBricksItems) {
          clearBricksCartBatches();
        }
        if (checkoutFlags.hasCementItems) {
          clearCementCartBatches();
        }
        if (checkoutFlags.hasPlumbingItems) {
          clearPlumbingCartBatches();
        }
        if (checkoutFlags.hasElectricalItems) {
          clearElectricalCartBatches();
        }
        if (checkoutFlags.hasPaintItems) {
          clearPaintsCartBatches();
        }
      }
      setPlacedOrder(data.order);
      void queryClient.invalidateQueries({ queryKey: ["cart"] });
      void queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      void queryClient.invalidateQueries({ queryKey: ["partner-orders"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      const targetId = data.order.orderNumber || data.order.id;
      navigate(`/order-confirmed/${encodeURIComponent(targetId)}`, {
        replace: true,
        state: { initialOrder: data.order }
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });

  const handlePlaceOrder = () => {
    if (!getStoredUser()) {
      savePendingCheckout({
        directItem: directItem ? normalizeCheckoutItem(directItem) : undefined,
        cartItems:
          !directItem && items.length > 0 ? items : undefined,
        ...checkoutFlags,
        initialNotes: orderNotes || initialNotes
      });
      navigate("/login", {
        state: {
          returnTo: "/checkout",
          toastMessage: "Your session expired. Please sign in to place your order."
        }
      });
      return;
    }

    if (!isAddressComplete) {
      setCurrentStep(1);
      return;
    }

    const payload: CheckoutInput = {
      paymentMethod: "COD",
      deliveryAddress: {
        contactName: address.contactName.trim(),
        mobile: address.mobile.trim(),
        line1: address.line1.trim(),
        line2: address.line2?.trim() || undefined,
        city: address.city.trim(),
        state: address.state.trim(),
        postalCode: address.postalCode.trim(),
        landmark: address.landmark?.trim() || undefined,
        label: address.label || "Home",
        latitude: address.latitude,
        longitude: address.longitude
      },
      items: items.map((it) => ({
        storeProductId: it.storeProductId,
        variantId: it.variantId,
        variantLabel: it.variantLabel,
        brandSlug: it.brandSlug,
        grade: it.grade,
        plumbingSkuId: it.plumbingSkuId,
        plumbingFamilyId: it.plumbingFamilyId,
        electricalSkuId: it.electricalSkuId,
        electricalFamilyId: it.electricalFamilyId,
        paintSkuId: it.paintSkuId,
        paintFamilyId: it.paintFamilyId,
        shadeCode: it.shadeCode,
        shadeName: it.shadeName,
        shadeConfirmationId: it.shadeConfirmationId,
        selectedVariantOption: it.selectedVariantOption,
        partnerId: it.partnerId,
        leadTimeHours: it.leadTimeHours,
        packaging: it.packaging,
        includeUnloading: it.includeUnloading,
        unloadingFloor: it.unloadingFloor,
        upperFloorNumber: it.upperFloorNumber,
        productName: it.productName,
        unit: it.unit,
        quantity: it.quantity,
        imageUrl: it.imageUrl,
        category: it.category,
        storeId: it.storeId,
        storeName: it.storeName
      })),
      gstin: gstinNumber || undefined,
      notes: orderNotes || undefined
    };

    orderMutation.mutate(payload);
  };

  // If order is placed, show OrderConfirmedView
  if (placedOrder) {
    return <OrderConfirmedView order={placedOrder} />;
  }

  // Gate checkout immediately for guests (preserve items across /login and /register)
  if (!currentUser) {
    const firstItem = items[0];
    const extraCount = Math.max(0, items.length - 1);
    const goToLogin = () => {
      if (items.length > 0) {
        savePendingCheckout({
          directItem: directItem ? normalizeCheckoutItem(directItem) : undefined,
          cartItems: !directItem ? items : undefined,
          ...checkoutFlags,
          initialNotes: orderNotes || initialNotes
        });
      }
      navigate("/login", {
        state: {
          returnTo: "/checkout",
          toastMessage: "Please sign in to complete your order."
        }
      });
    };
    const goToRegister = () => {
      if (items.length > 0) {
        savePendingCheckout({
          directItem: directItem ? normalizeCheckoutItem(directItem) : undefined,
          cartItems: !directItem ? items : undefined,
          ...checkoutFlags,
          initialNotes: orderNotes || initialNotes
        });
      }
      navigate("/register", { state: { returnTo: "/checkout" } });
    };

    return (
      <div className="min-h-screen bg-[#f1f2f4] text-gray-900">
        <header className="sticky top-0 z-40 border-b border-gray-200 bg-white shadow-2xs">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-3 py-3 sm:px-6">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-xs sm:text-sm font-bold text-gray-800 hover:bg-gray-100 active:scale-95 transition"
              aria-label="Back"
            >
              <ArrowLeft size={19} />
              <span>Back</span>
            </button>
            <span className="font-mono text-xs font-black tracking-wide text-etukas-red uppercase">
              Etukas Checkout
            </span>
          </div>
        </header>

        <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-10 sm:py-16">
          <div className="w-full rounded-3xl border border-gray-200 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-etukas-red">
              <Lock size={30} />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                Sign in to place your order
              </h1>
              <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
                Sign in or create a customer account to confirm your delivery address, track live updates, and complete your order.
              </p>
            </div>

            {firstItem && (
              <div className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-gray-50 p-3 text-left">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-white p-1 flex items-center justify-center">
                  <img
                    src={firstItem.imageUrl}
                    alt={firstItem.productName}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Saved for checkout ({items.length} {items.length === 1 ? "item" : "items"})
                  </p>
                  <p className="truncate text-xs sm:text-sm font-extrabold text-gray-900">
                    {firstItem.productName}
                    {extraCount > 0 ? ` +${extraCount} more` : ""}
                  </p>
                  <p className="text-xs font-bold text-gray-600 tabular-nums">
                    Total: {formatMoney(totalAmountMinor)}
                  </p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={goToLogin}
                className="w-full min-h-[44px] rounded-2xl bg-etukas-red px-5 py-3 text-sm font-black text-white shadow-md hover:bg-red-700 active:scale-95 transition"
              >
                Sign In to Continue
              </button>
              <button
                type="button"
                onClick={goToRegister}
                className="w-full min-h-[44px] rounded-2xl border border-gray-300 bg-white px-5 py-3 text-sm font-bold text-gray-900 hover:bg-gray-50 active:scale-95 transition"
              >
                Create Customer Account
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (items.length === 0 && !cartQuery.isLoading) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-etukas-red">
          <ShoppingBag size={36} />
        </div>
        <h1 className="text-xl font-black text-gray-900">Your checkout cart is empty</h1>
        <p className="mt-2 text-sm text-gray-500">
          Add building materials from verified local suppliers before proceeding to checkout.
        </p>
        <Link
          to="/products"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-etukas-red px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700"
        >
          Browse Materials
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f1f2f4] pb-28 sm:pb-16 text-gray-900">
      {/* ─── Top Header (Flipkart Style matching Screenshot 1 & 3) ─── */}
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-2xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-3 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (currentStep === 3) setCurrentStep(2);
                else if (currentStep === 2) setCurrentStep(1);
                else navigate(-1);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 active:scale-95 transition"
              aria-label="Back"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-black text-gray-900">
                {currentStep === 1
                  ? "Select Delivery Address"
                  : currentStep === 2
                  ? "Confirm details"
                  : "Payments"}
              </h1>
              {currentStep === 3 && (
                <p className="text-[11px] font-semibold text-gray-500">Step 3 of 3</p>
              )}
            </div>
          </div>

          {currentStep === 3 ? (
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
              <Lock size={13} className="text-emerald-600" />
              <span>100% Secure</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <img src="/etukas-logo.png" alt="Etukas" className="h-6 w-auto object-contain hidden sm:block" onError={(e) => { (e.target as HTMLElement).style.display = "none"; }} />
              <span className="font-mono text-xs font-black text-etukas-red uppercase">Etukas Checkout</span>
            </div>
          )}
        </div>

        {/* ─── 3-Step Stepper Header (Flipkart Style matching Screenshot 1) ─── */}
        <div className="bg-white border-t border-gray-100 px-4 py-2.5">
          <div className="mx-auto flex max-w-md items-center justify-between text-xs">
            {/* Step 1: Address */}
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="flex flex-col items-center gap-1 group"
            >
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition ${
                  currentStep > 1
                    ? "bg-emerald-600 text-white"
                    : currentStep === 1
                    ? "bg-etukas-red text-white ring-2 ring-red-100"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {currentStep > 1 ? <Check size={13} /> : "1"}
              </div>
              <span className={`text-[11px] font-bold ${currentStep === 1 ? "text-etukas-red" : "text-gray-700"}`}>
                Address
              </span>
            </button>

            {/* Connecting Line 1-2 */}
            <div className={`h-0.5 flex-1 mx-2 transition ${currentStep >= 2 ? "bg-etukas-red" : "bg-gray-200"}`} />

            {/* Step 2: Confirm details */}
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="flex flex-col items-center gap-1 group"
            >
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition ${
                  currentStep > 2
                    ? "bg-emerald-600 text-white"
                    : currentStep === 2
                    ? "bg-etukas-red text-white ring-2 ring-red-100"
                    : "bg-gray-100 text-gray-500"
                }`}
              >
                {currentStep > 2 ? <Check size={13} /> : "2"}
              </div>
              <span className={`text-[11px] font-bold ${currentStep === 2 ? "text-etukas-red" : "text-gray-700"}`}>
                Confirm details
              </span>
            </button>

            {/* Connecting Line 2-3 */}
            <div className={`h-0.5 flex-1 mx-2 transition ${currentStep >= 3 ? "bg-etukas-red" : "bg-gray-200"}`} />

            {/* Step 3: Payment */}
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="flex flex-col items-center gap-1 group"
            >
              <div
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition ${
                  currentStep === 3
                    ? "bg-etukas-red text-white ring-2 ring-red-100"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                3
              </div>
              <span className={`text-[11px] font-bold ${currentStep === 3 ? "text-etukas-red" : "text-gray-400"}`}>
                Payment
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ─── Main Content Container ─── */}
      <main className="mx-auto max-w-4xl px-2.5 py-4 sm:px-6 space-y-4">

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 1: ADDRESS SELECTION & EDITING                               */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 1 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-xs">
              <h2 className="text-base font-extrabold text-gray-900 mb-3">
                Select or Edit Delivery Address
              </h2>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  setAddress({
                    contactName: String(form.get("contactName") || address.contactName),
                    mobile: String(form.get("mobile") || address.mobile),
                    line1: String(form.get("line1") || address.line1),
                    line2: String(form.get("line2") || address.line2),
                    landmark: String(form.get("landmark") || address.landmark),
                    city: String(form.get("city") || address.city),
                    state: String(form.get("state") || address.state),
                    postalCode: String(form.get("postalCode") || address.postalCode),
                    label: String(form.get("label") || address.label),
                    latitude: address.latitude,
                    longitude: address.longitude
                  });
                  setIsEditingAddress(false);
                  setCurrentStep(2);
                }}
                className="space-y-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block text-xs font-bold text-gray-700">
                    Contact Person Name *
                    <input
                      name="contactName"
                      required
                      defaultValue={address.contactName}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                      placeholder="e.g. Nagu Bandaru / Site Engineer"
                    />
                  </label>
                  <label className="block text-xs font-bold text-gray-700">
                    Phone Number *
                    <input
                      name="mobile"
                      type="tel"
                      required
                      defaultValue={address.mobile}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                      placeholder="e.g. 6303686125"
                    />
                  </label>
                </div>

                <label className="block text-xs font-bold text-gray-700">
                  Flat, House no., Building, Company, Site *
                  <input
                    name="line1"
                    required
                    defaultValue={address.line1}
                    className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                    placeholder="e.g. 2-7, Gidajam, Near Cool Drinks Shop"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block text-xs font-bold text-gray-700">
                    Area, Street, Sector, Village
                    <input
                      name="line2"
                      defaultValue={address.line2}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                      placeholder="e.g. Karapa Road, Gidajam"
                    />
                  </label>
                  <label className="block text-xs font-bold text-gray-700">
                    Landmark
                    <input
                      name="landmark"
                      defaultValue={address.landmark}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                      placeholder="e.g. Near Panchayat Bhavan"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block text-xs font-bold text-gray-700">
                    City *
                    <input
                      name="city"
                      required
                      defaultValue={address.city}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                    />
                  </label>
                  <label className="block text-xs font-bold text-gray-700">
                    State *
                    <input
                      name="state"
                      required
                      defaultValue={address.state}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                    />
                  </label>
                  <label className="block text-xs font-bold text-gray-700">
                    Pincode *
                    <input
                      name="postalCode"
                      required
                      defaultValue={address.postalCode}
                      className="mt-1 h-10 w-full rounded-xl border border-gray-300 px-3 text-xs outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                    />
                  </label>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-etukas-red py-3 text-sm font-black text-white shadow-md hover:bg-red-700 active:scale-95 transition"
                  >
                    Deliver to this address &amp; Continue →
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 2: CONFIRM DETAILS (Flipkart Style matching Screenshot 1 & 2) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 2 && (
          <div className="space-y-3.5 animate-fadeIn">
            {/* Section: Delivering to Card (Screenshot 1) */}
            <div className="space-y-1.5">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-gray-700">
                Delivering to
              </h2>

              <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gray-100 text-gray-700">
                      <Building2 size={15} />
                    </span>
                    <h3 className="font-extrabold text-gray-900 text-sm sm:text-base">
                      {address.contactName}
                    </h3>
                  </div>

                  {/* Change Button in Blue (Screenshot 1) */}
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="text-xs sm:text-sm font-bold text-blue-600 hover:text-blue-800 hover:underline"
                  >
                    Change
                  </button>
                </div>

                <p className="mt-2 text-xs sm:text-sm text-gray-600 leading-relaxed">
                  {address.line1}, {address.line2 ? `${address.line2}, ` : ""}
                  {address.landmark ? `${address.landmark}, ` : ""}
                  {address.city}, {address.state} - {address.postalCode}
                </p>

                <div className="mt-2 flex items-center gap-1.5 text-xs font-mono font-semibold text-gray-700">
                  <Phone size={13} className="text-gray-500" />
                  <span>{address.mobile}</span>
                </div>
              </div>
            </div>

            {/* Reusable Product Item Cards */}
            <div className="space-y-3">
              {items.map((item) => {
                const effectiveItemPriceMinor =
                  resolvedPricing.effectivePriceByItemId.get(item.id) ?? item.priceMinor;
                const canDecrementItem =
                  resolvedPricing.canDecrementByItemId.get(item.id) ??
                  item.quantity > item.minOrderQuantity;
                const canIncrementItem =
                  resolvedPricing.canIncrementByItemId.get(item.id) ?? true;
                return (
                  <CheckoutItemCard
                    key={item.id}
                    item={item}
                    effectiveUnitPriceMinor={effectiveItemPriceMinor}
                    canDecrement={canDecrementItem}
                    canIncrement={canIncrementItem}
                    onQuantityChange={(nextQty) => updateItemQty(item.id, nextQty)}
                  />
                );
              })}
            </div>

            {/* Site Delivery Instructions / Notes */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs space-y-2">
              <label
                htmlFor="checkout-order-notes"
                className="flex items-center gap-2 text-xs font-bold text-gray-900"
              >
                <FileText size={14} className="text-etukas-red shrink-0" />
                <span>Site Delivery Instructions (Optional)</span>
              </label>
              <textarea
                id="checkout-order-notes"
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="e.g. Unload near gate, call site engineer 30 mins before arrival, tractor road width notes..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs text-gray-800 outline-none focus:border-etukas-red focus:bg-white focus:ring-1 focus:ring-etukas-red resize-none"
              />
            </div>

            {/* Price Details Section */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
              <h3 className="font-extrabold text-sm sm:text-base text-gray-900 border-b border-gray-100 pb-2.5">
                Price Details
              </h3>

              <div className="space-y-2 text-xs sm:text-sm text-gray-600 tabular-nums">
                <div className="flex justify-between">
                  <span>
                    {discountMinor > 0
                      ? "List Price (incl. of all taxes)"
                      : "Items Subtotal (incl. of all taxes)"}
                  </span>
                  <span className="font-semibold text-gray-900">{formatMoney(sellingPriceMinor)}</span>
                </div>
                {discountMinor > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Partner Discount</span>
                    <span className="font-bold">-{formatMoney(discountMinor)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Protect Promise &amp; Handling Fee</span>
                  <span className="font-semibold text-gray-900">{formatMoney(protectPromiseFeeMinor)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span className={`font-semibold ${deliveryFeeMinor === 0 ? "text-emerald-700" : "text-gray-900"}`}>
                    {deliveryFeeMinor === 0 ? "FREE" : formatMoney(deliveryFeeMinor)}
                  </span>
                </div>
                {unloadingTotalMinor > 0 ? (
                  <div className="flex justify-between">
                    <span>Site Unloading &amp; Floor Shifting</span>
                    <span className="font-semibold text-gray-900">
                      {formatMoney(unloadingTotalMinor)}
                    </span>
                  </div>
                ) : null}

                <div className="flex justify-between border-t border-gray-200 pt-2.5 text-sm sm:text-base font-black text-gray-900">
                  <span>Total Amount</span>
                  <span>{formatMoney(totalAmountMinor)}</span>
                </div>
              </div>

              {/* Green Savings Banner — shown only when real savings exist */}
              {totalSavingsMinor > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 tabular-nums">
                  <Sparkles size={14} className="text-emerald-600 shrink-0" />
                  <span>You'll save {formatMoney(totalSavingsMinor)} on this order</span>
                </div>
              )}

              {/* Safe and secure payments trust badge */}
              <div className="flex items-center gap-2 rounded-xl bg-gray-50 p-2.5 text-[11px] text-gray-600">
                <ShieldCheck size={18} className="text-gray-500 shrink-0" />
                <span>Safe and secure site fulfillment. 100% authentic building materials.</span>
              </div>

              {/* Inline Collapsible GST Input Credit Option */}
              <div className="rounded-xl border border-dashed border-gray-300 p-3 bg-gray-50/50 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900">
                      Add GSTIN for B2B input tax invoice
                    </p>
                    {gstinNumber && (
                      <p className="font-mono text-xs font-bold text-emerald-700 mt-0.5">
                        GSTIN: {gstinNumber}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {gstinNumber && !showGstinForm && (
                      <button
                        type="button"
                        onClick={() => {
                          setGstinNumber("");
                          setGstinDraft("");
                          setGstinError(null);
                        }}
                        className="text-[11px] font-semibold text-gray-500 hover:text-red-600"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setGstinDraft(gstinNumber);
                        setGstinError(null);
                        setShowGstinForm((prev) => !prev);
                      }}
                      className="text-xs font-bold text-blue-700 underline"
                    >
                      {showGstinForm
                        ? "Cancel"
                        : gstinNumber
                        ? "Change GSTIN"
                        : "Add GSTIN"}
                    </button>
                  </div>
                </div>

                {showGstinForm && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={15}
                      value={gstinDraft}
                      onChange={(e) => {
                        setGstinDraft(e.target.value.toUpperCase());
                        if (gstinError) setGstinError(null);
                      }}
                      placeholder="15-character GSTIN (e.g. 37AAAAA0000A1Z5)"
                      className="h-9 flex-1 rounded-lg border border-gray-300 bg-white px-3 font-mono text-xs uppercase outline-none focus:border-etukas-red focus:ring-1 focus:ring-etukas-red"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const normalized = gstinDraft.trim().toUpperCase();
                        if (!normalized) {
                          setGstinNumber("");
                          setShowGstinForm(false);
                          setGstinError(null);
                          return;
                        }
                        if (!isValidGstin(normalized)) {
                          setGstinError("Enter a valid 15-character alphanumeric GSTIN.");
                          return;
                        }
                        setGstinNumber(normalized);
                        setShowGstinForm(false);
                        setGstinError(null);
                      }}
                      className="h-9 rounded-lg bg-gray-900 px-4 text-xs font-bold text-white hover:bg-black"
                    >
                      Save
                    </button>
                  </div>
                )}
                {gstinError && (
                  <p className="text-[11px] font-semibold text-red-600">{gstinError}</p>
                )}
              </div>

              {/* Terms of Use Disclaimer */}
              <p className="text-[10px] text-gray-400 text-center leading-normal">
                By proceeding, you confirm that you agree to Etukas{" "}
                <Link to="/terms" className="text-blue-600 underline">Terms of Use</Link> and{" "}
                <Link to="/privacy" className="text-blue-600 underline">Privacy Policy</Link>.
              </p>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 3: PAYMENTS (Screenshot 3 - Cash on Delivery FIRST & ACTIVE) */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 3 && (
          <div className="space-y-3.5 animate-fadeIn">
            {/* Interactive Total Amount Breakdown Dropdown */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setShowStep3Summary((prev) => !prev)}
                aria-expanded={showStep3Summary}
                className="flex w-full items-center justify-between p-3.5 text-left"
              >
                <span className="text-xs sm:text-sm font-extrabold text-gray-900 flex items-center gap-1">
                  <span>Total Amount ({items.length} {items.length === 1 ? "item" : "items"})</span>
                  {showStep3Summary ? (
                    <ChevronUp size={16} className="text-gray-600" />
                  ) : (
                    <ChevronDown size={16} className="text-gray-600" />
                  )}
                </span>
                <span className="text-base sm:text-lg font-black text-gray-900 tabular-nums">
                  {formatMoney(totalAmountMinor)}
                </span>
              </button>

              {showStep3Summary && (
                <div className="border-t border-blue-200/80 bg-white/80 px-3.5 py-2.5 space-y-1.5 text-xs text-gray-700 tabular-nums">
                  <div className="flex justify-between">
                    <span>{discountMinor > 0 ? "List Price" : "Items Subtotal"}</span>
                    <span className="font-semibold text-gray-900">{formatMoney(sellingPriceMinor)}</span>
                  </div>
                  {discountMinor > 0 && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Partner Discount</span>
                      <span className="font-bold">-{formatMoney(discountMinor)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Protect Promise &amp; Handling Fee</span>
                    <span className="font-semibold text-gray-900">{formatMoney(protectPromiseFeeMinor)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery Charges</span>
                    <span className={`font-semibold ${deliveryFeeMinor === 0 ? "text-emerald-700" : "text-gray-900"}`}>
                      {deliveryFeeMinor === 0 ? "FREE" : formatMoney(deliveryFeeMinor)}
                    </span>
                  </div>
                  {unloadingTotalMinor > 0 && (
                    <div className="flex justify-between">
                      <span>Site Unloading &amp; Floor Shifting</span>
                      <span className="font-semibold text-gray-900">{formatMoney(unloadingTotalMinor)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Instant discount promo banner (Screenshot 3) */}
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold">
              <Tag size={15} className="text-emerald-700 shrink-0" />
              <div>
                <strong>Special Etukas Offer Applied:</strong> Zero upfront payment required on Cash on Delivery orders!
              </div>
            </div>

            {/* Payment Options Accordion */}
            <div className="space-y-2.5">
              {/* ───────────────────────────────────────────────────────────── */}
              {/* REQUIREMENT 2: Cash on Delivery FIRST, ENABLED & ADJUSTED    */}
              {/* ───────────────────────────────────────────────────────────── */}
              <div
                className={`rounded-2xl border-2 transition-all overflow-hidden ${
                  selectedPayment === "COD"
                    ? "border-etukas-red bg-white shadow-sm"
                    : "border-gray-200 bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPayment("COD");
                    setIsCodExpanded(!isCodExpanded);
                  }}
                  className="flex w-full items-center justify-between p-4 text-left font-bold"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                      <Banknote size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-gray-900">Cash on Delivery</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                          Recommended
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 font-normal mt-0.5">
                        Pay cash or UPI directly to driver at site after unloading
                      </p>
                    </div>
                  </div>
                  {isCodExpanded ? (
                    <ChevronUp size={18} className="text-gray-500" />
                  ) : (
                    <ChevronDown size={18} className="text-gray-500" />
                  )}
                </button>

                {isCodExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/70 p-4 space-y-3.5">
                    <p className="text-xs text-gray-600 leading-relaxed">
                      Due to handling costs, a nominal fee of {formatMoney(protectPromiseFeeMinor)} is included for orders placed using Cash on Delivery. Pay at your construction site once material is received and checked.
                    </p>

                    {orderMutation.error && (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
                        {orderMutation.error instanceof Error
                          ? orderMutation.error.message
                          : "Unable to place order. Please review your items and delivery address."}
                      </div>
                    )}

                    {/* Prominent Yellow/Red "Place Order" CTA Button (Screenshot 3) */}
                    <button
                      type="button"
                      disabled={orderMutation.isPending}
                      onClick={handlePlaceOrder}
                      className="w-full rounded-2xl bg-etukas-red hover:bg-red-700 text-white py-3.5 px-6 font-black text-sm sm:text-base shadow-md active:scale-98 transition flex items-center justify-center gap-2"
                    >
                      {orderMutation.isPending ? (
                        <>
                          <Clock size={16} className="animate-spin" />
                          <span>Placing Your Order...</span>
                        </>
                      ) : (
                        <span>Place Order</span>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* ───────────────────────────────────────────────────────────── */}
              {/* REMAINING PAYMENT OPTIONS: Placed after COD & Disabled        */}
              {/* ───────────────────────────────────────────────────────────── */}

              {/* UPI */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 opacity-75">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                      <Smartphone size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-gray-700">UPI (GPay / PhonePe / Paytm)</span>
                        <span className="rounded-full bg-gray-100 border border-gray-300 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                          Coming Soon
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Online gateway integration in progress • Use Cash on Delivery
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Credit / Debit Card */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 opacity-75">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-gray-700">Credit / Debit / ATM Card</span>
                        <span className="rounded-full bg-gray-100 border border-gray-300 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                          Coming Soon
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Add &amp; secure cards as per RBI guidelines
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* EMI */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 opacity-75">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                      <Building2 size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-gray-700">EMI &amp; Pay Later</span>
                        <span className="rounded-full bg-gray-100 border border-gray-300 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                          Coming Soon
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Cardless and bank EMIs for bulk site orders
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Banking */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4 opacity-75">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-gray-500">
                      <Building2 size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-gray-700">Net Banking</span>
                        <span className="rounded-full bg-gray-100 border border-gray-300 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                          Coming Soon
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        All Indian Banks supported
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ─── Bottom Floating Sticky Bar ─── */}
      {currentStep === 2 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white shadow-[0_-8px_20px_rgba(0,0,0,0.08)]">
          {/* Green Savings Banner Strip — only when real savings exist */}
          {totalSavingsMinor > 0 && (
            <div className="bg-emerald-50/90 border-b border-emerald-100 px-4 py-1.5 text-center text-[11px] font-bold text-emerald-800 tabular-nums">
              You'll save {formatMoney(totalSavingsMinor)} on this order
            </div>
          )}

          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
            <div className="tabular-nums">
              {totalSavingsMinor > 0 && (
                <div className="text-xs text-gray-400 line-through">
                  {formatMoney(sellingPriceMinor)}
                </div>
              )}
              <div className="text-lg sm:text-xl font-black text-gray-900 tracking-tight">
                {formatMoney(totalAmountMinor)}
              </div>
            </div>

            {/* Etukas Red "Continue" Button */}
            <button
              type="button"
              onClick={() => setCurrentStep(isAddressComplete ? 3 : 1)}
              className="rounded-2xl bg-etukas-red hover:bg-red-700 text-white px-8 sm:px-12 py-3 text-sm font-black shadow-md transition active:scale-95"
            >
              {isAddressComplete ? "Continue" : "Add Delivery Address"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

