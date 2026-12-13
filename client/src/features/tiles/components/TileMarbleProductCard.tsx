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
    ? `${stockBoxes.toLocaleString("en-IN")} boxes in stock`
    : `${meta.lotNumber || "Lot"} • ${availableLotSqFt.toLocaleString("en-IN")} sq. ft.`;

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-etukas-red/40 hover:shadow-md">
      <div>
        {/* 1:1 Image with max 2 small corner badges + Tile/Room toggle */}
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

          {/* Top-left: Application badge */}
          <span className="absolute left-2 top-2 max-w-[46%] truncate rounded-md bg-etukas-black/85 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-xs">
            {meta.application}
          </span>

          {/* Top-right: Finish badge */}
          <span className="absolute right-2 top-2 max-w-[42%] truncate rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-extrabold text-gray-800 shadow-xs">
            {meta.finish}
          </span>

          {/* Bottom-right: Tile / Room toggle if roomViewImageUrl exists */}
          {roomSrc ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowRoomView((prev) => !prev);
              }}
              aria-label={showRoomView ? "Show flat tile photo" : "Show room view photo"}
              className="absolute bottom-2 right-2 inline-flex min-h-[34px] items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-gray-900 shadow-sm transition hover:bg-etukas-red hover:text-white"
            >
              {showRoomView ? <Layers size={12} /> : <Eye size={12} />}
              <span>{showRoomView ? "Tile" : "Room"}</span>
            </button>
          ) : null}
        </Link>

        {/* Body */}
        <div className="p-3 sm:p-3.5">
          {/* Brand + Design Name */}
          <p className="truncate text-[10px] font-extrabold uppercase tracking-wider text-gray-500">
            {meta.brand}
          </p>
          <Link
            to={`/product/${encodeURIComponent(item.id)}`}
            className="mt-0.5 line-clamp-2 block min-h-[2.4rem] text-sm font-extrabold leading-snug text-etukas-black transition-colors group-hover:text-etukas-red"
          >
            {meta.designName}
          </Link>

          {/* 2-3 Short Spec Pills */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-700">
              {specSizeText}
            </span>
            <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-bold text-etukas-red">
              {meta.bodyType}
            </span>
          </div>

          {/* Dual Pricing */}
          <div className="mt-3 border-t border-gray-100 pt-2.5">
            <div className="flex items-baseline gap-1">
              <span className="text-lg font-black text-gray-900">
                ₹{meta.pricePerSqFt.toLocaleString("en-IN")}
              </span>
              <span className="text-xs font-bold text-gray-600">/ sq. ft.</span>
              <span className="ml-auto text-[10px] font-semibold text-emerald-700">
                {meta.gstIncluded ? "Incl. GST" : "+18% GST"}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-gray-500">
              {isTile
                ? `₹${pricePerBox.toLocaleString("en-IN")} / box (${sqFtPerBox} sq. ft.)`
                : `Avg. slab: ${avgSlabSqFt} sq. ft.`}
            </p>
          </div>

          {/* Local Dealer & Stock Line */}
          <p className="mt-2 flex items-center gap-1.5 truncate text-[11px] font-semibold text-gray-600">
            <StoreIcon size={12} className="shrink-0 text-etukas-red" />
            <span className="truncate">
              {item.store.name} • {distanceText} • {stockText}
            </span>
          </p>
        </div>
      </div>

      {/* Primary CTA */}
      <div className="px-3 pb-3 sm:px-3.5 sm:pb-3.5">
        <Link
          to={`/product/${encodeURIComponent(item.id)}`}
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-etukas-red px-4 py-2 text-xs font-black text-white shadow-xs transition hover:bg-red-700 active:scale-[0.99]"
        >
          {isTile ? "View & Calculate" : "View Slab & Lot"}
        </Link>
      </div>
    </article>
  );
}
