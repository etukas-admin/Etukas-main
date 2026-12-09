import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ExternalLink,
  Info,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Truck
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { marketplaceApi } from "../../../services/api";
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import {
  BRICKS_BREAKAGE_NOTE,
  calculateBricksDeliveryChargeInr,
  calculateUnloadingChargeInr,
  cbmToBrass,
  cbmToPieces,
  computeBricksCrossSellItems,
  getApplicableBulkSlab,
  getBricksSubCategoryInfo,
  piecesToCbm,
  recommendBricksVehicle,
  type BricksOrderUom,
  type BricksVariant
} from "../../../types/bricks";
import { BricksVisualBadge } from "../components/BricksVisualBadge";
import { WallAreaCalculatorModal } from "../components/WallAreaCalculatorModal";
import {
  upsertBricksCartBatch,
  useBricksCart,
  type BricksResolvedAddonInput
} from "../bricksCartStore";
import { useBricksCatalog, useBricksItemDetail } from "../useBricksCatalog";
import { useCementBrands } from "../../cement/useCementCatalog";
import { cn } from "../../../lib/utils";

const BRICK_QUICK_PRESETS = [500, 1000, 2000, 3000] as const;
const BLOCK_PIECE_PRESETS = [50, 100, 250, 500] as const;
const BLOCK_CBM_PRESETS = [1, 2.5, 5, 10] as const;

