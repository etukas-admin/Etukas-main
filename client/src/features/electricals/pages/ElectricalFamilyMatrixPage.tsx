import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShoppingCart,
  Store,
  Truck,
  XCircle
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../lib/queryKeys";
import { marketplaceApi } from "../../../services/api";
import { getSelectedAddress } from "../../location/locationStore";
import { ComplementaryProductsStrip } from "../../products/ComplementaryProductsStrip";
import { upsertElectricalCartBatch } from "../electricalCartStore";

export function ElectricalFamilyMatrixPage() {
  const { familySlug = "" } = useParams();
  const navigate = useNavigate();
  const address = getSelectedAddress();

  const [selectedStoreId, setSelectedStoreId] = useState<string>("");
  const [showAllSizes, setShowAllSizes] = useState<boolean>(false);
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [optionMap, setOptionMap] = useState<Record<string, string>>({});
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: queryKeys.electricals.family(familySlug, {
      lat: address?.latitude ?? null,
      lng: address?.longitude ?? null
    }),
    queryFn: ({ signal }) =>
      marketplaceApi.electricalFamilyDetail(
        familySlug,
        { latitude: address?.latitude, longitude: address?.longitude },
        { signal }
      ),
    enabled: Boolean(familySlug)
  });

  const data = detailQuery.data;
  const offers = data?.partnerOffers ?? [];
  const activeOffer = offers.find((o) => o.storeId === selectedStoreId) ?? offers[0] ?? null;

  const familyOptions = useMemo(() => {
    const specs = data?.family.specsJson;
    return [...(specs?.color_variants ?? []), ...(specs?.cct_options ?? [])];
  }, [data?.family.specsJson]);

  const selectableOptions = useMemo(() => {
    if (activeOffer?.stockedOptions?.length) return activeOffer.stockedOptions;
    return familyOptions;
  }, [activeOffer?.stockedOptions, familyOptions]);

  const visibleRows = useMemo(() => {
    if (!data) return [];
    const base = activeOffer
      ? activeOffer.skus
      : data.skus.map((s) => ({
          ...s,
          effectivePrice: s.mrp,
          discountPct: 0,
          savingsPerUnit: 0,
          isCustomOverride: false,
          isInStock: false,
          leadTimeHours: 0,
          deliveryAvailable: false,
          pickupAvailable: false
        }));
    return showAllSizes ? base : base.filter((s) => s.isResidentialStandard);
  }, [data, activeOffer, showAllSizes]);

  const hiddenCount = useMemo(
    () => (data ? data.skus.filter((s) => !s.isResidentialStandard).length : 0),
    [data]
  );

  const totals = useMemo(() => {
    let selectedSkus = 0;
    let totalUnits = 0;
    let totalInr = 0;
    let totalSavingsInr = 0;
    for (const row of visibleRows) {
      const qty = qtyMap[row.id] ?? 0;
      if (qty <= 0) continue;
      selectedSkus += 1;
      totalUnits += qty;
      totalInr += qty * row.effectivePrice;
      totalSavingsInr += qty * row.savingsPerUnit;
    }
    return { selectedSkus, totalUnits, totalInr, totalSavingsInr };
  }, [visibleRows, qtyMap]);

  const handleQty = (skuId: string, next: number) => {
    setQtyMap((prev) => ({ ...prev, [skuId]: Math.max(0, Math.min(9999, next)) }));
  };

  const handleAddToCart = () => {
    if (!data || !activeOffer || totals.selectedSkus === 0) return;
    const selectedLines = activeOffer.skus
      .filter((s) => (qtyMap[s.id] ?? 0) > 0 && s.isInStock)
      .map((s) => ({
        electricalSkuId: s.id,
        skuCode: s.skuCode,
        variantLabel: s.variantLabel,
        selectedVariantOption:
          selectableOptions.length > 0 ? optionMap[s.id] || selectableOptions[0] : undefined,
        unitLabel: s.unitLabel,
        mrpInr: s.mrp,
        effectivePriceInr: s.effectivePrice,
        discountPct: s.discountPct,
        leadTimeHours: s.leadTimeHours,
        quantity: qtyMap[s.id]
      }));

    upsertElectricalCartBatch({
      familyId: data.family.id,
      familySlug: data.family.slug,
      familyName: data.family.name,
      brandName: data.family.brandName,
      mode: data.family.mode,
      subCategory: data.family.subCategory,
      insulationOrGrade: data.family.insulationOrGrade,
      imageUrl: data.family.imageUrl,
      storeId: activeOffer.storeId,
      partnerId: activeOffer.partnerId,
      storeName: activeOffer.storeName,
      storeCity: activeOffer.storeCity,
      selectedLines
    });
    setQtyMap({});
    setAddedBanner(
      `Added ${selectedLines.length} item${selectedLines.length === 1 ? "" : "s"} from ${activeOffer.storeName} to cart.`
    );
  };

  if (detailQuery.isLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="mt-4 h-96 rounded-2xl" />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-lg font-extrabold text-gray-900">Electrical product family not found</p>
        <Link
          to="/products/electrical-materials"
          className="mt-4 inline-block text-sm font-bold text-etukas-red hover:underline"
        >
          ← Back to Electricals Hub
        </Link>
      </main>
    );
  }

  const specs = data.family.specsJson;

  return (
    <main className="mx-auto max-w-7xl px-4 pb-32 pt-6 lg:px-6">
      <Link
        to={`/products/electrical-materials?mode=${data.family.mode}`}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-etukas-red"
      >
        <ArrowLeft size={14} /> Back to Electricals Hub
      </Link>

      {/* PDP Header */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-etukas-pink px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-etukas-red">
            {data.family.brandName}
          </span>
          <span className="rounded-full bg-gray-900 px-2.5 py-0.5 text-[10px] font-bold text-white">
            {data.family.insulationOrGrade}
          </span>
          {data.family.standardCode && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
              {data.family.standardCode}
            </span>
          )}
          {specs?.isi_certified && (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-800">
              ISI Certified
            </span>
          )}
          {specs?.bee_stars && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
              {specs.bee_stars}-Star BEE
            </span>
          )}
          {specs?.warranty_years && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
              {specs.warranty_years} Yr Warranty
            </span>
          )}
        </div>

        <h1 className="mt-2 text-2xl font-black text-gray-900 sm:text-3xl">{data.family.name}</h1>
        {data.family.seriesName && (
          <p className="mt-0.5 text-xs font-semibold text-gray-500 sm:text-sm">
            Series: {data.family.seriesName}
            {specs?.cutout_mm ? ` • Cutout: ${specs.cutout_mm}` : ""}
          </p>
        )}

        {specs?.series_lock_note && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{specs.series_lock_note}</span>
          </div>
        )}

        {(specs?.included_parts?.length || specs?.excluded_parts?.length) && (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {specs?.included_parts?.length ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs">
                <p className="font-extrabold text-emerald-900">Included</p>
                <ul className="mt-1 space-y-0.5 text-emerald-800">
                  {specs.included_parts.map((p) => (
                    <li key={p} className="flex items-center gap-1.5">
                      <CheckCircle2 size={12} /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {specs?.excluded_parts?.length ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-xs">
                <p className="font-extrabold text-amber-900">Sold Separately</p>
                <ul className="mt-1 space-y-0.5 text-amber-800">
                  {specs.excluded_parts.map((p) => (
                    <li key={p} className="flex items-center gap-1.5">
                      <XCircle size={12} /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {addedBanner && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <span>{addedBanner}</span>
          <button
            type="button"
            onClick={() => navigate("/cart")}
            className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white hover:bg-emerald-800"
          >
            Go to Cart →
          </button>
        </div>
      )}

      {/* Dealer Selector */}
      <section className="mt-5">
        <h2 className="mb-2.5 text-sm font-extrabold uppercase tracking-wider text-gray-500">
          1. Select Verified Electrical Dealer ({offers.length})
        </h2>
        {offers.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            No local dealer has activated online pricing for this brand/series yet. Showing Master MRP reference below — upload an Electrician's Slip on the Electricals Hub for fast bundled quotes.
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => {
              const isSelected = activeOffer?.storeId === offer.storeId;
              return (
                <button
                  key={offer.storeId}
                  type="button"
                  onClick={() => {
                    setSelectedStoreId(offer.storeId);
                    setQtyMap({});
                  }}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-etukas-red bg-red-50/60 ring-1 ring-etukas-red/30"
                      : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate text-sm font-extrabold text-gray-900">
                        <Store size={14} className="shrink-0 text-etukas-red" /> {offer.storeName}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-gray-600">
                        <MapPin size={11} /> {offer.storeCity}
                        {offer.distanceKm != null ? ` • ${offer.distanceKm} km` : ""}
                      </p>
                    </div>
                    {offer.maxDiscountPct > 0 && (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums">
                        {offer.maxDiscountPct}% OFF
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] font-bold">
                    {offer.deliveryAvailable && (
                      <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-gray-700">
                        <Truck size={10} /> Delivery
                      </span>
                    )}
                    {offer.leadTimeHours > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                        <Clock size={10} /> {offer.leadTimeHours}h Order
                      </span>
                    ) : (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">
                        Ready Stock
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Multi-Row Size / Rating / Wattage Matrix */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-slate-50 px-4 py-3 sm:px-5">
          <h2 className="text-sm font-extrabold text-gray-900">
            2. Select Sizes, Color / CCT & Quantities
          </h2>
          {hiddenCount > 0 && (
            <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setShowAllSizes(false)}
                className={`rounded-md px-2.5 py-1 transition ${
                  !showAllSizes ? "bg-etukas-black text-white" : "text-gray-600"
                }`}
              >
                Residential Standard
              </button>
              <button
                type="button"
                onClick={() => setShowAllSizes(true)}
                className={`rounded-md px-2.5 py-1 transition ${
                  showAllSizes ? "bg-etukas-black text-white" : "text-gray-600"
                }`}
              >
                All Sizes (+{hiddenCount})
              </button>
            </div>
          )}
        </div>

        <div className="divide-y divide-gray-100">
          {visibleRows.map((row) => {
            const qty = qtyMap[row.id] ?? 0;
            const chosenOption =
              selectableOptions.length > 0 ? optionMap[row.id] || selectableOptions[0] : "";
            return (
              <div
                key={row.id}
                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-extrabold text-gray-900 sm:text-sm">
                      {row.variantLabel}
                    </p>
                    {row.usageHint && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {row.usageHint}
                      </span>
                    )}
                    {row.isInStock && row.leadTimeHours > 0 && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                        <Clock size={10} /> {row.leadTimeHours}h Order
                      </span>
                    )}
                    {!row.isInStock && activeOffer && (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                        Out of Stock
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    SKU: {row.skuCode} • Unit: {row.unitLabel}
                  </p>

                  {/* Color / CCT Option Pills (zero SKU row bloat) */}
                  {selectableOptions.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {selectableOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setOptionMap((p) => ({ ...p, [row.id]: opt }))}
                          className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                            chosenOption === opt
                              ? "border-indigo-600 bg-indigo-600 text-white"
                              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="text-left sm:text-right">
                    <div className="flex items-baseline gap-1.5 sm:justify-end">
                      <strong className="text-sm font-black tabular-nums text-gray-900 sm:text-base">
                        ₹{row.effectivePrice.toLocaleString("en-IN")}
                      </strong>
                      {row.mrp > row.effectivePrice && (
                        <span className="text-[11px] tabular-nums text-gray-400 line-through">
                          ₹{row.mrp.toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                    {row.discountPct > 0 && (
                      <span className="text-[10px] font-bold text-emerald-700 tabular-nums">
                        {row.discountPct}% off MRP (Save ₹{row.savingsPerUnit.toLocaleString("en-IN")})
                      </span>
                    )}
                  </div>

                  {activeOffer && row.isInStock ? (
                    <div className="inline-flex items-center rounded-xl border border-gray-200 bg-white">
                      <button
                        type="button"
                        aria-label={`Decrease ${row.variantLabel}`}
                        onClick={() => handleQty(row.id, qty - 1)}
                        className="grid h-11 w-11 place-items-center text-gray-600 hover:bg-gray-50"
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) => handleQty(row.id, Number(e.target.value || 0))}
                        className="h-11 w-12 border-x border-gray-100 text-center text-xs font-black tabular-nums outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`Increase ${row.variantLabel}`}
                        onClick={() => handleQty(row.id, qty + 1)}
                        className="grid h-11 w-11 place-items-center text-gray-600 hover:bg-gray-50"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  ) : (
                    <span className="w-24 text-right text-[11px] font-semibold text-gray-400">
                      {activeOffer ? "Unavailable" : "MRP ref."}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-8">
        <ComplementaryProductsStrip
          sourceCategory="electrical-materials"
          title="Often Bought Together for Electrical Work"
          subtitle="Pair with local plumbing, paints & site finishing materials"
        />
      </div>

      {/* Sticky Live Subtotal Footer */}
      {totals.selectedSkus > 0 && activeOffer && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-gray-500">
                {totals.totalUnits} units ({totals.selectedSkus} sizes)
                {totals.totalSavingsInr > 0
                  ? ` • Saved ₹${Math.round(totals.totalSavingsInr).toLocaleString("en-IN")}`
                  : ""}
              </p>
              <p className="text-lg font-black tabular-nums text-gray-900">
                ₹{Math.round(totals.totalInr).toLocaleString("en-IN")}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddToCart}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-etukas-red px-5 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-red-700"
            >
              <ShoppingCart size={16} />
              Add Selected to Cart
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
