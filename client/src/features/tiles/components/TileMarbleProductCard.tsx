import { useState } from "react";
import { Eye, Layers, Store as StoreIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { getProductImageUrl, type StoreProduct } from "../../../services/api";
import {
  calcTilePricePerBox,
  formatSizeDisplay,
  type TileMarbleMetadata
} from "../../../types/tilesMarbles";
import { createSafeImageHandler } from "../../../utils/imageFallback";

const FALLBACK_TILE_IMAGE = "/images/pngimages/tiles-flooring.webp";

interface TileMarbleProductCardProps {
  item: StoreProduct;
}

export function TileMarbleProductCard({ item }: TileMarbleProductCardProps) {
  const [showRoomView, setShowRoomView] = useState(false);

  const meta: TileMarbleMetadata = item.product.tileMarbleMetadata ?? {
    _kind: "tiles_marbles",
    productMode: item.product.name.toLowerCase().includes("marble") ? "MARBLE" : "TILE",
    brand: item.product.brand || item.store.name,
    designName: item.product.name,
    bodyType: "GVT",
    application: "Floor & Wall",
    finish: "Matte",
    sizeMm: "600x1200",
    sizeFt: "2x4 ft",
    thicknessMm: 9,
    pricePerSqFt: Math.max(1, Math.round(item.priceMinor / 100 / 16)),
    gstIncluded: true,
    sqFtPerBox: 16,
    piecesPerBox: 2,
    pricePerBox: Math.round(item.priceMinor / 100),
    weightPerBoxKg: 30,
    stockBoxes: item.stockQuantity,
    flatImageUrl: ""
  };

  const isTile = meta.productMode === "TILE";
  const flatSrc = meta.flatImageUrl
    ? getProductImageUrl({ url: meta.flatImageUrl }, item.product.id, FALLBACK_TILE_IMAGE)
    : getProductImageUrl(item.product.images?.[0], item.product.id, FALLBACK_TILE_IMAGE);
  const roomSrc = meta.roomViewImageUrl
    ? getProductImageUrl({ url: meta.roomViewImageUrl }, item.product.id, flatSrc)
    : null;

  const activeImageSrc = showRoomView && roomSrc ? roomSrc : flatSrc;

  const sqFtPerBox = meta.sqFtPerBox ?? 16;
  const pricePerBox =
    meta.pricePerBox ?? calcTilePricePerBox(meta.pricePerSqFt, sqFtPerBox);
  const stockBoxes = meta.stockBoxes ?? item.stockQuantity;
  const availableLotSqFt = meta.availableLotSqFt ?? item.stockQuantity;
  const avgSlabSqFt = meta.avgSlabSqFt ?? 50;

  const specSizeText = isTile
    ? formatSizeDisplay(meta.sizeFt, meta.sizeMm)
    : meta.sizeFt || "Large Slabs";

  const distanceText =
    item.distanceKm != null ? `${item.distanceKm} km` : item.store.city;

  const stockText = isTile
    ? `${stockBoxes.toLocaleString("en-IN")} boxes`
    : `${meta.lotNumber || "Lot"} • ${availableLotSqFt.toLocaleString("en-IN")} sq. ft.`;

  return (
    <article className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-red-200 hover:shadow-md">
      <div className="min-w-0">
        {/* 1:1 Image with max 2 corner badges + compact Tile/Room toggle */}
        <Link
          to={`/product/${encodeURIComponent(item.id)}`}
          className="relative block aspect-square w-full overflow-hidden bg-gray-100"
        >
          <img
            src={activeImageSrc}
            alt={`${meta.brand} ${meta.designName}`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
            onError={createSafeImageHandler(FALLBACK_TILE_IMAGE)}
          />

          <span className="absolute left-1.5 top-1.5 max-w-[52%] truncate rounded-md bg-etukas-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-xs sm:left-2 sm:top-2 sm:px-2 sm:text-[10px]">
            {meta.application}
          </span>

          <span className="absolute right-1.5 top-1.5 max-w-[40%] truncate rounded-md bg-white/95 px-1.5 py-0.5 text-[9px] font-extrabold text-gray-800 shadow-xs sm:right-2 sm:top-2 sm:px-2 sm:text-[10px]">
            {meta.finish}
          </span>

          {roomSrc ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowRoomView((prev) => !prev);
              }}
              aria-label={showRoomView ? "Show flat tile photo" : "Show room view photo"}
              className="absolute bottom-1.5 right-1.5 inline-flex h-7 items-center gap-1 rounded-full bg-white/95 px-2 text-[10px] font-extrabold text-gray-900 shadow-sm transition hover:bg-etukas-red hover:text-white sm:bottom-2 sm:right-2 sm:px-2.5"
            >
              {showRoomView ? <Layers size={11} /> : <Eye size={11} />}
              <span>{showRoomView ? "Tile" : "Room"}</span>
            </button>
          ) : null}
        </Link>

        {/* Body */}
        <div className="p-2.5 sm:p-3.5">
          <p className="truncate text-[9px] font-extrabold uppercase tracking-wider text-gray-500 sm:text-[10px]">
            {meta.brand}
          </p>
          <Link
            to={`/product/${encodeURIComponent(item.id)}`}
            className="mt-0.5 line-clamp-2 block min-h-[2rem] text-xs font-extrabold leading-snug text-etukas-black transition-colors group-hover:text-etukas-red sm:min-h-[2.4rem] sm:text-sm"
          >
            {meta.designName}
          </Link>

          {/* Short Spec Pills */}
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className="max-w-full truncate rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-700">
              {specSizeText}
            </span>
            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-etukas-red">
              {meta.bodyType}
            </span>
          </div>

          {/* Dual Pricing */}
          <div className="mt-2.5 border-t border-gray-100 pt-2">
            <div className="flex flex-wrap items-baseline gap-x-1">
              <span className="text-sm font-black text-gray-900 sm:text-lg">
                ₹{meta.pricePerSqFt.toLocaleString("en-IN")}
              </span>
              <span className="text-[10px] font-bold text-gray-600 sm:text-xs">
                / sq. ft.
              </span>
              <span className="ml-auto hidden text-[10px] font-semibold text-emerald-700 sm:inline">
                {meta.gstIncluded ? "Incl. GST" : "+GST"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[10px] font-medium text-gray-500 sm:text-xs">
              {isTile
                ? `₹${pricePerBox.toLocaleString("en-IN")} / box (${sqFtPerBox} sq. ft.)`
                : `Avg. slab: ${avgSlabSqFt} sq. ft.`}
            </p>
          </div>

          {/* Local Dealer & Stock Line */}
          <p className="mt-1.5 flex items-center gap-1 truncate text-[10px] font-semibold text-gray-600 sm:text-[11px]">
            <StoreIcon size={11} className="shrink-0 text-etukas-red" />
            <span className="truncate">
              {item.store.name} • {distanceText} • {stockText}
            </span>
          </p>
        </div>
      </div>

      {/* Primary CTA */}
      <div className="px-2.5 pb-2.5 sm:px-3.5 sm:pb-3.5">
        <Link
          to={`/product/${encodeURIComponent(item.id)}`}
          className="inline-flex min-h-[38px] w-full items-center justify-center rounded-xl bg-etukas-red px-3 py-1.5 text-[11px] font-black text-white shadow-xs transition hover:bg-red-700 active:scale-[0.99] sm:min-h-[42px] sm:text-xs"
        >
          {isTile ? "View & Calculate" : "View Slab & Lot"}
        </Link>
      </div>
    </article>
  );
}