export function BricksOrderMatrixPage() {
  const { categorySlug, itemSlug } = useParams<{
    categorySlug: string;
    itemSlug: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const bricksCart = useBricksCart();

  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    () => searchParams.get("seller") || ""
  );

  useEffect(() => {
    const sellerParam = searchParams.get("seller") || "";
    if (sellerParam && sellerParam !== selectedOfferId) {
      setSelectedOfferId(sellerParam);
    }
  }, [searchParams, selectedOfferId]);
  const [uom, setUom] = useState<BricksOrderUom>("pieces");
  const [piecesByLabel, setPiecesByLabel] = useState<Record<string, number>>({});
  const [cbmDraftByLabel, setCbmDraftByLabel] = useState<Record<string, string>>({});
  const [selectedAddonIds, setSelectedAddonIds] = useState<Record<string, boolean>>({});
  const [addonQtyOverrides, setAddonQtyOverrides] = useState<Record<string, number>>({});
  const [hydratedBatchId, setHydratedBatchId] = useState<string | null>(null);
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const [calcAppliedBanner, setCalcAppliedBanner] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);

  useEffect(() => {
    const syncLocation = () => {
      setActiveAddress(getSelectedAddress());
      setDeliveryLabel(getDeliveryLabel());
    };
    window.addEventListener(ADDRESS_CHANGE_EVENT, syncLocation);
    window.addEventListener("storage", syncLocation);
    return () => {
      window.removeEventListener(ADDRESS_CHANGE_EVENT, syncLocation);
      window.removeEventListener("storage", syncLocation);
    };
  }, []);

  const locationCity = activeAddress?.city || activeAddress?.district;

  const { item: defaultItem, offers, isLoading } = useBricksItemDetail(categorySlug, itemSlug, {
    city: locationCity,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  const item = useMemo(() => {
    if (offers.length > 0 && selectedOfferId) {
      return offers.find((o) => o.store_product_id === selectedOfferId) ?? offers[0] ?? defaultItem;
    }
    return defaultItem;
  }, [defaultItem, offers, selectedOfferId]);

  const hasLiveSeller = Boolean(item?.has_live_seller_listing && item?.store_product_id);

  // Alternate live-seller bricks for fallback suggestions if current item has no seller yet
  const { items: allBricksItems } = useBricksCatalog({
    subCategory: "all",
    city: locationCity,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });
  const liveAlternateBricks = useMemo(
    () =>
      allBricksItems.filter(
        (b) =>
          b.has_live_seller_listing &&
          Boolean(b.store_product_id) &&
          b.slug !== item?.slug
      ),
    [allBricksItems, item?.slug]
  );

  // Live marketplace add-ons resolution (Cement + Sand/Mortar)
  const { brands: cementBrands } = useCementBrands({
    city: locationCity,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });
  const sandProductsQuery = useQuery({
    queryKey: ["bricks-cross-sell-sand", locationCity],
    queryFn: ({ signal }) =>
      marketplaceApi.products({ category: "sand-aggregates", city: locationCity, pageSize: 8 }, { signal }),
    staleTime: 60_000,
    retry: 1
  });
  const mortarProductsQuery = useQuery({
    queryKey: ["bricks-cross-sell-mortar", locationCity],
    queryFn: ({ signal }) =>
      marketplaceApi.products({ q: "mortar", city: locationCity, pageSize: 8 }, { signal }),
    staleTime: 60_000,
    retry: 1
  });

  // Set default UOM when item loads
  useEffect(() => {
    if (!item) return;
    setUom(item.sub_category === "aac-blocks" ? "cbm" : "pieces");
  }, [item?.slug, item?.sub_category]);

  const variants: BricksVariant[] = useMemo(() => {
    if (!item) return [];
    return item.variants.filter((v) => v.is_active !== false);
  }, [item]);

  // Hydrate existing cart batch when editing/re-visiting this item & seller (unless ?calcQty= overrides)
  const existingMatchingBatch = useMemo(() => {
    if (!item) return undefined;
    const expectedStoreId = item.store_id || `bricks-yard-${item.slug}`;
    const expectedId = `${item.category_slug}__${item.slug}__${expectedStoreId}`;
    return bricksCart.batches.find(
      (b) =>
        b.id === expectedId ||
        (b.itemSlug === item.slug &&
          Boolean(item.store_product_id) &&
          b.storeProductId === item.store_product_id)
    );
  }, [bricksCart.batches, item]);

  useEffect(() => {
    if (!item || !existingMatchingBatch) return;
    const calcQty = Number(searchParams.get("calcQty") || "0");
    if (Number.isFinite(calcQty) && calcQty > 0) return;
    const hydrateKey = `${existingMatchingBatch.id}__${existingMatchingBatch.updatedAt}`;
    if (hydratedBatchId === hydrateKey) return;

    const nextPieces: Record<string, number> = {};
    for (const line of existingMatchingBatch.lines) {
      nextPieces[line.label] = line.pieces;
    }
    const nextAddons: Record<string, boolean> = {};
    const nextAddonQtys: Record<string, number> = {};
    for (const addon of existingMatchingBatch.addons) {
      nextAddons[addon.id] = true;
      nextAddonQtys[addon.id] = addon.quantity;
    }
    setPiecesByLabel(nextPieces);
    setSelectedAddonIds(nextAddons);
    setAddonQtyOverrides(nextAddonQtys);
    setUom(existingMatchingBatch.uomPreference);
    setHydratedBatchId(hydrateKey);
  }, [item, existingMatchingBatch, hydratedBatchId, searchParams]);

  // Apply ?calcQty=...&calcVariant=... from Hub Wall Calculator and strip query params once consumed
  useEffect(() => {
    const calcQty = Number(searchParams.get("calcQty") || "0");
    const calcVariant = searchParams.get("calcVariant");
    if (!item || variants.length === 0 || !Number.isFinite(calcQty) || calcQty <= 0) return;

    const matched =
      (calcVariant && variants.find((v) => v.label === calcVariant)) || variants[0];
    if (matched) {
      setPiecesByLabel({ [matched.label]: Math.round(calcQty) });
      setCbmDraftByLabel({});
      setCalcAppliedBanner(
        `Applied Wall Calculator estimate: ${Math.round(calcQty).toLocaleString(
          "en-IN"
        )} pcs to ${matched.short_label}`
      );
      const next = new URLSearchParams(searchParams);
      next.delete("calcQty");
      next.delete("calcVariant");
      setSearchParams(next, { replace: true });
    }
  }, [item, variants, searchParams, setSearchParams]);

  const setVariantPieces = (label: string, pieces: number, maxStock?: number) => {
    const clamped = Math.max(0, Math.round(pieces));
    const finalQty =
      typeof maxStock === "number" && maxStock > 0 ? Math.min(clamped, maxStock) : clamped;
    setPiecesByLabel((prev) => ({
      ...prev,
      [label]: finalQty
    }));
    setCartNotice(null);
  };

  const incrementVariantPieces = (
    label: string,
    delta: number,
    maxStock?: number
  ) => {
    setCbmDraftByLabel((prev) => {
      if (prev[label] === undefined) return prev;
      const next = { ...prev };
      delete next[label];
      return next;
    });
    const current = piecesByLabel[label] ?? 0;
    setVariantPieces(label, current + delta, maxStock);
  };

  const setVariantCbm = (variant: BricksVariant, cbmInput: number) => {
    if (!Number.isFinite(cbmInput) || cbmInput <= 0) {
      setVariantPieces(variant.label, 0, variant.stock_quantity);
      return;
    }
    const pieces = cbmToPieces(cbmInput, variant.blocks_per_cbm);
    setVariantPieces(variant.label, pieces, variant.stock_quantity);
  };

  const totals = useMemo(() => {
    if (!item) {
      return {
        selectedRows: 0,
        totalPieces: 0,
        totalCbm: 0,
        totalBrass: 0,
        totalWeightKg: 0,
        totalTons: 0,
        materialSubtotalInr: 0,
        appliedSlab: null,
        bulkDiscountInr: 0,
        netMaterialInr: 0,
        unloadingChargeInr: 0,
        deliveryChargeInr: 0,
        addonsTotalInr: 0,
        grandTotalInr: 0,
        vehicle: null
      };
    }

    let selectedRows = 0;
    let totalPieces = 0;
    let totalCbm = 0;
    let totalWeightKg = 0;
    let materialSubtotalInr = 0;

    for (const v of variants) {
      const qty = Math.max(0, piecesByLabel[v.label] ?? 0);
      if (qty <= 0) continue;
      selectedRows += 1;
      totalPieces += qty;
      totalCbm += qty / Math.max(1, v.blocks_per_cbm);
      totalWeightKg += qty * v.weight_per_piece_kg;
      materialSubtotalInr += qty * v.price_per_piece_inr;
    }

    totalCbm = Number(totalCbm.toFixed(2));
    const totalBrass = cbmToBrass(totalCbm);
    totalWeightKg = Number(totalWeightKg.toFixed(1));
    const totalTons = Number((totalWeightKg / 1000).toFixed(2));
    materialSubtotalInr = Math.round(materialSubtotalInr);

    const appliedSlab = getApplicableBulkSlab({
      totalPieces,
      totalCbm,
      slabs: item.bulk_slabs
    });
    const bulkDiscountInr = appliedSlab
      ? Math.round((materialSubtotalInr * appliedSlab.discount_percent) / 100)
      : 0;
    const netMaterialInr = Math.max(0, materialSubtotalInr - bulkDiscountInr);

    const unloadingChargeInr = calculateUnloadingChargeInr({
      totalPieces,
      totalCbm,
      subCategory: item.sub_category,
      unloading: item.unloading
    });

    const deliveryChargeInr = calculateBricksDeliveryChargeInr({
      totalPieces,
      distanceKm: item.distance_km,
      ratePerBrickPerKmInr: item.delivery_charge_per_brick_per_km_inr
    });

    const vehicle = recommendBricksVehicle({
      subCategory: item.sub_category,
      totalPieces,
      totalCbm
    });

    return {
      selectedRows,
      totalPieces,
      totalCbm,
      totalBrass,
      totalWeightKg,
      totalTons,
      materialSubtotalInr,
      appliedSlab,
      bulkDiscountInr,
      netMaterialInr,
      unloadingChargeInr,
      deliveryChargeInr,
      addonsTotalInr: 0,
      grandTotalInr: netMaterialInr + unloadingChargeInr + deliveryChargeInr,
      vehicle
    };
  }, [item, variants, piecesByLabel]);

  // Reset manual add-on overrides & selections when main brick/block order goes back to zero
  useEffect(() => {
    if (totals.totalPieces === 0) {
      setAddonQtyOverrides({});
    }
  }, [totals.totalPieces]);

  const crossSellSuggestions = useMemo<
    Array<
      ReturnType<typeof computeBricksCrossSellItems>[number] & {
        storeProductId?: string;
        variantId?: string;
        variantLabel?: string;
        storeId?: string;
        storeName?: string;
      }
    >
  >(() => {
    if (!item) return [];
    const baseSuggestions = computeBricksCrossSellItems({
      subCategory: item.sub_category,
      totalPieces: totals.totalPieces,
      totalCbm: totals.totalCbm
    });

    const liveCementBrand = cementBrands.find(
      (b) => b.has_live_seller_listing && Boolean(b.store_product_id) && b.variants.length > 0
    );
    const liveCementVariant =
      liveCementBrand?.variants.find((v) => v.is_active !== false && v.grade === "PPC") ??
      liveCementBrand?.variants.find((v) => v.is_active !== false);

    const liveSandListing = sandProductsQuery.data?.find(
      (sp) => Boolean(sp.id) && Boolean(sp.store?.id)
    );
    const liveMortarListing = mortarProductsQuery.data?.find(
      (sp) => Boolean(sp.id) && Boolean(sp.store?.id)
    );

    return baseSuggestions.map((addon) => {
      if (addon.id === "addon-opc-ppc-cement" && liveCementBrand && liveCementVariant) {
        return {
          ...addon,
          name: `${liveCementBrand.name} — ${liveCementVariant.name}`,
          subtitle: `Supplied by ${liveCementBrand.store_name || liveCementBrand.name}`,
          unitPriceInr: liveCementVariant.base_price_per_bag_inr,
          storeProductId: liveCementBrand.store_product_id,
          variantId: liveCementVariant.id,
          variantLabel: `${liveCementVariant.grade} (${liveCementVariant.default_packaging.toUpperCase()})`,
          storeId: liveCementBrand.store_id,
          storeName: liveCementBrand.store_name
        };
      }
      if (addon.id === "addon-plastering-msand" && liveSandListing) {
        return {
          ...addon,
          name: liveSandListing.product.name,
          subtitle: `Supplied by ${liveSandListing.store.name}`,
          unit: liveSandListing.product.unit || addon.unit,
          unitPriceInr: Math.max(1, Math.round(liveSandListing.priceMinor / 100)),
          storeProductId: liveSandListing.id,
          storeId: liveSandListing.store.id,
          storeName: liveSandListing.store.name
        };
      }
      if (addon.id === "addon-aac-jointing-mortar" && liveMortarListing) {
        return {
          ...addon,
          name: liveMortarListing.product.name,
          subtitle: `Supplied by ${liveMortarListing.store.name}`,
          unit: liveMortarListing.product.unit || addon.unit,
          unitPriceInr: Math.max(1, Math.round(liveMortarListing.priceMinor / 100)),
          storeProductId: liveMortarListing.id,
          storeId: liveMortarListing.store.id,
          storeName: liveMortarListing.store.name
        };
      }
      return addon;
    });
  }, [
    item,
    totals.totalPieces,
    totals.totalCbm,
    cementBrands,
    sandProductsQuery.data,
    mortarProductsQuery.data
  ]);

  const activeAddons = useMemo<BricksResolvedAddonInput[]>(() => {
    return crossSellSuggestions
      .filter((s) => Boolean(s.storeProductId) && selectedAddonIds[s.id])
      .map((s) => {
        const qty = addonQtyOverrides[s.id] ?? s.recommendedQty;
        return {
          ...s,
          quantity: Math.max(1, Math.round(qty))
        };
      });
  }, [crossSellSuggestions, selectedAddonIds, addonQtyOverrides]);

  const addonsTotalInr = useMemo(
    () =>
      Math.round(
        activeAddons.reduce((sum, a) => sum + a.quantity * a.unitPriceInr, 0)
      ),
    [activeAddons]
  );

  const finalGrandTotalInr = totals.grandTotalInr + addonsTotalInr;

  const isMoqSatisfied = useMemo(() => {
    if (!item || totals.totalPieces === 0) return true;
    if (item.moq_unit === "CBM") {
      return totals.totalCbm + 0.001 >= item.moq;
    }
    return totals.totalPieces >= item.moq;
  }, [item, totals.totalPieces, totals.totalCbm]);

  const handleMeetMoq = () => {
    if (!item || variants.length === 0) return;
    const firstActive =
      variants.find((v) => (piecesByLabel[v.label] ?? 0) > 0) ?? variants[0];
    setCbmDraftByLabel({});
    if (item.moq_unit === "CBM") {
      const neededPieces = cbmToPieces(item.moq, firstActive.blocks_per_cbm);
      setVariantPieces(firstActive.label, neededPieces, firstActive.stock_quantity);
    } else {
      setVariantPieces(firstActive.label, item.moq, firstActive.stock_quantity);
    }
  };

  const handleAddToCart = () => {
    if (!item || !hasLiveSeller || totals.totalPieces === 0 || !isMoqSatisfied || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      const batch = upsertBricksCartBatch({
        item,
        uomPreference: uom,
        piecesByVariantLabel: piecesByLabel,
        variants,
        addons: activeAddons
      });

      if (batch) {
        setCartNotice(
          `${existingMatchingBatch ? "Updated cart batch:" : "Added"} ${totals.totalPieces.toLocaleString(
            "en-IN"
          )} ${
            item.sub_category === "aac-blocks" || item.sub_category === "concrete-blocks"
              ? "blocks"
              : "bricks"
          } (${totals.totalCbm.toFixed(2)} CBM) of ${item.name}${
            activeAddons.length > 0 ? ` + ${activeAddons.length} add-on(s)` : ""
          } in your cart.`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading && !item) {
    return (
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6 lg:px-6">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-14 rounded-xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </main>
    );
  }

  if (!item) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-black text-etukas-black">
          Bricks / Blocks Item Not Found
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          We couldn&apos;t find that brick or block specification. Browse all partner listings below.
        </p>
        <Link
          to="/products/bricks-blocks"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
        >
          <ArrowLeft size={15} /> Back to Bricks &amp; Blocks Hub
        </Link>
      </main>
    );
  }

  const subInfo = getBricksSubCategoryInfo(item.sub_category);
  const isBrickSubCategory =
    item.sub_category === "red-clay-bricks" ||
    item.sub_category === "fly-ash-bricks" ||
    item.sub_category === "cement-bricks";
  const deliveryRatePerKm = item.delivery_charge_per_brick_per_km_inr ?? 0;

  return (
    <main className="min-h-screen bg-gray-50/70 pb-56 md:pb-36">
      {/* Top Breadcrumb + Hero Header */}
      <section className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:py-5 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to={`/products/bricks-blocks?type=${encodeURIComponent(item.category_slug)}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 transition hover:text-etukas-red"
            >
              <ArrowLeft size={14} />
              <span>All {subInfo.shortName}</span>
            </Link>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-gray-500">
              <MapPin size={12} className="text-etukas-red" />
              <span>{deliveryLabel}</span>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <BricksVisualBadge item={item} mode="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-black tracking-tight text-etukas-black sm:text-2xl">
                    {item.name}
                  </h1>
                  <span className="rounded-full bg-etukas-pink px-2.5 py-0.5 text-[10px] font-extrabold text-etukas-red ring-1 ring-etukas-red/20">
                    {item.origin_or_brand}
                  </span>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-extrabold text-gray-800">
                    {item.is_code}
                  </span>
                </div>

                <p className="mt-0.5 text-xs font-semibold text-gray-500">
                  {item.origin_region}
                  {item.store_name ? ` • Yard: ${item.store_name}` : ""}
                  {item.distance_km != null ? ` • ${item.distance_km} km away` : ""}
                </p>

                {/* Spec Badges */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                    <ShieldCheck size={12} /> Strength: {item.compressive_strength_mpa}
                  </span>
                  <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700">
                    {item.moq_label}
                  </span>
                  <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-[11px] font-bold text-gray-700">
                    GST {item.gst_percent}% Incl.
                  </span>
                  <span
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-[11px] font-bold",
                      item.unloading.mode === "included"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    )}
                  >
                    {item.unloading.mode === "included"
                      ? "Unloading Included"
                      : item.unloading.note ||
                        `Unloading Extra: ₹${item.unloading.charge_per_1000_bricks_inr}/1k`}
                  </span>
                  {deliveryRatePerKm > 0 ? (
                    <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-extrabold text-blue-800 ring-1 ring-blue-200">
                      Delivery: ₹{deliveryRatePerKm}/{isBrickSubCategory ? "brick" : "block"}/km
                      {item.distance_km != null
                        ? ` (~₹${(deliveryRatePerKm * item.distance_km).toFixed(2)}/${
                            isBrickSubCategory ? "brick" : "block"
                          } at ${item.distance_km} km)`
                        : ""}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Right Controls: Wall Area Calculator + Unit Toggle (for AAC / Concrete) */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center shrink-0">
              <button
                type="button"
                onClick={() => setIsCalcOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-etukas-red/30 bg-etukas-pink/70 px-3.5 py-2 text-xs font-extrabold text-etukas-red transition hover:bg-etukas-pink"
              >
                <Calculator size={14} />
                <span>Wall Area Calculator</span>
              </button>

              {item.supports_cbm_toggle ? (
                <div
                  role="group"
                  aria-label="Order unit toggle"
                  className="inline-flex items-center rounded-xl border border-gray-200 bg-gray-100 p-1"
                >
                  <span className="px-2 text-[11px] font-bold text-gray-500">
                    Order by:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setUom("pieces");
                      setCbmDraftByLabel({});
                    }}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-extrabold transition",
                      uom === "pieces"
                        ? "bg-white text-etukas-red shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    Pieces (Blocks)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUom("cbm");
                      setCbmDraftByLabel({});
                    }}
                    className={cn(
                      "rounded-lg px-3 py-1.5 text-xs font-extrabold transition",
                      uom === "cbm"
                        ? "bg-white text-etukas-red shadow-xs"
                        : "text-gray-600 hover:text-gray-900"
                    )}
                  >
                    Cubic Meters (CBM)
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 lg:px-6">
        {/* Marketplace Seller Picker or Reference-Only Guard */}
        {offers.length > 1 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-etukas-black">
              <Store size={14} className="text-etukas-red" />
              <span>Choose Verified Local Seller ({offers.length} stores available)</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {offers.map((offer) => {
                const selected = offer.store_product_id === item.store_product_id;
                return (
                  <button
                    key={offer.store_product_id}
                    type="button"
                    onClick={() => setSelectedOfferId(offer.store_product_id || "")}
                    className={cn(
                      "rounded-xl border p-2.5 text-left text-xs transition",
                      selected
                        ? "border-etukas-red bg-etukas-pink/60 ring-1 ring-etukas-red/30"
                        : "border-gray-200 bg-gray-50 hover:border-gray-300"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="truncate font-black text-etukas-black">
                        {offer.store_name}
                      </strong>
                      <span className="shrink-0 font-black text-etukas-red">
                        ₹
                        {(offer.supports_cbm_toggle
                          ? offer.starting_price_per_cbm_inr
                          : offer.starting_price_per_piece_inr
                        ).toLocaleString("en-IN")}
                        /{offer.supports_cbm_toggle ? "CBM" : "pc"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      {offer.store_city}
                      {offer.distance_km != null ? ` • ${offer.distance_km} km` : ""} •{" "}
                      {offer.moq_label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : !hasLiveSeller ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 shadow-xs">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <strong className="font-extrabold">
                    Indicative Market Rate — No Verified Seller Stocked Yet
                  </strong>
                  <p className="mt-0.5 leading-relaxed text-amber-900">
                    Use the size matrix and Wall Area Calculator below to estimate load volume &amp; budget. To place a live order right away, select a verified local seller listing below.
                  </p>
                </div>
                {liveAlternateBricks.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-amber-900">
                      Available Local Sellers:
                    </span>
                    {liveAlternateBricks.slice(0, 4).map((alt) => (
                      <Link
                        key={`${alt.category_slug}-${alt.slug}-${alt.store_product_id}`}
                        to={`/products/bricks-blocks/${encodeURIComponent(
                          alt.category_slug
                        )}/${encodeURIComponent(alt.slug)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-etukas-black hover:border-etukas-red hover:text-etukas-red"
                      >
                        <span>
                          {alt.origin_or_brand} ({alt.store_name || alt.store_city})
                        </span>
                        <ArrowRight size={11} />
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        {/* Distance-based Delivery Charge Details */}
        {deliveryRatePerKm > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-blue-200 bg-blue-50/90 px-4 py-3 text-xs text-blue-950">
            <div className="flex items-start gap-2.5">
              <Truck size={16} className="mt-0.5 shrink-0 text-blue-700" />
              <div>
                <strong className="font-extrabold">
                  Distance Delivery Charge: ₹{deliveryRatePerKm} per{" "}
                  {isBrickSubCategory ? "brick" : "block"} per km
                </strong>
                <p className="mt-0.5 text-[11px] text-blue-900">
                  {item.distance_km != null
                    ? `Your delivery site is ${item.distance_km} km away from ${
                        item.store_name || "the yard"
                      } (₹${(deliveryRatePerKm * item.distance_km).toFixed(2)}/${
                        isBrickSubCategory ? "brick" : "block"
                      }).`
                    : "Set your exact GPS delivery location to calculate distance-based delivery charges."}
                </p>
              </div>
            </div>
            {totals.deliveryChargeInr > 0 ? (
              <span className="rounded-xl bg-white px-3 py-1.5 text-xs font-black text-blue-800 ring-1 ring-blue-200">
                +₹{totals.deliveryChargeInr.toLocaleString("en-IN")} delivery
              </span>
            ) : null}
          </div>
        ) : null}

        {/* 2%–5% Breakage Allowance Note (Clay & Fly Ash Bricks) */}
        {item.show_breakage_note ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950">
            <Info size={16} className="mt-0.5 shrink-0 text-amber-700" />
            <div>
              <strong className="font-extrabold">Unloading Breakage Allowance: </strong>
              <span>{BRICKS_BREAKAGE_NOTE}</span>
            </div>
          </div>
        ) : null}

        {/* Wall Calculator Applied Banner */}
        {calcAppliedBanner ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="shrink-0 text-emerald-700" />
              <span className="font-bold">{calcAppliedBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPiecesByLabel({});
                setCalcAppliedBanner(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <RotateCcw size={11} /> Reset
            </button>
          </div>
        ) : null}

        {/* Bulk Slab Discounts Strip */}
        {item.bulk_slabs.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-extrabold text-etukas-black">
                <Tag size={13} className="text-etukas-red" /> Bulk Load Discounts:
              </span>
              {item.bulk_slabs.map((slab) => {
                const isActive =
                  totals.appliedSlab?.min_qty === slab.min_qty &&
                  totals.appliedSlab?.unit === slab.unit;
                return (
                  <span
                    key={`${slab.min_qty}-${slab.unit}`}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-extrabold",
                      isActive
                        ? "bg-emerald-600 text-white"
                        : "bg-gray-100 text-gray-700"
                    )}
                  >
                    {slab.label}: {slab.discount_percent}% OFF
                    {isActive ? " (Applied)" : ""}
                  </span>
                );
              })}
            </div>
            {totals.bulkDiscountInr > 0 ? (
              <span className="font-black text-emerald-700">
                Saving ₹{totals.bulkDiscountInr.toLocaleString("en-IN")}
              </span>
            ) : null}
          </div>
        ) : null}

        {/* MOQ Warning Banner if selected > 0 and below MOQ */}
        {!isMoqSatisfied ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-3 text-xs text-orange-950">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0 text-orange-600" />
              <span>
                Minimum order for <strong>{item.name}</strong> is{" "}
                <strong>
                  {item.moq.toLocaleString("en-IN")} {item.moq_unit}
                </strong>{" "}
                (currently{" "}
                {item.moq_unit === "CBM"
                  ? `${totals.totalCbm.toFixed(2)} CBM`
                  : `${totals.totalPieces.toLocaleString("en-IN")} ${item.moq_unit}`}
                ).
              </span>
            </div>
            <button
              type="button"
              onClick={handleMeetMoq}
              className="rounded-xl bg-orange-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-orange-700"
            >
              Set to {item.moq.toLocaleString("en-IN")} {item.moq_unit}
            </button>
          </div>
        ) : null}

        {/* Add-to-Cart Confirmation */}
        {cartNotice ? (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-emerald-950">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-xs font-extrabold sm:text-sm">{cartNotice}</p>
                <p className="mt-0.5 text-[11px] text-emerald-800">
                  {totals.vehicle
                    ? `Recommended transport: ${totals.vehicle.label} (${totals.vehicle.capacityLabel}).`
                    : "Ready for checkout."}
                </p>
              </div>
            </div>
            <Link
              to="/cart"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-800"
            >
              <ShoppingCart size={14} />
              <span>View Cart &amp; Checkout</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        ) : null}

        {/* ================= MOBILE VARIANT CARDS (< md) ================= */}
        <div className="space-y-3 md:hidden">
          {variants.map((v) => {
            const pieces = piecesByLabel[v.label] ?? 0;
            const cbmValue = piecesToCbm(pieces, v.blocks_per_cbm);
            const rowSubtotalInr = Math.round(pieces * v.price_per_piece_inr);
            const isSelected = pieces > 0;

            return (
              <article
                key={v.id}
                className={cn(
                  "rounded-2xl border bg-white p-3.5 shadow-xs transition-all",
                  isSelected
                    ? "border-etukas-red/60 ring-2 ring-etukas-red/10"
                    : "border-gray-200/90"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black text-etukas-black">
                      {v.label}
                    </h2>
                    <p className="mt-0.5 text-[11px] font-semibold text-gray-500">
                      {v.dimensions_label} • {v.common_use}
                    </p>
                    <p className="mt-1 text-[11px] font-bold text-gray-700">
                      {v.blocks_per_cbm} {isBrickSubCategory ? "bricks" : "blocks"} / CBM •{" "}
                      {v.weight_per_piece_kg} kg/pc
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-black tabular-nums text-etukas-black">
                      ₹
                      {(uom === "cbm" && item.supports_cbm_toggle
                        ? v.price_per_cbm_inr
                        : v.price_per_piece_inr
                      ).toLocaleString("en-IN")}
                    </div>
                    <div className="text-[10px] font-semibold text-gray-500">
                      / {uom === "cbm" && item.supports_cbm_toggle ? "CBM" : "piece"}
                    </div>
                    {item.supports_cbm_toggle ? (
                      <div className="text-[10px] font-semibold text-gray-400">
                        {uom === "cbm"
                          ? `₹${v.price_per_piece_inr}/pc`
                          : `₹${v.price_per_cbm_inr.toLocaleString("en-IN")}/CBM`}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Quick-Preset Load Buttons */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {isBrickSubCategory
                    ? BRICK_QUICK_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            incrementVariantPieces(v.label, preset, v.stock_quantity)
                          }
                          className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-extrabold text-gray-800 transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red active:scale-95"
                        >
                          +{preset.toLocaleString("en-IN")}
                        </button>
                      ))
                    : uom === "cbm"
                    ? BLOCK_CBM_PRESETS.map((presetCbm) => (
                        <button
                          key={presetCbm}
                          type="button"
                          onClick={() =>
                            setVariantCbm(
                              v,
                              Number((cbmValue + presetCbm).toFixed(2))
                            )
                          }
                          className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-extrabold text-gray-800 transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red active:scale-95"
                        >
                          +{presetCbm} CBM
                        </button>
                      ))
                    : BLOCK_PIECE_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            incrementVariantPieces(v.label, preset, v.stock_quantity)
                          }
                          className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-extrabold text-gray-800 transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red active:scale-95"
                        >
                          +{preset}
                        </button>
                      ))}
                  {isSelected ? (
                    <button
                      type="button"
                      onClick={() => setVariantPieces(v.label, 0)}
                      className="rounded-lg px-2 py-1 text-[11px] font-bold text-gray-500 hover:bg-gray-100"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>

                {/* Stepper + Custom Input + Row Subtotal */}
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
                  {uom === "cbm" && item.supports_cbm_toggle ? (
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center">
                        <button
                          type="button"
                          aria-label={`Decrease ${v.label} CBM`}
                          onClick={() =>
                            setVariantCbm(v, Math.max(0, Number((cbmValue - 0.5).toFixed(2))))
                          }
                          disabled={pieces <= 0}
                          className="flex h-9 w-8 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                        >
                          <Minus size={13} />
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="0.5"
                          aria-label={`${v.label} cubic meters`}
                          value={
                            cbmDraftByLabel[v.label] !== undefined
                              ? cbmDraftByLabel[v.label]
                              : cbmValue || ""
                          }
                          placeholder="0.0"
                          onChange={(e) => {
                            const raw = e.target.value;
                            setCbmDraftByLabel((prev) => ({ ...prev, [v.label]: raw }));
                            if (raw.trim() === "") {
                              setVariantCbm(v, 0);
                              return;
                            }
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed) && parsed >= 0) {
                              setVariantCbm(v, parsed);
                            }
                          }}
                          onBlur={() =>
                            setCbmDraftByLabel((prev) => {
                              if (prev[v.label] === undefined) return prev;
                              const next = { ...prev };
                              delete next[v.label];
                              return next;
                            })
                          }
                          className="h-9 w-16 border-y border-gray-200 bg-white px-1 text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                        />
                        <button
                          type="button"
                          aria-label={`Increase ${v.label} CBM`}
                          onClick={() =>
                            setVariantCbm(v, Number((cbmValue + 0.5).toFixed(2)))
                          }
                          className="flex h-9 w-8 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <span className="text-[11px] font-bold text-gray-500">
                        CBM ({pieces} pcs)
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-label={`Decrease ${v.label} pieces`}
                        onClick={() =>
                          incrementVariantPieces(
                            v.label,
                            isBrickSubCategory ? -100 : -25,
                            v.stock_quantity
                          )
                        }
                        disabled={pieces <= 0}
                        className="flex h-9 w-9 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={v.stock_quantity}
                        aria-label={`${v.label} quantity`}
                        value={pieces}
                        onChange={(e) =>
                          setVariantPieces(
                            v.label,
                            parseInt(e.target.value || "0", 10) || 0,
                            v.stock_quantity
                          )
                        }
                        className="h-9 w-20 border-y border-gray-200 bg-white text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${v.label} pieces`}
                        onClick={() =>
                          incrementVariantPieces(
                            v.label,
                            isBrickSubCategory ? 100 : 25,
                            v.stock_quantity
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  )}

                  <div className="text-right">
                    <span className="block text-[10px] font-semibold text-gray-400">
                      {isSelected
                        ? `${cbmValue.toFixed(2)} CBM`
                        : `Stock: ${v.stock_quantity.toLocaleString("en-IN")}`}
                    </span>
                    <span
                      className={cn(
                        "text-sm font-black tabular-nums",
                        isSelected ? "text-etukas-red" : "text-gray-400"
                      )}
                    >
                      ₹{rowSubtotalInr.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* ================= DESKTOP VARIANT MATRIX TABLE (md+) ================= */}
        <div className="hidden overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs md:block">
          <table className="w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50 text-xs font-extrabold uppercase tracking-wider text-gray-600">
              <tr>
                <th className="px-5 py-3.5">Size / Thickness &amp; Use</th>
                <th className="px-5 py-3.5">Specs &amp; Yield</th>
                <th className="px-5 py-3.5">
                  Rate ({uom === "cbm" && item.supports_cbm_toggle ? "₹ / CBM" : "₹ / Piece"})
                </th>
                <th className="px-5 py-3.5">
                  Quick Load &amp; Quantity ({uom === "cbm" && item.supports_cbm_toggle ? "CBM" : "Pieces"})
                </th>
                <th className="px-5 py-3.5 text-right">Volume / Weight</th>
                <th className="px-5 py-3.5 text-right">Row Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {variants.map((v) => {
                const pieces = piecesByLabel[v.label] ?? 0;
                const cbmValue = piecesToCbm(pieces, v.blocks_per_cbm);
                const rowWeightKg = pieces * v.weight_per_piece_kg;
                const rowSubtotalInr = Math.round(pieces * v.price_per_piece_inr);
                const isSelected = pieces > 0;

                return (
                  <tr
                    key={v.id}
                    className={cn(
                      "transition-colors",
                      isSelected ? "bg-etukas-pink/35" : "hover:bg-gray-50/80"
                    )}
                  >
                    <td className="px-5 py-4">
                      <div className="text-base font-black text-etukas-black">
                        {v.label}
                      </div>
                      <div className="text-xs font-semibold text-gray-500">
                        {v.common_use}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-xs text-gray-700">
                      <div className="font-bold text-gray-900">
                        {v.dimensions_label}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {v.blocks_per_cbm} {isBrickSubCategory ? "bricks" : "blocks"} / CBM •{" "}
                        {v.weight_per_piece_kg} kg/pc
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="font-black tabular-nums text-etukas-black">
                        ₹
                        {(uom === "cbm" && item.supports_cbm_toggle
                          ? v.price_per_cbm_inr
                          : v.price_per_piece_inr
                        ).toLocaleString("en-IN")}
                        <span className="text-xs font-semibold text-gray-500">
                          {" "}
                          / {uom === "cbm" && item.supports_cbm_toggle ? "CBM" : "pc"}
                        </span>
                      </div>
                      {item.supports_cbm_toggle ? (
                        <div className="text-[11px] text-gray-400">
                          {uom === "cbm"
                            ? `₹${v.price_per_piece_inr.toLocaleString("en-IN")} / pc`
                            : `₹${v.price_per_cbm_inr.toLocaleString("en-IN")} / CBM`}
                        </div>
                      ) : (
                        <div className="text-[11px] text-gray-400">
                          ₹{v.price_per_cbm_inr.toLocaleString("en-IN")} / CBM eq.
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {isBrickSubCategory
                            ? BRICK_QUICK_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    incrementVariantPieces(
                                      v.label,
                                      preset,
                                      v.stock_quantity
                                    )
                                  }
                                  className="rounded-lg border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-extrabold text-gray-700 transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                                >
                                  +{preset.toLocaleString("en-IN")}
                                </button>
                              ))
                            : uom === "cbm"
                            ? BLOCK_CBM_PRESETS.map((presetCbm) => (
                                <button
                                  key={presetCbm}
                                  type="button"
                                  onClick={() =>
                                    setVariantCbm(
                                      v,
                                      Number((cbmValue + presetCbm).toFixed(2))
                                    )
                                  }
                                  className="rounded-lg border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-extrabold text-gray-700 transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                                >
                                  +{presetCbm} CBM
                                </button>
                              ))
                            : BLOCK_PIECE_PRESETS.map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() =>
                                    incrementVariantPieces(
                                      v.label,
                                      preset,
                                      v.stock_quantity
                                    )
                                  }
                                  className="rounded-lg border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-extrabold text-gray-700 transition hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                                >
                                  +{preset}
                                </button>
                              ))}
                        </div>

                        {uom === "cbm" && item.supports_cbm_toggle ? (
                          <div className="inline-flex items-center gap-2">
                            <div className="inline-flex items-center">
                              <button
                                type="button"
                                aria-label={`Decrease ${v.label} CBM`}
                                onClick={() =>
                                  setVariantCbm(
                                    v,
                                    Math.max(0, Number((cbmValue - 0.5).toFixed(2)))
                                  )
                                }
                                disabled={pieces <= 0}
                                className="flex h-9 w-9 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="0.5"
                                aria-label={`${v.label} cubic meters`}
                                value={
                                  cbmDraftByLabel[v.label] !== undefined
                                    ? cbmDraftByLabel[v.label]
                                    : cbmValue || ""
                                }
                                placeholder="0.0"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setCbmDraftByLabel((prev) => ({
                                    ...prev,
                                    [v.label]: raw
                                  }));
                                  if (raw.trim() === "") {
                                    setVariantCbm(v, 0);
                                    return;
                                  }
                                  const parsed = parseFloat(raw);
                                  if (!Number.isNaN(parsed) && parsed >= 0) {
                                    setVariantCbm(v, parsed);
                                  }
                                }}
                                onBlur={() =>
                                  setCbmDraftByLabel((prev) => {
                                    if (prev[v.label] === undefined) return prev;
                                    const next = { ...prev };
                                    delete next[v.label];
                                    return next;
                                  })
                                }
                                className="h-9 w-16 border-y border-gray-200 bg-white px-1 text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                              />
                              <button
                                type="button"
                                aria-label={`Increase ${v.label} CBM`}
                                onClick={() =>
                                  setVariantCbm(v, Number((cbmValue + 0.5).toFixed(2)))
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            <span className="text-xs font-semibold text-gray-500">
                              CBM ({pieces.toLocaleString("en-IN")} pcs)
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <div className="inline-flex items-center">
                              <button
                                type="button"
                                aria-label={`Decrease ${v.label} pieces`}
                                onClick={() =>
                                  incrementVariantPieces(
                                    v.label,
                                    isBrickSubCategory ? -100 : -25,
                                    v.stock_quantity
                                  )
                                }
                                disabled={pieces <= 0}
                                className="flex h-9 w-9 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={v.stock_quantity}
                                aria-label={`${v.label} pieces`}
                                value={pieces}
                                onChange={(e) =>
                                  setVariantPieces(
                                    v.label,
                                    parseInt(e.target.value || "0", 10) || 0,
                                    v.stock_quantity
                                  )
                                }
                                className="h-9 w-20 border-y border-gray-200 bg-white text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                              />
                              <button
                                type="button"
                                aria-label={`Increase ${v.label} pieces`}
                                onClick={() =>
                                  incrementVariantPieces(
                                    v.label,
                                    isBrickSubCategory ? 100 : 25,
                                    v.stock_quantity
                                  )
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            {isSelected ? (
                              <button
                                type="button"
                                onClick={() => setVariantPieces(v.label, 0)}
                                className="text-[11px] font-bold text-gray-400 hover:text-etukas-red"
                              >
                                Clear
                              </button>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right text-xs tabular-nums">
                      <span className="font-bold text-gray-900">
                        {cbmValue.toFixed(2)} CBM
                      </span>
                      <div className="text-[11px] text-gray-400">
                        {(rowWeightKg / 1000).toFixed(2)} Tons
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <span
                        className={cn(
                          "text-base font-black tabular-nums",
                          isSelected ? "text-etukas-red" : "text-gray-400"
                        )}
                      >
                        ₹{rowSubtotalInr.toLocaleString("en-IN")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* ================= SMART CONTEXTUAL CROSS-SELL STRIP ================= */}
        <section
          aria-labelledby="smart-cross-sell-heading"
          className="rounded-2xl border border-orange-200/80 bg-gradient-to-r from-orange-50/70 via-white to-etukas-pink/40 p-4 shadow-xs sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-orange-800">
                <Sparkles size={11} /> Smart Mason Add-Ons
              </span>
              <h2
                id="smart-cross-sell-heading"
                className="mt-1 text-base font-black text-etukas-black"
              >
                {item.sub_category === "aac-blocks"
                  ? "Recommended Thin-Bed Adhesive for AAC Blocks"
                  : "Recommended Mortar Materials (Cement + Sand)"}
              </h2>
              <p className="text-xs text-gray-600">
                {item.sub_category === "aac-blocks"
                  ? "Auto-calculated at ~1 bag (40 kg) Polymer Block Jointing Mortar per 1.5 CBM of AAC blocks."
                  : "Auto-matched OPC/PPC Cement (50 kg bags) & Plastering M-Sand / River Sand based on your brick count."}
              </p>
            </div>
          </div>

          <div className="mt-3.5 grid gap-3 md:grid-cols-2">
            {crossSellSuggestions.map((addon) => {
              const hasAddonSeller = Boolean(addon.storeProductId);
              const isAdded = hasAddonSeller && Boolean(selectedAddonIds[addon.id]);
              const isOverridden = addonQtyOverrides[addon.id] !== undefined;
              const qty = addonQtyOverrides[addon.id] ?? addon.recommendedQty;
              const subtotal = qty * addon.unitPriceInr;

              return (
                <div
                  key={addon.id}
                  className={cn(
                    "flex flex-col justify-between gap-3 rounded-xl border bg-white p-3.5 transition",
                    isAdded
                      ? "border-etukas-red/60 ring-2 ring-etukas-red/10"
                      : "border-gray-200"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-black text-etukas-black">
                          {addon.name}
                        </h3>
                        {hasAddonSeller ? (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Live Seller
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-gray-500">{addon.subtitle}</p>
                      <span className="mt-1 inline-block rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        {addon.reason}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-black tabular-nums text-etukas-black">
                        ₹{addon.unitPriceInr.toLocaleString("en-IN")}
                      </span>
                      <span className="block text-[10px] text-gray-500">
                        / {addon.unit}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2.5">
                    {hasAddonSeller ? (
                      <>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setAddonQtyOverrides((prev) => ({
                                ...prev,
                                [addon.id]: Math.max(1, qty - 1)
                              }))
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-xs font-bold text-gray-700 hover:bg-etukas-pink"
                          >
                            -
                          </button>
                          <span className="min-w-12 text-center text-xs font-black tabular-nums">
                            {qty} {addon.unit.split(" ")[0]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setAddonQtyOverrides((prev) => ({
                                ...prev,
                                [addon.id]: qty + 1
                              }))
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 text-xs font-bold text-gray-700 hover:bg-etukas-pink"
                          >
                            +
                          </button>
                          {isOverridden ? (
                            <button
                              type="button"
                              onClick={() =>
                                setAddonQtyOverrides((prev) => {
                                  const next = { ...prev };
                                  delete next[addon.id];
                                  return next;
                                })
                              }
                              className="text-[10px] font-bold text-orange-700 hover:underline"
                            >
                              Reset Auto
                            </button>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black text-gray-700 tabular-nums">
                            ₹{subtotal.toLocaleString("en-IN")}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedAddonIds((prev) => ({
                                ...prev,
                                [addon.id]: !prev[addon.id]
                              }))
                            }
                            className={cn(
                              "rounded-xl px-3 py-1.5 text-xs font-extrabold transition",
                              isAdded
                                ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                : "bg-etukas-black text-white hover:bg-gray-800"
                            )}
                          >
                            {isAdded ? "Included ✓" : "+ Add with Order"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex w-full items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-gray-500">
                          Est. needed: <strong>{qty} {addon.unit.split(" ")[0]}</strong>
                        </span>
                        <Link
                          to={addon.categoryLink}
                          className="inline-flex items-center gap-1 rounded-xl border border-etukas-red/30 bg-etukas-pink/70 px-3 py-1.5 text-xs font-extrabold text-etukas-red hover:bg-etukas-pink"
                        >
                          <span>Browse Local Sellers</span>
                          <ExternalLink size={12} />
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ================= STICKY BOTTOM SUMMARY & VEHICLE-FIT BAR ================= */}
      <div
        role="region"
        aria-label="Live bricks and blocks order summary"
        className="fixed inset-x-0 bottom-[calc(3.55rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-red-900/40 bg-gradient-to-r from-[#8f1419] via-[#C52228] to-[#9e141a] text-white shadow-[0_-6px_24px_rgba(0,0,0,0.22)] md:bottom-0 md:pb-safe"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3 md:flex-row md:items-center md:justify-between lg:px-6">
          {/* Metrics */}
          <div className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 sm:grid-cols-4 md:flex md:items-center md:gap-5">
            <div>
              <span className="block text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                Pieces / Vol
              </span>
              <strong className="text-xs font-black tabular-nums sm:text-base">
                {totals.totalPieces.toLocaleString("en-IN")} pcs
              </strong>
              <span className="block text-[10px] text-red-100/90 tabular-nums">
                {totals.totalCbm.toFixed(2)} CBM • {totals.totalBrass.toFixed(2)} Br
              </span>
            </div>

            <div className="border-l border-white/20 pl-3 md:pl-4">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                Est. Weight
              </span>
              <strong className="text-xs font-black tabular-nums sm:text-base">
                {totals.totalTons.toFixed(2)} T
              </strong>
              <span className="hidden text-[10px] text-red-100/80 sm:block">
                {totals.totalWeightKg.toLocaleString("en-IN")} kg
              </span>
            </div>

            <div className="sm:border-l sm:border-white/20 sm:pl-2 md:pl-4">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                <Truck size={10} /> Vehicle Fit
              </span>
              <strong className="line-clamp-1 text-[11px] font-extrabold text-amber-200 sm:text-sm">
                {totals.vehicle ? totals.vehicle.label : "Select qty"}
              </strong>
              {totals.vehicle ? (
                <span className="hidden text-[10px] text-red-100/80 lg:block">
                  {totals.vehicle.capacityLabel}
                </span>
              ) : null}
            </div>

            <div className="border-l border-white/20 pl-3 text-left md:pl-4">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                Total (incl. GST)
              </span>
              <strong className="text-sm font-black tabular-nums sm:text-xl">
                ₹{finalGrandTotalInr.toLocaleString("en-IN")}
              </strong>
              {totals.unloadingChargeInr > 0 || totals.deliveryChargeInr > 0 ? (
                <span className="hidden text-[10px] text-amber-200 sm:block">
                  {[
                    totals.unloadingChargeInr > 0
                      ? `Incl. ₹${totals.unloadingChargeInr.toLocaleString("en-IN")} unloading`
                      : null,
                    totals.deliveryChargeInr > 0
                      ? `₹${totals.deliveryChargeInr.toLocaleString("en-IN")} delivery (${item.distance_km} km)`
                      : null
                  ]
                    .filter(Boolean)
                    .join(" + ")}
                </span>
              ) : null}
            </div>
          </div>

          {/* Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasLiveSeller || totals.totalPieces === 0 || !isMoqSatisfied || isSubmitting}
              onClick={handleAddToCart}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-black shadow-md transition sm:text-sm md:w-auto",
                !hasLiveSeller || totals.totalPieces === 0 || !isMoqSatisfied
                  ? "cursor-not-allowed bg-white/25 text-white/75"
                  : "bg-white text-etukas-red hover:bg-amber-50 active:scale-[0.98]"
              )}
            >
              <ShoppingCart size={15} />
              <span>
                {!hasLiveSeller
                  ? "No Local Seller Stock Yet"
                  : isSubmitting
                  ? "Adding to Cart..."
                  : totals.totalPieces === 0
                  ? "Select Quantity"
                  : !isMoqSatisfied
                  ? `Min Order: ${item.moq.toLocaleString("en-IN")} ${item.moq_unit}`
                  : existingMatchingBatch
                  ? "Update Cart Batch"
                  : "Add to Cart"}
              </span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>

      <WallAreaCalculatorModal
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
        defaultSubCategory={item.sub_category}
        itemName={item.name}
        allowSubCategorySwitch={false}
        onApply={({ variantLabel, pieces }) => {
          const matched =
            variants.find((v) => v.label === variantLabel) ?? variants[0];
          if (!matched) return;
          setVariantPieces(matched.label, pieces, matched.stock_quantity);
          setCalcAppliedBanner(
            `Applied Wall Calculator: ${pieces.toLocaleString("en-IN")} pcs to ${
              matched.short_label
            }`
          );
        }}
      />
    </main>
  );
}
