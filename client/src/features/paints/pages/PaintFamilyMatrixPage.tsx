import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Truck
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  computePaintCoverageEstimate,
  type ShadeTier
} from "@etukas/shared";
import { Button } from "../../../components/ui/Button";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../lib/queryKeys";
import { getStoredUser, marketplaceApi } from "../../../services/api";
import {
  createSafeImageHandler,
  FALLBACK_PRODUCT_IMAGE
} from "../../../utils/imageFallback";
import { getSelectedAddress } from "../../location/locationStore";
import { ComplementaryProductsStrip } from "../../products/ComplementaryProductsStrip";
import { upsertPaintCartBatch } from "../paintsCartStore";

export function PaintFamilyMatrixPage() {
  const { familySlug = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = getStoredUser();
  const address = getSelectedAddress();

  const [selectedStoreId, setSelectedStoreId] = useState("");
  const [shadeMode, setShadeMode] = useState<"base_white" | "custom_tint">("base_white");
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  // Coverage calculator state
  const [areaSqft, setAreaSqft] = useState("1000");
  const [coats, setCoats] = useState("2");

  // Shade code inputs
  const [onePriceShadeCode, setOnePriceShadeCode] = useState("");
  const [onePriceShadeName, setOnePriceShadeName] = useState("");
  const [tintSkuId, setTintSkuId] = useState("");
  const [tintQty, setTintQty] = useState("1");
  const [tintShadeCode, setTintShadeCode] = useState("");
  const [tintShadeName, setTintShadeName] = useState("");
  const [tintTier, setTintTier] = useState<ShadeTier>("light");
  const [ackMap, setAckMap] = useState<Record<string, boolean>>({});
  const [shadeNotice, setShadeNotice] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: queryKeys.paints.family(familySlug, {
      lat: address?.latitude ?? null,
      lng: address?.longitude ?? null
    }),
    queryFn: ({ signal }) =>
      marketplaceApi.paintFamilyDetail(
        familySlug,
        { latitude: address?.latitude, longitude: address?.longitude },
        { signal }
      ),
    enabled: Boolean(familySlug)
  });

  const myShadesQuery = useQuery({
    queryKey: queryKeys.paints.myShades(),
    queryFn: ({ signal }) => marketplaceApi.paintMyShadeConfirmations({ signal }),
    enabled: Boolean(user) && detailQuery.data?.family.shadePricingMode === "tint_quote_required"
  });

  const requestShadeMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.paintCreateShadeConfirmation({
        partnerId: activeOffer!.partnerId,
        masterSkuId: tintSkuId || detailQuery.data!.skus[0].id,
        quantity: Math.max(1, Number(tintQty || 1)),
        shadeCode: tintShadeCode.trim(),
        shadeName: tintShadeName.trim() || undefined,
        shadeTier: tintTier
      }),
    onSuccess: () => {
      setShadeNotice("Shade quote request sent to tinting dealer! Check status below.");
      setTintShadeCode("");
      setTintShadeName("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.myShades() });
    },
    onError: (err: any) => setShadeNotice(err?.message || "Could not submit shade request.")
  });

  const confirmShadeMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.paintConfirmShade(id, true),
    onSuccess: () => {
      setShadeNotice("Shade locked! Click 'Add Locked Shade to Cart' to checkout.");
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.myShades() });
    }
  });

  const data = detailQuery.data;
  const allOffers = data?.partnerOffers ?? [];
  const offers =
    shadeMode === "custom_tint" && data?.family.shadePricingMode === "tint_quote_required"
      ? allOffers.filter((o) => o.hasTintingMachine)
      : allOffers;
  const activeOffer = offers.find((o) => o.storeId === selectedStoreId) ?? offers[0] ?? null;

  const packRows = useMemo(() => {
    if (!data || !activeOffer) return [];
    return activeOffer.skus;
  }, [data, activeOffer]);

  const calcResult = useMemo(() => {
    if (!data?.family.coverageSqftPerUnit || data.skus.length === 0) return null;
    return computePaintCoverageEstimate({
      areaSqft: Number(areaSqft || 0),
      coverageSqftPerUnit: data.family.coverageSqftPerUnit,
      coats: Number(coats || data.family.recommendedCoats),
      recommendedCoats: data.family.recommendedCoats,
      availablePacks: data.skus.map((s) => ({
        skuId: s.id,
        packSizeValue: s.packSizeValue,
        packUnit: s.packUnit,
        variantLabel: s.variantLabel
      }))
    });
  }, [data, areaSqft, coats]);

  const totals = useMemo(() => {
    let selectedSkus = 0;
    let totalUnits = 0;
    let totalInr = 0;
    let totalSavingsInr = 0;
    for (const r of packRows) {
      const q = qtyMap[r.id] ?? 0;
      if (q <= 0) continue;
      selectedSkus += 1;
      totalUnits += q;
      totalInr += q * r.effectiveBasePrice;
      totalSavingsInr += q * r.savingsPerUnit;
    }
    return { selectedSkus, totalUnits, totalInr, totalSavingsInr };
  }, [packRows, qtyMap]);

  const familyShades = useMemo(
    () => (myShadesQuery.data ?? []).filter((s) => s.familyId === data?.family.id),
    [myShadesQuery.data, data?.family.id]
  );

  const handleQty = (id: string, next: number) => {
    setQtyMap((p) => ({ ...p, [id]: Math.max(0, Math.min(999, next)) }));
  };

  const applyCalculatorToMatrix = () => {
    if (!calcResult) return;
    const next: Record<string, number> = {};
    for (const p of calcResult.recommendedSplit) next[p.skuId] = p.count;
    setQtyMap(next);
  };

  const handleAddBaseToCart = () => {
    if (!data || !activeOffer || totals.selectedSkus === 0) return;
    const selectedLines = activeOffer.skus
      .filter((s) => (qtyMap[s.id] ?? 0) > 0 && s.isInStock)
      .map((s) => ({
        paintSkuId: s.id,
        skuCode: s.skuCode,
        variantLabel: s.variantLabel,
        packSizeValue: s.packSizeValue,
        packUnit: s.packUnit,
        mrpInr: s.mrp,
        effectiveUnitPriceInr: s.effectiveBasePrice,
        discountPct: s.discountPct,
        weightKg: s.weightKg ?? 0,
        leadTimeHours: s.leadTimeHours,
        shadeCode:
          data.family.shadePricingMode === "one_price" && onePriceShadeCode.trim()
            ? onePriceShadeCode.trim().toUpperCase()
            : undefined,
        shadeName:
          data.family.shadePricingMode === "one_price" && onePriceShadeName.trim()
            ? onePriceShadeName.trim()
            : undefined,
        quantity: qtyMap[s.id]
      }));

    upsertPaintCartBatch({
      familyId: data.family.id,
      familySlug: data.family.slug,
      familyName: data.family.name,
      brandName: data.family.brandName,
      mode: data.family.mode,
      subCategory: data.family.subCategory,
      imageUrl: data.family.imageUrl,
      storeId: activeOffer.storeId,
      partnerId: activeOffer.partnerId,
      storeName: activeOffer.storeName,
      storeCity: activeOffer.storeCity,
      selectedLines
    });
    setQtyMap({});
    setAddedBanner(`Added ${selectedLines.length} pack line${selectedLines.length === 1 ? "" : "s"} from ${activeOffer.storeName} to cart.`);
  };

  const handleAddLockedShadeToCart = (conf: NonNullable<typeof myShadesQuery.data>[number]) => {
    if (!data || !conf.storeId) return;
    const unitTotal = conf.baseUnitPrice + (conf.tintChargePerUnit ?? 0);
    const sku = data.skus.find((s) => s.id === conf.masterSkuId);
    upsertPaintCartBatch({
      familyId: data.family.id,
      familySlug: data.family.slug,
      familyName: data.family.name,
      brandName: data.family.brandName,
      mode: data.family.mode,
      subCategory: data.family.subCategory,
      imageUrl: data.family.imageUrl,
      storeId: conf.storeId,
      partnerId: conf.partnerId,
      storeName: conf.storeName || "Tinting Paint Dealer",
      storeCity: conf.storeCity || "",
      selectedLines: [
        {
          paintSkuId: conf.masterSkuId,
          skuCode: sku?.skuCode || "TINT",
          variantLabel: conf.variantLabel || sku?.variantLabel || "Tinted Pack",
          packSizeValue: sku?.packSizeValue ?? 1,
          packUnit: sku?.packUnit ?? "L",
          mrpInr: sku?.mrp ?? unitTotal,
          effectiveUnitPriceInr: unitTotal,
          tintChargePerUnitInr: conf.tintChargePerUnit ?? 0,
          discountPct: 0,
          weightKg: sku?.weightKg ?? 0,
          leadTimeHours: 24,
          shadeCode: conf.shadeCode,
          shadeName: conf.shadeName ?? undefined,
          shadeConfirmationId: conf.id,
          nonReturnable: true,
          quantity: conf.quantity
        }
      ]
    });
    setAddedBanner(`Added locked shade ${conf.shadeCode} to cart!`);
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
        <p className="text-lg font-extrabold text-gray-900">Paint product family not found</p>
        <Link to="/products/paints" className="mt-4 inline-block text-sm font-bold text-etukas-red hover:underline">
          ← Back to Paints Hub
        </Link>
      </main>
    );
  }

  const isOnePrice = data.family.shadePricingMode === "one_price";
  const isTintable = data.family.shadePricingMode === "tint_quote_required";

  return (
    <main className="mx-auto max-w-7xl px-4 pb-32 pt-6 lg:px-6">
      <Link
        to={`/products/paints?mode=${data.family.mode}`}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-etukas-red"
      >
        <ArrowLeft size={14} /> Back to Paints Hub
      </Link>

      {/* PDP Header */}
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {data.family.imageUrl ? (
            <img
              src={data.family.imageUrl}
              alt={data.family.name}
              onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
              className="h-24 w-24 shrink-0 rounded-2xl border border-gray-100 bg-gray-50 object-contain p-2"
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-etukas-pink px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-etukas-red">
                {data.family.brandName}
              </span>
              <span className="rounded-full bg-gray-900 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {data.family.tier}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold capitalize text-slate-700">
                {data.family.finishType.replace(/_/g, " ")} • {data.family.baseType.replace(/_/g, " ")}
              </span>
              {data.family.warrantyYears ? (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                  {data.family.warrantyYears} Yr Warranty
                </span>
              ) : null}
              {isOnePrice && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-black text-purple-900">
                  <Sparkles size={11} /> Any Color, One Price
                </span>
              )}
              {data.family.isSealedFactoryPack && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-800">
                  <ShieldCheck size={11} /> Sealed Factory Pack
                </span>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-black text-gray-900 sm:text-3xl">{data.family.name}</h1>
            {data.family.specsJson?.vehicle_note && (
              <p className="mt-1 text-xs font-semibold text-blue-800">{data.family.specsJson.vehicle_note}</p>
            )}
          </div>
        </div>
      </section>

      {/* DB-Driven Coverage Calculator */}
      {calcResult && (
        <section className="mt-4 rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-blue-950">
              <Calculator size={16} className="text-blue-700" />
              <span>Coverage Calculator ({data.family.coverageSqftPerUnit} sq.ft / {calcResult.packUnit})</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="font-semibold text-blue-900">
                Area (sq.ft):
                <input
                  type="number"
                  min={50}
                  value={areaSqft}
                  onChange={(e) => setAreaSqft(e.target.value)}
                  className="ml-1.5 w-24 rounded-lg border border-blue-300 bg-white px-2 py-1 font-bold tabular-nums"
                />
              </label>
              <label className="font-semibold text-blue-900">
                Coats:
                <select
                  value={coats}
                  onChange={(e) => setCoats(e.target.value)}
                  className="ml-1.5 rounded-lg border border-blue-300 bg-white px-2 py-1 font-bold"
                >
                  <option value="1">1 Coat</option>
                  <option value="2">2 Coats</option>
                  <option value="3">3 Coats</option>
                </select>
              </label>
              <button
                type="button"
                onClick={applyCalculatorToMatrix}
                className="rounded-lg bg-blue-700 px-3 py-1.5 font-bold text-white hover:bg-blue-800"
              >
                Apply Quantities
              </button>
            </div>
          </div>
          {calcResult.requiredUnits > 0 && (
            <p className="mt-2 text-xs text-blue-900">
              Need approx. <strong className="tabular-nums">{calcResult.requiredUnits} {calcResult.packUnit}</strong> → Recommended:{" "}
              <strong>
                {calcResult.recommendedSplit.map((p) => `${p.count} × ${p.variantLabel}`).join(" + ")}
              </strong>
            </p>
          )}
        </section>
      )}

      {/* Shade Mode Toggle for Tintable Emulsions */}
      {isTintable && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShadeMode("base_white")}
            className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
              shadeMode === "base_white"
                ? "border-etukas-black bg-etukas-black text-white"
                : "border-gray-200 bg-white text-gray-700"
            }`}
          >
            Base White (Instant Order)
          </button>
          <button
            type="button"
            onClick={() => setShadeMode("custom_tint")}
            className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
              shadeMode === "custom_tint"
                ? "border-purple-700 bg-purple-700 text-white"
                : "border-purple-200 bg-purple-50 text-purple-900"
            }`}
          >
            Custom Tinted Shade (Tinting Machine)
          </button>
        </div>
      )}

      {/* One-Price Shade Code Input (JSW Paints) */}
      {isOnePrice && (
        <div className="mt-4 rounded-xl border border-purple-200 bg-purple-50/60 p-3.5">
          <p className="text-xs font-extrabold text-purple-950">
            JSW Any Color, One Price — enter your shade code & order directly at zero extra tinting fee!
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input
              value={onePriceShadeCode}
              onChange={(e) => setOnePriceShadeCode(e.target.value)}
              placeholder="Shade Code (e.g. JSW-0412)"
              className="rounded-lg border border-purple-300 bg-white px-3 py-2 text-xs font-bold uppercase"
            />
            <input
              value={onePriceShadeName}
              onChange={(e) => setOnePriceShadeName(e.target.value)}
              placeholder="Shade Name (optional, e.g. Ivory Mist)"
              className="rounded-lg border border-purple-300 bg-white px-3 py-2 text-xs"
            />
          </div>
        </div>
      )}

      {addedBanner && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <span>{addedBanner}</span>
          <button type="button" onClick={() => navigate("/cart")} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white">
            Go to Cart →
          </button>
        </div>
      )}

      {/* Dealer Selector */}
      <section className="mt-5">
        <h2 className="mb-2.5 text-sm font-extrabold uppercase tracking-wider text-gray-500">
          1. Select Verified Dealer ({offers.length})
        </h2>
        {offers.length === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-950">
            <p className="font-extrabold">
              {shadeMode === "custom_tint" && allOffers.length > 0
                ? "No nearby dealer with a brand tinting machine is active for this brand yet."
                : "Not currently listed by verified paint dealers near your location."}
            </p>
            <p className="mt-1 text-amber-900/90">
              {shadeMode === "custom_tint" && allOffers.length > 0
                ? "Switch to Base White to view live pack prices from nearby dealers."
                : "Etukas only displays real partner-added products and prices within your delivery radius."}
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2">
              {shadeMode === "custom_tint" && allOffers.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShadeMode("base_white")}
                  className="inline-flex min-h-[38px] items-center rounded-xl bg-etukas-black px-3.5 py-2 font-bold text-white"
                >
                  Switch to Base White
                </button>
              ) : null}
              <Link
                to="/location"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2 font-bold text-amber-950"
              >
                <MapPin size={12} /> Change Location
              </Link>
              <Link
                to={`/products/paints?mode=${data.family.mode}`}
                className="inline-flex min-h-[38px] items-center rounded-xl border border-gray-300 bg-white px-3.5 py-2 font-bold text-gray-800"
              >
                Back to Paints Hub
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => (
              <button
                key={offer.storeId}
                type="button"
                onClick={() => {
                  setSelectedStoreId(offer.storeId);
                  setQtyMap({});
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  activeOffer?.storeId === offer.storeId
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
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                  {offer.hasTintingMachine && (
                    <span className="rounded bg-purple-100 px-1.5 py-0.5 text-purple-900">
                      Tinting Machine
                    </span>
                  )}
                  {offer.deliveryAvailable && (
                    <span className="inline-flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-gray-700">
                      <Truck size={10} /> Delivery
                    </span>
                  )}
                  {offer.leadTimeHours > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-900">
                      <Clock size={10} /> {offer.leadTimeHours}h
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">
                      Ready Stock
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Custom Shade Confirmation Request Form (when tint_quote_required + custom_tint) */}
      {isTintable && shadeMode === "custom_tint" && (
        <section className="mt-6 rounded-2xl border border-purple-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold text-purple-950">
            Request Custom Shade Tint Quote (Non-Returnable After Mixing)
          </h2>
          {shadeNotice && (
            <div className="mt-3 rounded-lg bg-purple-50 px-3 py-2 text-xs font-bold text-purple-900">
              {shadeNotice}
            </div>
          )}
          {!user ? (
            <Link to="/login" className="mt-3 inline-flex rounded-xl bg-etukas-red px-4 py-2 text-xs font-bold text-white">
              Sign in to request a tint quote
            </Link>
          ) : activeOffer ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <select
                value={tintSkuId || data.skus[0]?.id || ""}
                onChange={(e) => setTintSkuId(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-bold"
              >
                {data.skus.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.variantLabel}
                  </option>
                ))}
              </select>
              <input
                value={tintShadeCode}
                onChange={(e) => setTintShadeCode(e.target.value)}
                placeholder="Shade Code (e.g. AP-0319)"
                className="rounded-lg border border-gray-300 px-2.5 py-2 text-xs font-bold uppercase"
              />
              <input
                value={tintShadeName}
                onChange={(e) => setTintShadeName(e.target.value)}
                placeholder="Shade Name (optional)"
                className="rounded-lg border border-gray-300 px-2.5 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={tintQty}
                  onChange={(e) => setTintQty(e.target.value)}
                  className="w-16 rounded-lg border border-gray-300 px-2 py-2 text-xs font-bold tabular-nums"
                />
                <select
                  value={tintTier}
                  onChange={(e) => setTintTier(e.target.value as ShadeTier)}
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-2 py-2 text-xs font-semibold"
                >
                  <option value="light">Light</option>
                  <option value="mid">Mid</option>
                  <option value="dark">Dark</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <Button
                type="button"
                disabled={!tintShadeCode.trim() || requestShadeMutation.isPending}
                onClick={() => requestShadeMutation.mutate()}
                className="sm:col-span-4 text-xs"
              >
                {requestShadeMutation.isPending ? "Sending..." : `Request Tint Charge from ${activeOffer.storeName}`}
              </Button>
            </div>
          ) : null}

          {familyShades.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-gray-100 pt-3">
              {familyShades.map((sc) => (
                <div key={sc.id} className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-gray-900">
                        Shade {sc.shadeCode} {sc.shadeName ? `(${sc.shadeName})` : ""} • {sc.variantLabel} × {sc.quantity}
                      </p>
                      <p className="text-[11px] text-gray-600">
                        {sc.storeName} • Base ₹{sc.baseUnitPrice}/pack
                        {sc.tintChargePerUnit != null ? ` + Tint ₹${sc.tintChargePerUnit}/pack` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-purple-800 border border-purple-200">
                      {sc.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {sc.status === "quoted_awaiting_buyer" && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-amber-900">
                        <input
                          type="checkbox"
                          checked={Boolean(ackMap[sc.id])}
                          onChange={(e) => setAckMap((p) => ({ ...p, [sc.id]: e.target.checked }))}
                        />
                        I understand custom-tinted paint cannot be cancelled or returned after mixing.
                      </label>
                      <button
                        type="button"
                        disabled={!ackMap[sc.id] || confirmShadeMutation.isPending}
                        onClick={() => confirmShadeMutation.mutate(sc.id)}
                        className="rounded-lg bg-purple-700 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                      >
                        Lock ₹{Math.round(sc.finalTotalAmount ?? 0).toLocaleString("en-IN")}
                      </button>
                    </div>
                  )}

                  {sc.status === "buyer_confirmed_locked" && (
                    <div className="mt-2 flex items-center justify-between border-t border-gray-200 pt-2">
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <Lock size={12} /> Locked Non-Returnable • Total ₹{Math.round(sc.finalTotalAmount ?? 0).toLocaleString("en-IN")}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddLockedShadeToCart(sc)}
                        className="rounded-lg bg-etukas-red px-3 py-1.5 text-[11px] font-bold text-white hover:bg-red-700"
                      >
                        Add Locked Shade to Cart
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Pack-Size Ordering Matrix (only when a nearby verified dealer offer exists) */}
      {activeOffer && packRows.length > 0 && (
        <section className="mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 bg-slate-50 px-4 py-3 sm:px-5">
            <h2 className="text-sm font-extrabold text-gray-900">
              2. Select Pack Sizes &amp; Quantities ({activeOffer.storeName})
            </h2>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 size={12} /> Transparent ₹/{packRows[0]?.packUnit ?? "L"} pricing
            </span>
          </div>

          <div className="divide-y divide-gray-100">
            {packRows.map((row) => {
              const qty = qtyMap[row.id] ?? 0;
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
                      {row.pricePerUnitMeasure != null && (row.packUnit === "L" || row.packUnit === "kg") && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold tabular-nums text-emerald-800">
                          ₹{row.pricePerUnitMeasure}/{row.packUnit}
                        </span>
                      )}
                      {!row.isInStock && (
                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                          Out of Stock
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      SKU: {row.skuCode}
                      {row.weightKg ? ` • ${row.weightKg} kg` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <div className="flex items-baseline gap-1.5 sm:justify-end">
                        <strong className="text-sm font-black tabular-nums text-gray-900 sm:text-base">
                          ₹{row.effectiveBasePrice.toLocaleString("en-IN")}
                        </strong>
                        {row.mrp > row.effectiveBasePrice && (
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

                    {row.isInStock ? (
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
                        Unavailable
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-8">
        <ComplementaryProductsStrip
          sourceCategory="paints"
          title="Often Bought Together for Painting"
          subtitle="Pair with primers, putty, tiles & electrical finishes"
        />
      </div>

      {totals.selectedSkus > 0 && activeOffer && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-gray-200 bg-white/95 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold text-gray-500">
                {totals.totalUnits} packs ({totals.selectedSkus} sizes)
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
              onClick={handleAddBaseToCart}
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
