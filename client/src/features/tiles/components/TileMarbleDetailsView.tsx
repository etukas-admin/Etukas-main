import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  Info,
  Layers,
  MapPin,
  MessageCircle,
  Phone,
  ShoppingCart,
  Sparkles,
  Store as StoreIcon,
  X
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { getProductImageUrl, type StoreProduct } from "../../../services/api";
import { useAddToCart } from "../../../hooks/useAddToCart";
import {
  calcTilePricePerBox,
  formatSizeDisplay,
  getTileMarbleSafetyBanner,
  type TileMarbleMetadata
} from "../../../types/tilesMarbles";
import { createSafeImageHandler } from "../../../utils/imageFallback";
import { cn } from "../../../lib/utils";
import {
  TileMarbleCalculator,
  type TileMarbleCalculatorOutput
} from "./TileMarbleCalculator";

const FALLBACK_TILE_IMAGE = "/images/pngimages/tiles-flooring.webp";

interface TileMarbleDetailsViewProps {
  product: StoreProduct;
  relatedProducts?: StoreProduct[];
  onBack: () => void;
  onSelectProduct?: (product: StoreProduct) => void;
}

type GalleryTab = "flat" | "room" | "bookmatch";

export function TileMarbleDetailsView({
  product,
  relatedProducts = [],
  onBack,
  onSelectProduct
}: TileMarbleDetailsViewProps) {
  const navigate = useNavigate();
  const { addToCart, isLoading: isAdding, notice } = useAddToCart();
  const [activeGallery, setActiveGallery] = useState<GalleryTab>("flat");
  const [showReserveModal, setShowReserveModal] = useState(false);
  const [reserveName, setReserveName] = useState("");
  const [reservePhone, setReservePhone] = useState("");
  const [reserveSubmitted, setReserveSubmitted] = useState(false);
  const [calcOutput, setCalcOutput] = useState<TileMarbleCalculatorOutput>({
    baseAreaSqFt: 200,
    boxesNeeded: 14,
    totalCoverageSqFt: 224,
    approxWeightKg: 448,
    totalSqFtToOrder: 230,
    approxSlabs: 5,
    totalPriceInr: 0,
    singleLotSufficient: true
  });

  const meta: TileMarbleMetadata = product.product.tileMarbleMetadata ?? {
    _kind: "tiles_marbles",
    productMode: product.product.name.toLowerCase().includes("marble")
      ? "MARBLE"
      : "TILE",
    brand: product.product.brand || product.store.name,
    designName: product.product.name,
    bodyType: "GVT",
    application: "Floor & Wall",
    finish: "Matte",
    sizeMm: "600x1200",
    sizeFt: "2x4 ft",
    thicknessMm: 9,
    pricePerSqFt: Math.max(1, Math.round(product.priceMinor / 100 / 16)),
    gstIncluded: true,
    sqFtPerBox: 16,
    piecesPerBox: 2,
    pricePerBox: Math.round(product.priceMinor / 100),
    weightPerBoxKg: 30,
    stockBoxes: product.stockQuantity,
    flatImageUrl: ""
  };

  const isTile = meta.productMode === "TILE";
  const flatImageSrc = meta.flatImageUrl
    ? getProductImageUrl({ url: meta.flatImageUrl }, product.product.id, FALLBACK_TILE_IMAGE)
    : getProductImageUrl(product.product.images?.[0], product.product.id, FALLBACK_TILE_IMAGE);
  const roomImageSrc = meta.roomViewImageUrl
    ? getProductImageUrl({ url: meta.roomViewImageUrl }, product.product.id, flatImageSrc)
    : null;
  const bookmatchImageSrc =
    meta.extraImages && meta.extraImages.length > 0
      ? getProductImageUrl({ url: meta.extraImages[0] }, product.product.id, flatImageSrc)
      : null;

  const activeImage =
    activeGallery === "room" && roomImageSrc
      ? roomImageSrc
      : activeGallery === "bookmatch" && bookmatchImageSrc
      ? bookmatchImageSrc
      : flatImageSrc;

  const safetyBanner = getTileMarbleSafetyBanner(meta);
  const sqFtPerBox = meta.sqFtPerBox ?? 16;
  const pricePerBox =
    meta.pricePerBox ?? calcTilePricePerBox(meta.pricePerSqFt, sqFtPerBox);
  const stockBoxes = meta.stockBoxes ?? product.stockQuantity;
  const availableLotSqFt = meta.availableLotSqFt ?? product.stockQuantity;

  const handleCalcChange = useCallback((next: TileMarbleCalculatorOutput) => {
    setCalcOutput(next);
  }, []);

  const conceptItems = useMemo(() => {
    if (product.conceptGroupItems && product.conceptGroupItems.length > 0) {
      return product.conceptGroupItems;
    }
    if (!meta.conceptGroupId) return [];
    return relatedProducts.filter(
      (item) =>
        item.id !== product.id &&
        item.product.tileMarbleMetadata?.conceptGroupId === meta.conceptGroupId
    );
  }, [product, relatedProducts, meta.conceptGroupId]);

  const cleanPhone = (product.store.phone || "").replace(/\D/g, "");
  const whatsappPhone =
    cleanPhone.length === 10
      ? `91${cleanPhone}`
      : cleanPhone.startsWith("91")
      ? cleanPhone
      : "";

  const whatsappVideoUrl = useMemo(() => {
    const msg = encodeURIComponent(
      `Hi ${product.store.name}, I saw "${meta.brand} ${meta.designName}" (${
        meta.lotNumber || "Marble Lot"
      }, ₹${meta.pricePerSqFt}/sq.ft.) on Etukas. Please share a live WhatsApp video of this slab lot for ~${calcOutput.totalSqFtToOrder} sq. ft.`
    );
    return whatsappPhone
      ? `https://wa.me/${whatsappPhone}?text=${msg}`
      : `https://wa.me/?text=${msg}`;
  }, [product.store.name, meta, calcOutput.totalSqFtToOrder, whatsappPhone]);

  const handleAddCalculatedBoxes = () => {
    const qty = Math.max(1, calcOutput.boxesNeeded);
    addToCart(product.id, qty);
  };

  const handleOrderSample = () => {
    addToCart(product.id, 1);
  };

  const handleSubmitQuoteReserve = (e: React.FormEvent) => {
    e.preventDefault();
    setReserveSubmitted(true);
    const msg = encodeURIComponent(
      `Etukas Lot Reservation / Quote Request:\nProduct: ${meta.brand} ${meta.designName}\nLot #: ${
        meta.lotNumber || "Standard"
      }\nRequired Area: ${calcOutput.totalSqFtToOrder} sq. ft. (~${
        calcOutput.approxSlabs
      } slabs)\nCustomer: ${reserveName || "Buyer"} (${reservePhone || "N/A"})`
    );
    const url = whatsappPhone
      ? `https://wa.me/${whatsappPhone}?text=${msg}`
      : `https://wa.me/?text=${msg}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const specRows: Array<{ label: string; value: string }> = [
    {
      label: "Size",
      value: formatSizeDisplay(meta.sizeFt, meta.sizeMm)
    },
    { label: "Body Type", value: meta.bodyType },
    { label: "Where to Use", value: meta.application },
    { label: "Finish", value: meta.finish },
    { label: "Thickness", value: `${meta.thicknessMm} mm` },
    ...(isTile
      ? [
          { label: "Pieces / Box", value: `${meta.piecesPerBox ?? 2} pieces` },
          { label: "Coverage / Box", value: `${sqFtPerBox} sq. ft.` },
          {
            label: "Weight / Box",
            value: meta.weightPerBoxKg ? `${meta.weightPerBoxKg} kg` : "Standard"
          },
          ...(meta.shadeVariation
            ? [{ label: "Shade Variation", value: meta.shadeVariation }]
            : []),
          ...(meta.batchCode ? [{ label: "Batch Code", value: meta.batchCode }] : [])
        ]
      : [
          { label: "Lot / Block #", value: meta.lotNumber || "Lot Verified" },
          {
            label: "Available Lot",
            value: `${availableLotSqFt.toLocaleString("en-IN")} sq. ft.`
          },
          { label: "Avg. Slab Size", value: `~${meta.avgSlabSqFt ?? 50} sq. ft.` },
          { label: "Origin", value: meta.origin ?? "Indian" }
        ]),
    {
      label: "GST",
      value: meta.gstIncluded ? "Included in Price" : "18% Extra at Billing"
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50/70 pb-28 md:pb-12">
      {/* Top Back Bar */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-extrabold text-gray-800 hover:border-etukas-red hover:text-etukas-red"
          >
            <ArrowLeft size={15} />
            <span>Back</span>
          </button>

          <Link
            to="/products/tiles-flooring"
            className="text-xs font-extrabold text-etukas-red hover:underline"
          >
            All Tiles &amp; Marbles
          </Link>

          <Link
            to="/cart"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-extrabold text-gray-900 hover:bg-gray-200"
          >
            <ShoppingCart size={15} />
            <span>Cart</span>
          </Link>
        </div>
      </header>

      {notice ? (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-xs font-bold text-white shadow-lg md:bottom-8">
          {notice}
        </div>
      ) : null}

      <main className="mx-auto max-w-6xl px-4 py-5 lg:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Visual Gallery + Safety Banner */}
          <div className="space-y-4 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
              <div className="relative aspect-square w-full bg-gray-100 sm:aspect-[4/3]">
                <img
                  src={activeImage}
                  alt={`${meta.brand} ${meta.designName}`}
                  className="h-full w-full object-cover"
                  onError={createSafeImageHandler(FALLBACK_TILE_IMAGE)}
                />
                <span className="absolute left-3 top-3 rounded-lg bg-etukas-black/85 px-2.5 py-1 text-[11px] font-extrabold text-white">
                  {isTile ? "Tile Box SKU" : `Marble ${meta.lotNumber || "Lot"}`}
                </span>
                <span className="absolute right-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-gray-800 shadow-xs">
                  {meta.finish}
                </span>
              </div>

              {/* Gallery Toggle Buttons */}
              <div className="flex flex-wrap gap-2 border-t border-gray-100 p-3">
                <button
                  type="button"
                  onClick={() => setActiveGallery("flat")}
                  className={cn(
                    "inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition",
                    activeGallery === "flat"
                      ? "bg-etukas-red text-white shadow-xs"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  )}
                >
                  <Layers size={14} />
                  <span>{isTile ? "Flat Tile" : "Flat Slab"}</span>
                </button>

                {roomImageSrc ? (
                  <button
                    type="button"
                    onClick={() => setActiveGallery("room")}
                    className={cn(
                      "inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition",
                      activeGallery === "room"
                        ? "bg-etukas-red text-white shadow-xs"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    )}
                  >
                    <Eye size={14} />
                    <span>Room View</span>
                  </button>
                ) : null}

                {!isTile && bookmatchImageSrc ? (
                  <button
                    type="button"
                    onClick={() => setActiveGallery("bookmatch")}
                    className={cn(
                      "inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition",
                      activeGallery === "bookmatch"
                        ? "bg-etukas-red text-white shadow-xs"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    )}
                  >
                    <Sparkles size={14} />
                    <span>Bookmatch / Full Slab</span>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Clear Safety / Usage Banner */}
            <div
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4",
                safetyBanner.tone === "amber"
                  ? "border-amber-200 bg-amber-50 text-amber-950"
                  : safetyBanner.tone === "blue"
                  ? "border-blue-200 bg-blue-50 text-blue-950"
                  : "border-emerald-200 bg-emerald-50 text-emerald-950"
              )}
            >
              {safetyBanner.tone === "amber" ? (
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
              ) : safetyBanner.tone === "blue" ? (
                <Info size={18} className="mt-0.5 shrink-0 text-blue-600" />
              ) : (
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
              )}
              <div>
                <p className="text-xs font-black uppercase tracking-wide">
                  {safetyBanner.title}
                </p>
                <p className="mt-0.5 text-xs font-medium leading-relaxed">
                  {safetyBanner.message}
                </p>
              </div>
            </div>

            {/* Simple 2-Column Spec Table (Desktop left, Mobile below calculator) */}
            <div className="hidden rounded-2xl border border-gray-200 bg-white p-4 shadow-xs lg:block">
              <h3 className="text-sm font-black text-etukas-black">
                Product Specifications
              </h3>
              <dl className="mt-3 divide-y divide-gray-100">
                {specRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-2.5 text-xs"
                  >
                    <dt className="font-semibold text-gray-500">{row.label}</dt>
                    <dd className="text-right font-extrabold text-gray-900">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/* Right Column: Title, Pricing, Dealer, Calculator & CTAs */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-etukas-red">
                  {meta.brand}
                </span>
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-700">
                  {meta.application}
                </span>
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-700">
                  {meta.bodyType}
                </span>
              </div>

              <h1 className="mt-1.5 text-xl font-black leading-tight text-etukas-black sm:text-2xl">
                {meta.designName}
              </h1>

              <p className="mt-1 text-xs font-semibold text-gray-500">
                {formatSizeDisplay(meta.sizeFt, meta.sizeMm)} • {meta.finish} •{" "}
                {meta.thicknessMm} mm
              </p>

              {/* Pricing Block */}
              <div className="mt-4 rounded-xl bg-gray-50 p-3.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-3xl font-black text-gray-900">
                      ₹{meta.pricePerSqFt.toLocaleString("en-IN")}
                    </span>
                    <span className="ml-1 text-sm font-bold text-gray-600">
                      / sq. ft.
                    </span>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                    {meta.gstIncluded ? "GST Included" : "+ 18% GST Extra"}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-gray-600">
                  {isTile
                    ? `₹${pricePerBox.toLocaleString("en-IN")} / box (${sqFtPerBox} sq. ft., ${
                        meta.piecesPerBox ?? 2
                      } pcs)`
                    : `Avg. slab size: ~${meta.avgSlabSqFt ?? 50} sq. ft. • ${
                        meta.lotNumber || "Lot Verified"
                      }`}
                </p>
              </div>

              {/* Local Dealer & Stock */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 bg-white px-3 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <StoreIcon size={15} className="shrink-0 text-etukas-red" />
                  <div>
                    <p className="font-extrabold text-gray-900">
                      {product.store.name}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-gray-500">
                      <MapPin size={10} />
                      <span>
                        {product.store.city}
                        {product.distanceKm != null
                          ? ` • ${product.distanceKm} km away`
                          : ""}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                  {isTile
                    ? `${stockBoxes.toLocaleString("en-IN")} boxes in stock`
                    : `${availableLotSqFt.toLocaleString("en-IN")} sq. ft. in lot`}
                </span>
              </div>
            </div>

            {/* Interactive Simple Area & Box Calculator (Right above CTA) */}
            <TileMarbleCalculator
              meta={meta}
              stockFallback={product.stockQuantity}
              onChange={handleCalcChange}
            />

            {/* Desktop Action Buttons */}
            <div className="hidden space-y-2.5 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs md:block">
              {isTile ? (
                <>
                  <button
                    type="button"
                    disabled={isAdding}
                    onClick={handleAddCalculatedBoxes}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-etukas-red px-5 py-3 text-sm font-black text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
                  >
                    <ShoppingCart size={17} />
                    <span>
                      {isAdding
                        ? "Adding..."
                        : `Add ${Math.max(1, calcOutput.boxesNeeded)} ${
                            calcOutput.boxesNeeded === 1 ? "Box" : "Boxes"
                          } to Cart — ₹${(
                            Math.max(1, calcOutput.boxesNeeded) * pricePerBox
                          ).toLocaleString("en-IN")}`}
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isAdding}
                      onClick={handleOrderSample}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-extrabold text-gray-800 hover:border-etukas-red hover:text-etukas-red"
                    >
                      Order 1 Sample Box
                    </button>
                    {product.store.phone ? (
                      <a
                        href={`tel:${product.store.phone}`}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-extrabold text-gray-800 hover:border-etukas-black"
                      >
                        <Phone size={14} />
                        <span>Call Dealer</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate("/cart")}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-extrabold text-gray-800"
                      >
                        View Cart
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <a
                    href={whatsappVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-etukas-green px-5 py-3 text-sm font-black text-white shadow-sm transition hover:brightness-110"
                  >
                    <MessageCircle size={17} />
                    <span>Request Live WhatsApp Video of Lot</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setReserveSubmitted(false);
                      setShowReserveModal(true);
                    }}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-etukas-black bg-white px-4 py-2.5 text-xs font-black text-etukas-black transition hover:bg-gray-50"
                  >
                    Get Custom Quote / Reserve Lot
                  </button>
                  <p className="text-center text-[11px] font-semibold text-gray-600">
                    Natural marble veins vary per block—verify live lot video before booking
                  </p>
                </>
              )}
            </div>

            {/* Mobile Spec Table */}
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs lg:hidden">
              <h3 className="text-sm font-black text-etukas-black">
                Product Specifications
              </h3>
              <dl className="mt-2.5 divide-y divide-gray-100">
                {specRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-2 text-xs"
                  >
                    <dt className="font-semibold text-gray-500">{row.label}</dt>
                    <dd className="text-right font-extrabold text-gray-900">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        {/* Matching Concept Tiles Strip */}
        {conceptItems.length > 0 ? (
          <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-black text-etukas-black">
                  Matching Set: Light + Dark + Highlighter
                </h2>
                <p className="text-xs text-gray-500">
                  Coordinated wall &amp; accent tiles from {meta.brand}
                </p>
              </div>
            </div>

            <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-1">
              {conceptItems.map((sibling) => {
                const sMeta = sibling.product.tileMarbleMetadata;
                const sImg = sMeta?.flatImageUrl
                  ? getProductImageUrl(
                      { url: sMeta.flatImageUrl },
                      sibling.product.id,
                      FALLBACK_TILE_IMAGE
                    )
                  : getProductImageUrl(
                      sibling.product.images?.[0],
                      sibling.product.id,
                      FALLBACK_TILE_IMAGE
                    );
                return (
                  <button
                    key={sibling.id}
                    type="button"
                    onClick={() =>
                      onSelectProduct
                        ? onSelectProduct(sibling)
                        : navigate(`/product/${encodeURIComponent(sibling.id)}`)
                    }
                    className="flex w-48 shrink-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-gray-50/70 text-left transition hover:border-etukas-red hover:bg-white"
                  >
                    <div className="relative aspect-square w-full bg-gray-100">
                      <img
                        src={sImg}
                        alt={sMeta?.designName || sibling.product.name}
                        className="h-full w-full object-cover"
                        onError={createSafeImageHandler(FALLBACK_TILE_IMAGE)}
                      />
                      {sMeta?.conceptRole ? (
                        <span className="absolute left-2 top-2 rounded-md bg-etukas-black/85 px-2 py-0.5 text-[10px] font-extrabold text-white">
                          {sMeta.conceptRole}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-2.5">
                      <p className="line-clamp-1 text-xs font-extrabold text-gray-900">
                        {sMeta?.designName || sibling.product.name}
                      </p>
                      <p className="mt-0.5 text-xs font-black text-etukas-red">
                        ₹{(sMeta?.pricePerSqFt ?? 0).toLocaleString("en-IN")} / sq. ft.
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}
      </main>

      {/* Sticky Bottom Action Bar on Mobile */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 p-3 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur-sm md:hidden">
        {isTile ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isAdding}
              onClick={handleOrderSample}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-gray-300 bg-white px-3 text-[11px] font-extrabold text-gray-800"
            >
              1 Sample
            </button>
            <button
              type="button"
              disabled={isAdding}
              onClick={handleAddCalculatedBoxes}
              className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-etukas-red px-4 text-xs font-black text-white shadow-sm"
            >
              <ShoppingCart size={15} />
              <span>
                {isAdding
                  ? "Adding..."
                  : `Add ${Math.max(1, calcOutput.boxesNeeded)} Boxes to Cart`}
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <a
                href={whatsappVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-etukas-green px-3 text-xs font-black text-white"
              >
                <MessageCircle size={15} />
                <span>WhatsApp Video</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setReserveSubmitted(false);
                  setShowReserveModal(true);
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl border-2 border-etukas-black bg-white px-3 text-xs font-black text-etukas-black"
              >
                Reserve Lot
              </button>
            </div>
            <p className="text-center text-[10px] font-semibold text-gray-500">
              Verify live lot video before booking
            </p>
          </div>
        )}
      </div>

      {/* Marble Quote / Reserve Lot Modal */}
      {showReserveModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-black text-etukas-black">
                  Reserve Lot / Request Quote
                </h3>
                <p className="text-xs text-gray-500">
                  {meta.brand} {meta.designName} • {meta.lotNumber || "Lot Verified"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReserveModal(false)}
                className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            {reserveSubmitted ? (
              <div className="mt-4 space-y-3 text-center">
                <CheckCircle2 size={36} className="mx-auto text-emerald-600" />
                <p className="text-sm font-black text-gray-900">
                  WhatsApp Quote Request Prepared
                </p>
                <p className="text-xs text-gray-600">
                  Confirm live slab video with {product.store.name} for{" "}
                  <strong>{calcOutput.totalSqFtToOrder} sq. ft.</strong> before finalizing payment.
                </p>
                <button
                  type="button"
                  onClick={() => setShowReserveModal(false)}
                  className="min-h-[44px] w-full rounded-xl bg-etukas-black text-xs font-black text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitQuoteReserve} className="mt-4 space-y-3">
                <div className="rounded-xl bg-gray-50 p-3 text-xs font-bold text-gray-700">
                  Required Area: {calcOutput.totalSqFtToOrder} sq. ft. (~
                  {calcOutput.approxSlabs} slabs) • Est. ₹
                  {calcOutput.totalPriceInr.toLocaleString("en-IN")}
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700">
                    Your Name
                  </label>
                  <input
                    required
                    value={reserveName}
                    onChange={(e) => setReserveName(e.target.value)}
                    placeholder="e.g. Ramesh"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 px-3 text-sm font-semibold outline-none focus:border-etukas-red"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    required
                    type="tel"
                    value={reservePhone}
                    onChange={(e) => setReservePhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-300 px-3 text-sm font-semibold outline-none focus:border-etukas-red"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] w-full rounded-xl bg-etukas-green text-sm font-black text-white shadow-sm hover:brightness-110"
                >
                  Send Request on WhatsApp
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
