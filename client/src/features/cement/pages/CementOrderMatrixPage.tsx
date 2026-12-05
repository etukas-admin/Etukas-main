import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  CloudRain,
  Layers,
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
import {
  ADDRESS_CHANGE_EVENT,
  getDeliveryLabel,
  getSelectedAddress
} from "../../location/locationStore";
import {
  bagsToTons,
  calculateCementUnloadingInr,
  CEMENT_BAGS_PER_TON,
  CEMENT_FRESHNESS_GUARANTEE,
  CEMENT_MONSOON_STORAGE_NOTE,
  getApplicableCementBulkSlab,
  getNextCementBulkSlab,
  recommendCementVehicle,
  tonsToBags,
  type CementGrade,
  type CementOrderUom,
  type CementPackaging,
  type CementUnloadingFloor,
  type CementVariant
} from "../../../types/cement";
import { CementBrandVisual } from "../components/CementBrandVisual";
import { CementBagCalculatorDrawer } from "../components/CementBagCalculatorDrawer";
import { upsertCementCartBatch, useCementCart } from "../cementCartStore";
import { useCementBrandDetail, useCementBrands } from "../useCementCatalog";
import { cn } from "../../../lib/utils";

const BAG_QUICK_PRESETS = [
  { label: "+20 Bags (1T)", bags: 20 },
  { label: "+50 Bags", bags: 50 },
  { label: "+100 Bags (5T)", bags: 100 },
  { label: "+200 Bags (10T)", bags: 200 }
] as const;

const TON_QUICK_PRESETS = [
  { label: "+1 MT (20 Bags)", tons: 1 },
  { label: "+2.5 MT", tons: 2.5 },
  { label: "+5 MT (100 Bags)", tons: 5 },
  { label: "+10 MT (200 Bags)", tons: 10 }
] as const;

export function CementOrderMatrixPage() {
  const { brandSlug } = useParams<{ brandSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const cementCart = useCementCart();

  const [activeAddress, setActiveAddress] = useState(getSelectedAddress);
  const [deliveryLabel, setDeliveryLabel] = useState(getDeliveryLabel);
  const [selectedOfferId, setSelectedOfferId] = useState<string>(
    () => searchParams.get("seller") || ""
  );
  const [uom, setUom] = useState<CementOrderUom>("bags");
  const [bagsByVariantId, setBagsByVariantId] = useState<Record<string, number>>({});
  const [tonDraftByVariantId, setTonDraftByVariantId] = useState<Record<string, string>>({});
  const [packagingByVariantId, setPackagingByVariantId] = useState<
    Record<string, CementPackaging>
  >({});
  const [unloadingFloor, setUnloadingFloor] =
    useState<CementUnloadingFloor>("ground");
  const [upperFloorNumber, setUpperFloorNumber] = useState<number>(1);
  const [hydratedBatchId, setHydratedBatchId] = useState<string | null>(null);
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const [calcBanner, setCalcBanner] = useState<string | null>(null);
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

  const { brand: defaultBrand, offers, isLoading } = useCementBrandDetail(brandSlug, {
    city: locationCity,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });

  const brand = useMemo(() => {
    if (offers.length > 0 && selectedOfferId) {
      return offers.find((o) => o.store_product_id === selectedOfferId) ?? offers[0] ?? defaultBrand;
    }
    return defaultBrand;
  }, [defaultBrand, offers, selectedOfferId]);

  const hasLiveSeller = Boolean(brand?.has_live_seller_listing && brand?.store_product_id);

  const { brands: allBrands } = useCementBrands({
    city: locationCity,
    latitude: activeAddress?.latitude,
    longitude: activeAddress?.longitude
  });
  const liveAlternateBrands = useMemo(
    () =>
      allBrands.filter(
        (b) =>
          b.has_live_seller_listing &&
          Boolean(b.store_product_id) &&
          b.slug !== brand?.slug
      ),
    [allBrands, brand?.slug]
  );

  const variants: CementVariant[] = useMemo(() => {
    if (!brand) return [];
    return brand.variants.filter((v) => v.is_active !== false);
  }, [brand]);

  // Hydrate existing cart batch on load / seller selection (unless ?calcBags= overrides)
  const existingMatchingBatch = useMemo(() => {
    if (!brand) return undefined;
    const expectedStoreId = brand.store_id || `cement-depot-${brand.slug}`;
    const expectedId = `${brand.slug}__${expectedStoreId}`;
    return cementCart.batches.find(
      (b) =>
        b.id === expectedId ||
        (b.brandSlug === brand.slug &&
          Boolean(brand.store_product_id) &&
          b.storeProductId === brand.store_product_id)
    );
  }, [cementCart.batches, brand]);

  useEffect(() => {
    if (!brand || !existingMatchingBatch) return;
    const calcBags = Number(searchParams.get("calcBags") || "0");
    if (Number.isFinite(calcBags) && calcBags > 0) return;
    const hydrateKey = `${existingMatchingBatch.id}__${existingMatchingBatch.updatedAt}`;
    if (hydratedBatchId === hydrateKey) return;

    const nextBags: Record<string, number> = {};
    const nextPkg: Record<string, CementPackaging> = {};
    for (const line of existingMatchingBatch.lines) {
      nextBags[line.variantId] = line.bags;
      nextPkg[line.variantId] = line.packaging;
    }
    setBagsByVariantId(nextBags);
    setPackagingByVariantId(nextPkg);
    setUom(existingMatchingBatch.uomPreference);
    setUnloadingFloor(existingMatchingBatch.unloadingFloor);
    setUpperFloorNumber(existingMatchingBatch.upperFloorNumber);
    setHydratedBatchId(hydrateKey);
  }, [brand, existingMatchingBatch, hydratedBatchId, searchParams]);

  // Apply ?calcBags=...&calcGrade=... from Hub Bag Calculator and strip query params once consumed
  useEffect(() => {
    const calcBags = Number(searchParams.get("calcBags") || "0");
    const calcGrade = searchParams.get("calcGrade") as CementGrade | null;
    if (!brand || variants.length === 0 || !Number.isFinite(calcBags) || calcBags <= 0)
      return;

    const matched =
      (calcGrade && variants.find((v) => v.grade === calcGrade)) ?? variants[0];
    if (matched) {
      setBagsByVariantId({ [matched.id]: Math.round(calcBags) });
      setTonDraftByVariantId({});
      setCalcBanner(
        `Applied Bag Calculator estimate: ${Math.round(calcBags)} bags (${bagsToTons(
          Math.round(calcBags)
        ).toFixed(2)} MT) to ${matched.name}`
      );
      const next = new URLSearchParams(searchParams);
      next.delete("calcBags");
      next.delete("calcGrade");
      setSearchParams(next, { replace: true });
    }
  }, [brand, variants, searchParams, setSearchParams]);

  const setVariantBags = (variantId: string, bags: number, maxStock?: number) => {
    const clamped = Math.max(0, Math.round(bags));
    const finalQty =
      typeof maxStock === "number" && maxStock > 0 ? Math.min(clamped, maxStock) : clamped;
    setBagsByVariantId((prev) => ({
      ...prev,
      [variantId]: finalQty
    }));
    setCartNotice(null);
  };

  const incrementVariantBags = (
    variantId: string,
    delta: number,
    maxStock?: number
  ) => {
    setTonDraftByVariantId((prev) => {
      if (prev[variantId] === undefined) return prev;
      const next = { ...prev };
      delete next[variantId];
      return next;
    });
    const current = bagsByVariantId[variantId] ?? 0;
    setVariantBags(variantId, current + delta, maxStock);
  };

  const setVariantTons = (variant: CementVariant, tonsInput: number) => {
    if (!Number.isFinite(tonsInput) || tonsInput <= 0) {
      setVariantBags(variant.id, 0, variant.stock_bags);
      return;
    }
    setVariantBags(variant.id, tonsToBags(tonsInput), variant.stock_bags);
  };

  const getPackaging = (v: CementVariant): CementPackaging => {
    if (v.packaging_support === "laminated") return "laminated";
    if (v.packaging_support === "hdpe") return "hdpe";
    return packagingByVariantId[v.id] ?? v.default_packaging;
  };

  const totals = useMemo(() => {
    if (!brand) {
      return {
        selectedRows: 0,
        totalBags: 0,
        totalTons: 0,
        appliedSlab: null,
        nextSlab: null,
        slabDiscountPerBag: 0,
        bulkSavingsInr: 0,
        baseSubtotalInr: 0,
        unloadingChargeInr: 0,
        grandTotalInr: 0,
        vehicle: null
      };
    }

    let selectedRows = 0;
    let totalBags = 0;
    let baseSubtotalInr = 0;

    for (const v of variants) {
      const bags = Math.max(0, bagsByVariantId[v.id] ?? 0);
      if (bags <= 0) continue;
      selectedRows += 1;
      totalBags += bags;
      const pkg = getPackaging(v);
      const unitRate =
        v.base_price_per_bag_inr +
        (pkg === "laminated" ? v.laminated_extra_per_bag_inr : 0);
      baseSubtotalInr += bags * unitRate;
    }

    const totalTons = bagsToTons(totalBags);
    const appliedSlab = getApplicableCementBulkSlab(totalBags, brand.bulk_slabs);
    const nextSlab = getNextCementBulkSlab(totalBags, brand.bulk_slabs);
    const slabDiscountPerBag = appliedSlab?.discount_per_bag_inr ?? 0;
    const bulkSavingsInr = Math.round(totalBags * slabDiscountPerBag);
    const netBagsInr = Math.max(0, Math.round(baseSubtotalInr) - bulkSavingsInr);
    const unloadingChargeInr = calculateCementUnloadingInr({
      totalBags,
      floor: unloadingFloor,
      upperFloorNumber,
      unloading: brand.unloading
    });
    const grandTotalInr = netBagsInr + unloadingChargeInr;
    const vehicle = recommendCementVehicle(totalBags);

    return {
      selectedRows,
      totalBags,
      totalTons,
      appliedSlab,
      nextSlab,
      slabDiscountPerBag,
      bulkSavingsInr,
      baseSubtotalInr: Math.round(baseSubtotalInr),
      unloadingChargeInr,
      grandTotalInr,
      vehicle
    };
  }, [
    brand,
    variants,
    bagsByVariantId,
    packagingByVariantId,
    unloadingFloor,
    upperFloorNumber
  ]);

  const isMoqSatisfied = !brand || totals.totalBags === 0 || totals.totalBags >= brand.moq_bags;

  const handleMeetMoq = () => {
    if (!brand || variants.length === 0) return;
    setTonDraftByVariantId({});
    const firstActive =
      variants.find((v) => (bagsByVariantId[v.id] ?? 0) > 0) ?? variants[0];
    setVariantBags(firstActive.id, brand.moq_bags, firstActive.stock_bags);
  };

  const handleAddToCart = () => {
    if (!brand || !hasLiveSeller || totals.totalBags === 0 || !isMoqSatisfied || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      const resolvedPackaging: Record<string, CementPackaging> = {};
      for (const v of variants) {
        resolvedPackaging[v.id] = getPackaging(v);
      }
      const batch = upsertCementCartBatch({
        brand,
        uomPreference: uom,
        bagsByVariantId,
        packagingByVariantId: resolvedPackaging,
        variants,
        unloadingFloor,
        upperFloorNumber
      });

      if (batch) {
        setCartNotice(
          `${existingMatchingBatch ? "Updated cart batch:" : "Added"} ${totals.totalBags.toLocaleString(
            "en-IN"
          )} bags (${totals.totalTons.toFixed(2)} MT) of ${brand.name} across ${
            totals.selectedRows
          } grade(s) in your cart.`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading && !brand) {
    return (
      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6 lg:px-6">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-14 rounded-xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </main>
    );
  }

  if (!brand) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-xl font-black text-etukas-black">Cement Brand Not Found</h1>
        <p className="mt-2 text-sm text-gray-500">
          We couldn&apos;t find that cement brand. Browse all verified Tier-1 &amp; Regional cement brands below.
        </p>
        <Link
          to="/products/cement"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700"
        >
          <ArrowLeft size={15} /> Back to Cement Brands
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50/70 pb-56 md:pb-36">
      {/* Brand Header & Freshness Guarantee */}
      <section className="border-b border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:py-5 lg:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/products/cement"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 transition hover:text-etukas-red"
            >
              <ArrowLeft size={14} />
              <span>All Cement Brands</span>
            </Link>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-gray-500">
              <MapPin size={12} className="text-etukas-red" />
              <span>{deliveryLabel}</span>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <CementBrandVisual brand={brand} mode="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-black tracking-tight text-etukas-black sm:text-2xl">
                    {brand.name}
                  </h1>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase",
                      brand.tier === "tier1"
                        ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    )}
                  >
                    {brand.tier === "tier1" ? "Tier-1 National" : "TS & AP Regional"}
                  </span>
                </div>

                <p className="mt-0.5 text-xs text-gray-500">
                  {brand.manufacturer} • {brand.origin_region}
                  {brand.store_name ? ` • Depot: ${brand.store_name}` : ""}
                </p>

                {/* BIS Certification Tags + Manufacturing Freshness Badge */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {brand.bis_codes.map((code) => (
                    <span
                      key={code}
                      className="rounded-lg bg-gray-100 px-2 py-0.5 text-[11px] font-extrabold text-gray-800"
                    >
                      BIS {code}
                    </span>
                  ))}
                  {brand.is_fresh_stock ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-200">
                      <ShieldCheck size={12} /> {CEMENT_FRESHNESS_GUARANTEE} (Batch: {brand.batch_date})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 ring-1 ring-amber-200">
                      <AlertTriangle size={12} /> Stock Batch Date: {brand.batch_date} ({brand.freshness_days}d old)
                    </span>
                  )}
                  <span className="rounded-lg bg-etukas-pink px-2 py-0.5 text-[11px] font-extrabold text-etukas-red">
                    MOQ: {brand.moq_bags} Bags
                  </span>
                </div>
              </div>
            </div>

            {/* Right Controls: Bag Calculator + Bags/MT Toggle */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center shrink-0">
              <button
                type="button"
                onClick={() => setIsCalcOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-etukas-red/30 bg-etukas-pink/70 px-3.5 py-2 text-xs font-extrabold text-etukas-red transition hover:bg-etukas-pink"
              >
                <Calculator size={14} />
                <span>How Many Bags Do I Need?</span>
              </button>

              <div
                role="group"
                aria-label="Cement order unit toggle"
                className="inline-flex items-center rounded-xl border border-gray-200 bg-gray-100 p-1"
              >
                <span className="px-2 text-[11px] font-bold text-gray-500">
                  Order by:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUom("bags");
                    setTonDraftByVariantId({});
                  }}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-extrabold transition",
                    uom === "bags"
                      ? "bg-white text-etukas-red shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  )}
                >
                  Bags (50 kg)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUom("tons");
                    setTonDraftByVariantId({});
                  }}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-extrabold transition",
                    uom === "tons"
                      ? "bg-white text-etukas-red shadow-xs"
                      : "text-gray-600 hover:text-gray-900"
                  )}
                >
                  Metric Tons
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 lg:px-6">
        {/* Multi-Seller Picker OR Indicative Reference Guard */}
        {offers.length > 1 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-black text-etukas-black">
              <Store size={14} className="text-etukas-red" />
              <span>Choose Verified Local Cement Depot ({offers.length} stores)</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {offers.map((offer) => {
                const selected = offer.store_product_id === brand.store_product_id;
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
                        ₹{offer.starting_price_per_bag_inr.toLocaleString("en-IN")}/bag
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      {offer.store_city}
                      {offer.distance_km != null ? ` • ${offer.distance_km} km` : ""} • MOQ{" "}
                      {offer.moq_bags} bags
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
                    Indicative Market Rate — No Verified Depot Stocked Yet
                  </strong>
                  <p className="mt-0.5 leading-relaxed text-amber-900">
                    Use the grade matrix and bag calculator below to plan your RCC slab or masonry requirement. Select an active verified seller below to place an instant order.
                  </p>
                </div>
                {liveAlternateBrands.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-amber-900">
                      Live Verified Sellers:
                    </span>
                    {liveAlternateBrands.slice(0, 4).map((alt) => (
                      <Link
                        key={`${alt.slug}-${alt.store_product_id}`}
                        to={`/products/cement/${encodeURIComponent(alt.slug)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-etukas-black hover:border-etukas-red hover:text-etukas-red"
                      >
                        <span>
                          {alt.name} ({alt.store_name || alt.store_city})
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

        {/* Dynamic Bulk Slab Pricing Strip */}
        <section
          aria-label="Bulk slab pricing"
          className="rounded-2xl border border-gray-200 bg-white p-3.5 shadow-xs sm:px-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-etukas-black">
              <Tag size={14} className="text-etukas-red" />
              Dynamic Bulk Slab Discounts (Applied across all grades combined)
            </span>
            {totals.nextSlab ? (
              <span className="text-[11px] font-bold text-orange-700">
                Add <strong>{totals.nextSlab.bagsNeeded}</strong> more bags to unlock{" "}
                <strong>
                  ₹{totals.nextSlab.slab.discount_per_bag_inr}/bag OFF
                </strong>{" "}
                ({totals.nextSlab.slab.label})
              </span>
            ) : totals.appliedSlab && totals.appliedSlab.discount_per_bag_inr > 0 ? (
              <span className="text-[11px] font-black text-emerald-700">
                Max Slab Unlocked! Saving ₹
                {totals.bulkSavingsInr.toLocaleString("en-IN")} (₹
                {totals.slabDiscountPerBag}/bag off)
              </span>
            ) : null}
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(() => {
              const firstSlab = brand.bulk_slabs[0];
              const displaySlabs =
                firstSlab && firstSlab.min_bags > brand.moq_bags
                  ? [
                      {
                        min_bags: brand.moq_bags,
                        max_bags: firstSlab.min_bags - 1,
                        discount_per_bag_inr: 0,
                        label: `${brand.moq_bags}–${firstSlab.min_bags - 1} Bags`
                      },
                      ...brand.bulk_slabs
                    ]
                  : brand.bulk_slabs;
              return displaySlabs.map((slab) => {
                const active = totals.appliedSlab
                  ? totals.appliedSlab.min_bags === slab.min_bags
                  : totals.totalBags >= slab.min_bags &&
                    (slab.max_bags == null || totals.totalBags <= slab.max_bags);
                const samplePrice =
                  brand.starting_price_per_bag_inr - slab.discount_per_bag_inr;
                return (
                  <div
                    key={slab.label}
                    className={cn(
                      "flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition",
                      active
                        ? "border-emerald-500 bg-emerald-50 ring-1 ring-emerald-300"
                        : "border-gray-200 bg-gray-50"
                    )}
                  >
                    <div>
                      <span
                        className={cn(
                          "block font-black",
                          active ? "text-emerald-900" : "text-etukas-black"
                        )}
                      >
                        {slab.label}
                      </span>
                      <span className="text-[10px] font-semibold text-gray-500">
                        {slab.discount_per_bag_inr === 0
                          ? "Standard Depot Rate"
                          : `Save ₹${slab.discount_per_bag_inr} / bag`}
                      </span>
                    </div>
                    <div className="text-right">
                      <span
                        className={cn(
                          "text-sm font-black tabular-nums",
                          active ? "text-emerald-700" : "text-etukas-black"
                        )}
                      >
                        From ₹{samplePrice}/bag
                      </span>
                      {active ? (
                        <span className="block text-[10px] font-extrabold text-emerald-700">
                          ACTIVE TIER ✓
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </section>

        {/* Bag Calculator Applied Banner */}
        {calcBanner ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="shrink-0 text-emerald-700" />
              <span className="font-bold">{calcBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setBagsByVariantId({});
                setCalcBanner(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <RotateCcw size={11} /> Clear
            </button>
          </div>
        ) : null}

        {/* MOQ Warning Banner */}
        {!isMoqSatisfied ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-300 bg-orange-50 px-4 py-3 text-xs text-orange-950">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0 text-orange-600" />
              <span>
                Minimum dispatch for <strong>{brand.name}</strong> is{" "}
                <strong>{brand.moq_bags} bags</strong> (currently {totals.totalBags} bags).
              </span>
            </div>
            <button
              type="button"
              onClick={handleMeetMoq}
              className="rounded-xl bg-orange-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-orange-700"
            >
              Set to {brand.moq_bags} Bags
            </button>
          </div>
        ) : null}

        {/* Cart Confirmation Banner */}
        {cartNotice ? (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 shadow-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-emerald-950">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-xs font-extrabold sm:text-sm">{cartNotice}</p>
                <p className="mt-0.5 text-[11px] text-emerald-800">
                  {totals.vehicle
                    ? `Recommended vehicle: ${totals.vehicle.label} (${totals.vehicle.capacityLabel}).`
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
            const bags = bagsByVariantId[v.id] ?? 0;
            const tons = bagsToTons(bags);
            const pkg = getPackaging(v);
            const effectiveUnitPrice =
              v.base_price_per_bag_inr +
              (pkg === "laminated" ? v.laminated_extra_per_bag_inr : 0) -
              totals.slabDiscountPerBag;
            const rowSubtotal = Math.round(bags * effectiveUnitPrice);
            const isSelected = bags > 0;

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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-etukas-pink px-2 py-0.5 text-[10px] font-black text-etukas-red">
                        {v.grade}
                      </span>
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-700">
                        {v.is_code}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-black text-etukas-black">
                      {v.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] font-medium text-gray-500">
                      {v.best_for}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-black tabular-nums text-etukas-black">
                      ₹
                      {(uom === "tons"
                        ? effectiveUnitPrice * CEMENT_BAGS_PER_TON
                        : effectiveUnitPrice
                      ).toLocaleString("en-IN")}
                    </div>
                    <div className="text-[10px] font-semibold text-gray-500">
                      / {uom === "tons" ? "MT" : "bag"} (incl. GST)
                    </div>
                  </div>
                </div>

                {/* Packaging Selector */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-gray-400">
                    Bag Type:
                  </span>
                  {v.packaging_support !== "laminated" ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPackagingByVariantId((p) => ({ ...p, [v.id]: "hdpe" }))
                      }
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-[11px] font-bold transition",
                        pkg === "hdpe"
                          ? "border-etukas-black bg-etukas-black text-white"
                          : "border-gray-200 bg-gray-50 text-gray-700"
                      )}
                    >
                      Standard HDPE
                    </button>
                  ) : null}
                  {v.packaging_support !== "hdpe" ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPackagingByVariantId((p) => ({
                          ...p,
                          [v.id]: "laminated"
                        }))
                      }
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-[11px] font-bold transition",
                        pkg === "laminated"
                          ? "border-blue-700 bg-blue-700 text-white"
                          : "border-gray-200 bg-gray-50 text-gray-700"
                      )}
                    >
                      Laminated Moisture-Proof
                      {v.laminated_extra_per_bag_inr > 0
                        ? ` (+₹${v.laminated_extra_per_bag_inr})`
                        : ""}
                    </button>
                  ) : null}
                </div>

                {/* Quick Presets */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {uom === "bags"
                    ? BAG_QUICK_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            incrementVariantBags(v.id, p.bags, v.stock_bags)
                          }
                          className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-extrabold text-gray-800 hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                        >
                          {p.label}
                        </button>
                      ))
                    : TON_QUICK_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            incrementVariantBags(
                              v.id,
                              tonsToBags(p.tons),
                              v.stock_bags
                            )
                          }
                          className="rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-extrabold text-gray-800 hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                        >
                          {p.label}
                        </button>
                      ))}
                </div>

                {/* Stepper + Subtotal */}
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
                  {uom === "bags" ? (
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-label={`Decrease ${v.name} bags`}
                        onClick={() =>
                          incrementVariantBags(v.id, -5, v.stock_bags)
                        }
                        disabled={bags <= 0}
                        className="flex h-9 w-9 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={v.stock_bags}
                        aria-label={`${v.name} bags`}
                        value={bags}
                        onChange={(e) =>
                          setVariantBags(
                            v.id,
                            parseInt(e.target.value || "0", 10) || 0,
                            v.stock_bags
                          )
                        }
                        className="h-9 w-16 border-y border-gray-200 bg-white text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${v.name} bags`}
                        onClick={() =>
                          incrementVariantBags(v.id, 5, v.stock_bags)
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center">
                        <button
                          type="button"
                          aria-label={`Decrease ${v.name} metric tons`}
                          onClick={() =>
                            setVariantTons(v, Math.max(0, tons - 0.5))
                          }
                          disabled={bags <= 0}
                          className="flex h-9 w-8 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                        >
                          <Minus size={13} />
                        </button>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          step="0.5"
                          aria-label={`${v.name} metric tons`}
                          value={
                            tonDraftByVariantId[v.id] !== undefined
                              ? tonDraftByVariantId[v.id]
                              : tons || ""
                          }
                          placeholder="0.0"
                          onChange={(e) => {
                            const raw = e.target.value;
                            setTonDraftByVariantId((prev) => ({ ...prev, [v.id]: raw }));
                            if (raw.trim() === "") {
                              setVariantTons(v, 0);
                              return;
                            }
                            const parsed = parseFloat(raw);
                            if (!Number.isNaN(parsed) && parsed >= 0) {
                              setVariantTons(v, parsed);
                            }
                          }}
                          onBlur={() =>
                            setTonDraftByVariantId((prev) => {
                              if (prev[v.id] === undefined) return prev;
                              const next = { ...prev };
                              delete next[v.id];
                              return next;
                            })
                          }
                          className="h-9 w-16 border-y border-gray-200 bg-white px-1 text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                        />
                        <button
                          type="button"
                          aria-label={`Increase ${v.name} metric tons`}
                          onClick={() => setVariantTons(v, tons + 0.5)}
                          className="flex h-9 w-8 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <span className="text-[11px] font-bold text-gray-500">
                        MT ({bags} bags)
                      </span>
                    </div>
                  )}

                  <div className="text-right">
                    <span className="block text-[10px] font-semibold text-gray-400">
                      {isSelected
                        ? `${tons.toFixed(2)} MT (${bags} bags)`
                        : `Stock: ${v.stock_bags} bags`}
                    </span>
                    <span
                      className={cn(
                        "text-sm font-black tabular-nums",
                        isSelected ? "text-etukas-red" : "text-gray-400"
                      )}
                    >
                      ₹{rowSubtotal.toLocaleString("en-IN")}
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
                <th className="px-5 py-3.5">Grade &amp; Best Application</th>
                <th className="px-5 py-3.5">Bag Packaging</th>
                <th className="px-5 py-3.5">
                  Rate ({uom === "tons" ? "₹ / MT" : "₹ / 50 kg Bag"})
                </th>
                <th className="px-5 py-3.5">
                  Quick Presets &amp; Quantity ({uom === "tons" ? "Metric Tons" : "Bags"})
                </th>
                <th className="px-5 py-3.5 text-right">Weight</th>
                <th className="px-5 py-3.5 text-right">Row Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {variants.map((v) => {
                const bags = bagsByVariantId[v.id] ?? 0;
                const tons = bagsToTons(bags);
                const pkg = getPackaging(v);
                const effectiveUnitPrice =
                  v.base_price_per_bag_inr +
                  (pkg === "laminated" ? v.laminated_extra_per_bag_inr : 0) -
                  totals.slabDiscountPerBag;
                const rowSubtotal = Math.round(bags * effectiveUnitPrice);
                const isSelected = bags > 0;

                return (
                  <tr
                    key={v.id}
                    className={cn(
                      "transition-colors",
                      isSelected ? "bg-etukas-pink/35" : "hover:bg-gray-50/80"
                    )}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-etukas-pink px-2 py-0.5 text-[11px] font-black text-etukas-red">
                          {v.grade}
                        </span>
                        <span className="text-[11px] font-bold text-gray-500">
                          {v.is_code}
                        </span>
                      </div>
                      <div className="mt-1 text-base font-black text-etukas-black">
                        {v.name}
                      </div>
                      <div className="text-xs font-medium text-gray-500">
                        {v.best_for}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-col gap-1.5">
                        {v.packaging_support !== "laminated" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPackagingByVariantId((p) => ({
                                ...p,
                                [v.id]: "hdpe"
                              }))
                            }
                            className={cn(
                              "w-fit rounded-lg border px-2.5 py-1 text-[11px] font-bold transition",
                              pkg === "hdpe"
                                ? "border-etukas-black bg-etukas-black text-white"
                                : "border-gray-200 bg-gray-50 text-gray-700"
                            )}
                          >
                            Standard HDPE
                          </button>
                        ) : null}
                        {v.packaging_support !== "hdpe" ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPackagingByVariantId((p) => ({
                                ...p,
                                [v.id]: "laminated"
                              }))
                            }
                            className={cn(
                              "w-fit rounded-lg border px-2.5 py-1 text-[11px] font-bold transition",
                              pkg === "laminated"
                                ? "border-blue-700 bg-blue-700 text-white"
                                : "border-gray-200 bg-gray-50 text-gray-700"
                            )}
                          >
                            Laminated Moisture-Proof
                            {v.laminated_extra_per_bag_inr > 0
                              ? ` (+₹${v.laminated_extra_per_bag_inr})`
                              : ""}
                          </button>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="font-black tabular-nums text-etukas-black">
                        ₹
                        {(uom === "tons"
                          ? effectiveUnitPrice * CEMENT_BAGS_PER_TON
                          : effectiveUnitPrice
                        ).toLocaleString("en-IN")}
                        <span className="text-xs font-semibold text-gray-500">
                          {" "}
                          / {uom === "tons" ? "MT" : "bag"}
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-400">
                        {uom === "tons"
                          ? `₹${effectiveUnitPrice}/bag`
                          : `₹${(
                              effectiveUnitPrice * CEMENT_BAGS_PER_TON
                            ).toLocaleString("en-IN")}/MT`}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1">
                          {uom === "bags"
                            ? BAG_QUICK_PRESETS.map((p) => (
                                <button
                                  key={p.label}
                                  type="button"
                                  onClick={() =>
                                    incrementVariantBags(
                                      v.id,
                                      p.bags,
                                      v.stock_bags
                                    )
                                  }
                                  className="rounded-lg border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-extrabold text-gray-700 hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                                >
                                  {p.label}
                                </button>
                              ))
                            : TON_QUICK_PRESETS.map((p) => (
                                <button
                                  key={p.label}
                                  type="button"
                                  onClick={() =>
                                    incrementVariantBags(
                                      v.id,
                                      tonsToBags(p.tons),
                                      v.stock_bags
                                    )
                                  }
                                  className="rounded-lg border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-extrabold text-gray-700 hover:border-etukas-red hover:bg-etukas-pink hover:text-etukas-red"
                                >
                                  {p.label}
                                </button>
                              ))}
                        </div>

                        {uom === "bags" ? (
                          <div className="inline-flex items-center gap-2">
                            <div className="inline-flex items-center">
                              <button
                                type="button"
                                aria-label={`Decrease ${v.name} bags`}
                                onClick={() =>
                                  incrementVariantBags(v.id, -5, v.stock_bags)
                                }
                                disabled={bags <= 0}
                                className="flex h-9 w-9 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                max={v.stock_bags}
                                aria-label={`${v.name} bags`}
                                value={bags}
                                onChange={(e) =>
                                  setVariantBags(
                                    v.id,
                                    parseInt(e.target.value || "0", 10) || 0,
                                    v.stock_bags
                                  )
                                }
                                className="h-9 w-16 border-y border-gray-200 bg-white text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                              />
                              <button
                                type="button"
                                aria-label={`Increase ${v.name} bags`}
                                onClick={() =>
                                  incrementVariantBags(v.id, 5, v.stock_bags)
                                }
                                className="flex h-9 w-9 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            {isSelected ? (
                              <button
                                type="button"
                                onClick={() => setVariantBags(v.id, 0)}
                                className="text-[11px] font-bold text-gray-400 hover:text-etukas-red"
                              >
                                Clear
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <div className="inline-flex items-center">
                              <button
                                type="button"
                                aria-label={`Decrease ${v.name} metric tons`}
                                onClick={() =>
                                  setVariantTons(v, Math.max(0, tons - 0.5))
                                }
                                disabled={bags <= 0}
                                className="flex h-9 w-9 items-center justify-center rounded-l-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:opacity-40"
                              >
                                <Minus size={14} />
                              </button>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="0.5"
                                aria-label={`${v.name} metric tons`}
                                value={
                                  tonDraftByVariantId[v.id] !== undefined
                                    ? tonDraftByVariantId[v.id]
                                    : tons || ""
                                }
                                placeholder="0.0"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  setTonDraftByVariantId((prev) => ({
                                    ...prev,
                                    [v.id]: raw
                                  }));
                                  if (raw.trim() === "") {
                                    setVariantTons(v, 0);
                                    return;
                                  }
                                  const parsed = parseFloat(raw);
                                  if (!Number.isNaN(parsed) && parsed >= 0) {
                                    setVariantTons(v, parsed);
                                  }
                                }}
                                onBlur={() =>
                                  setTonDraftByVariantId((prev) => {
                                    if (prev[v.id] === undefined) return prev;
                                    const next = { ...prev };
                                    delete next[v.id];
                                    return next;
                                  })
                                }
                                className="h-9 w-16 border-y border-gray-200 bg-white px-1 text-center text-sm font-extrabold tabular-nums text-etukas-black outline-none focus:bg-red-50/40"
                              />
                              <button
                                type="button"
                                aria-label={`Increase ${v.name} metric tons`}
                                onClick={() => setVariantTons(v, tons + 0.5)}
                                className="flex h-9 w-9 items-center justify-center rounded-r-xl border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                              >
                                <Plus size={14} />
                              </button>
                            </div>
                            <span className="text-xs font-semibold text-gray-500">
                              MT ({bags} bags)
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right text-xs tabular-nums">
                      <span className="font-bold text-gray-900">
                        {tons.toFixed(2)} MT
                      </span>
                      <div className="text-[11px] text-gray-400">
                        {(bags * 50).toLocaleString("en-IN")} kg
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right">
                      <span
                        className={cn(
                          "text-base font-black tabular-nums",
                          isSelected ? "text-etukas-red" : "text-gray-400"
                        )}
                      >
                        ₹{rowSubtotal.toLocaleString("en-IN")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Unloading & Site Storage Note Section */}
        <section className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs md:grid-cols-2">
          <div className="space-y-2.5">
            <h2 className="flex items-center gap-1.5 text-sm font-black text-etukas-black">
              <Layers size={15} className="text-etukas-red" />
              <span>Unloading Preference</span>
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setUnloadingFloor("ground")}
                className={cn(
                  "rounded-xl border p-3 text-left transition",
                  unloadingFloor === "ground"
                    ? "border-etukas-red bg-etukas-pink/70 ring-1 ring-etukas-red/30"
                    : "border-gray-200 bg-gray-50 hover:border-gray-300"
                )}
              >
                <span className="block text-xs font-black text-etukas-black">
                  Ground Floor Unloading (Standard)
                </span>
                <span className="block text-[11px] text-gray-600">
                  {brand.unloading.mode === "included"
                    ? "Unloading included at site"
                    : `₹${brand.unloading.charge_per_bag_inr}/bag ground unloading`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setUnloadingFloor("upper")}
                className={cn(
                  "rounded-xl border p-3 text-left transition",
                  unloadingFloor === "upper"
                    ? "border-etukas-red bg-etukas-pink/70 ring-1 ring-etukas-red/30"
                    : "border-gray-200 bg-gray-50 hover:border-gray-300"
                )}
              >
                <span className="block text-xs font-black text-etukas-black">
                  Upper Floor Shifting
                </span>
                <span className="block text-[11px] text-gray-600">
                  +₹{brand.unloading.upper_floor_extra_per_bag_inr}/bag per floor
                </span>
              </button>
            </div>

            {unloadingFloor === "upper" ? (
              <div className="flex items-center gap-2 pt-1 text-xs">
                <span className="font-bold text-gray-700">Target Floor:</span>
                {[1, 2, 3, 4].map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setUpperFloorNumber(fl)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-extrabold",
                      upperFloorNumber === fl
                        ? "border-etukas-red bg-etukas-red text-white"
                        : "border-gray-200 bg-gray-50 text-gray-700"
                    )}
                  >
                    Floor {fl}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-950">
            <CloudRain size={18} className="mt-0.5 shrink-0 text-sky-700" />
            <div>
              <strong className="block font-extrabold">
                Monsoon Tarpaulin &amp; Site Storage Guidance
              </strong>
              <p className="mt-0.5 leading-relaxed text-sky-900">
                {CEMENT_MONSOON_STORAGE_NOTE}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* ================= STICKY BOTTOM SUMMARY & VEHICLE-FIT BAR ================= */}
      <div
        role="region"
        aria-label="Live cement order summary"
        className="fixed inset-x-0 bottom-[calc(3.55rem+env(safe-area-inset-bottom,0px))] z-30 border-t border-red-900/40 bg-gradient-to-r from-[#8f1419] via-[#C52228] to-[#9e141a] text-white shadow-[0_-6px_24px_rgba(0,0,0,0.22)] md:bottom-0 md:pb-safe"
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3 md:flex-row md:items-center md:justify-between lg:px-6">
          <div className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 sm:grid-cols-4 md:flex md:items-center md:gap-5">
            <div>
              <span className="block text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                Total Bags
              </span>
              <strong className="text-xs font-black tabular-nums sm:text-base">
                {totals.totalBags.toLocaleString("en-IN")} Bags
              </strong>
              <span className="block text-[10px] text-red-100/90 tabular-nums">
                {totals.totalTons.toFixed(2)} Tons
              </span>
            </div>

            <div className="border-l border-white/20 pl-3 md:pl-4">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                Bulk Savings
              </span>
              <strong className="text-xs font-black tabular-nums text-emerald-200 sm:text-base">
                ₹{totals.bulkSavingsInr.toLocaleString("en-IN")}
              </strong>
              <span className="hidden text-[10px] text-red-100/80 sm:block">
                {totals.appliedSlab?.label ?? "Standard slab"}
              </span>
            </div>

            <div className="sm:border-l sm:border-white/20 sm:pl-2 md:pl-4">
              <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-red-100/80 sm:text-[10px]">
                <Truck size={10} /> Vehicle Fit
              </span>
              <strong className="line-clamp-1 text-[11px] font-extrabold text-amber-200 sm:text-sm">
                {totals.vehicle ? totals.vehicle.label : "Select bags"}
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
                ₹{totals.grandTotalInr.toLocaleString("en-IN")}
              </strong>
              {totals.unloadingChargeInr > 0 ? (
                <span className="hidden text-[10px] text-amber-200 sm:block">
                  Incl. ₹{totals.unloadingChargeInr.toLocaleString("en-IN")} unloading
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasLiveSeller || totals.totalBags === 0 || !isMoqSatisfied || isSubmitting}
              onClick={handleAddToCart}
              className={cn(
                "flex w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-black shadow-md transition sm:text-sm md:w-auto",
                !hasLiveSeller || totals.totalBags === 0 || !isMoqSatisfied
                  ? "cursor-not-allowed bg-white/25 text-white/75"
                  : "bg-white text-etukas-red hover:bg-amber-50 active:scale-[0.98]"
              )}
            >
              <ShoppingCart size={15} />
              <span>
                {!hasLiveSeller
                  ? "No Local Seller Stock Yet"
                  : isSubmitting
                  ? "Adding..."
                  : totals.totalBags === 0
                  ? "Select Bags to Order"
                  : !isMoqSatisfied
                  ? `Min Order: ${brand.moq_bags} Bags`
                  : existingMatchingBatch
                  ? "Update Cart Batch"
                  : "Add Selected Bags to Cart"}
              </span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>

      <CementBagCalculatorDrawer
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
        brandName={brand.name}
        onApply={({ bags, recommendedGrade }) => {
          const matched =
            variants.find((v) => v.grade === recommendedGrade) ?? variants[0];
          if (!matched) return;
          setVariantBags(matched.id, bags, matched.stock_bags);
          setCalcBanner(
            `Applied Bag Calculator: ${bags} bags (${bagsToTons(bags).toFixed(
              2
            )} MT) to ${matched.name}`
          );
        }}
      />
    </main>
  );
}
