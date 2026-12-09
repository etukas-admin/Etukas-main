import { useEffect, useState } from "react";
import { AlertTriangle, Info, MapPin, Minus, Plus, Store, Tag, Trash2, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { formatMoney } from "../../lib/utils";
import { getProductImageUrl } from "../../services/api";
import { piecesToCbm } from "../../types/bricks";
import {
  computeBricksBatchTotals,
  type BricksCartBatch
} from "../bricks/bricksCartStore";

interface BricksCartBatchCardProps {
  batch: BricksCartBatch;
  onUpdateLineQuantity: (batchId: string, label: string, pieces: number) => void;
  onUpdateAddonQuantity: (batchId: string, addonId: string, quantity: number) => void;
  onRemoveBatch: (batchId: string) => void;
}

export function BricksCartBatchCard({
  batch,
  onUpdateLineQuantity,
  onUpdateAddonQuantity,
  onRemoveBatch
}: BricksCartBatchCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [batch.imageUrl]);

  const totals = computeBricksBatchTotals(batch);
  const stepSize =
    batch.subCategory === "aac-blocks" || batch.subCategory === "concrete-blocks"
      ? 25
      : 100;

  const resolvedBatchImageUrl =
    batch.imageUrl &&
    batch.imageUrl !== "/images/pngimages/bricks-blocks.webp"
      ? getProductImageUrl({ url: batch.imageUrl }, undefined, "")
      : "";

  return (
    <section className="overflow-hidden rounded-2xl border border-red-200/80 bg-white shadow-sm">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 bg-gradient-to-r from-etukas-pink/75 to-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {resolvedBatchImageUrl && !imgFailed ? (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white p-0.5 shadow-xs">
              <img
                src={resolvedBatchImageUrl}
                alt={batch.itemName}
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-xs font-black text-white shadow-xs">
              BRK
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="truncate text-sm font-black text-etukas-black sm:text-base">
                {batch.itemName}
              </h2>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-etukas-red ring-1 ring-etukas-red/20">
                {batch.isCode}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1">
                <Store size={11} className="text-orange-500" />
                {batch.storeName}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={11} className="text-etukas-red" />
                {batch.storeCity}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/products/bricks-blocks/${encodeURIComponent(
              batch.categorySlug
            )}/${encodeURIComponent(batch.itemSlug)}${
              batch.storeProductId
                ? `?seller=${encodeURIComponent(batch.storeProductId)}`
                : ""
            }`}
            className="rounded-xl border border-etukas-red/30 bg-white px-3 py-1.5 text-xs font-bold text-etukas-red transition hover:bg-etukas-pink"
          >
            Edit Sizes
          </Link>
          <button
            type="button"
            onClick={() => onRemoveBatch(batch.id)}
            aria-label={`Remove ${batch.itemName} batch from cart`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-400 transition hover:border-red-200 hover:bg-red-50 hover:text-etukas-red"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {!batch.storeProductId ? (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900">
          <AlertTriangle size={14} className="shrink-0 text-amber-700" />
          <span>
            Reference rate batch without a live seller listing — select a live local seller or remove this batch before checkout.
          </span>
        </div>
      ) : null}

      {/* Size Lines */}
      <div className="divide-y divide-gray-100 px-4">
        {batch.lines.map((line) => {
          const lineCbm = piecesToCbm(line.pieces, line.blocksPerCbm);
          const lineTotalMinor = Math.round(line.pieces * line.pricePerPieceInr * 100);
          const candidatePieces = Math.max(0, line.pieces - stepSize);
          const nextTotalPieces = totals.totalPieces - (line.pieces - candidatePieces);
          const nextTotalCbm =
            batch.lines.reduce(
              (sum, l) =>
                sum +
                (l.label === line.label ? candidatePieces : l.pieces) /
                  Math.max(1, l.blocksPerCbm),
              0
            );
          const wouldDropBelowMoq =
            nextTotalPieces > 0 &&
            (batch.moqUnit === "CBM"
              ? nextTotalCbm + 0.001 < batch.moq
              : nextTotalPieces < batch.moq);

          return (
            <div
              key={line.label}
              className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-etukas-black">
                    {line.label}
                  </span>
                  <span className="text-xs text-gray-500">• {line.commonUse}</span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  {line.dimensionsLabel} •{" "}
                  <strong className="text-gray-800">
                    ₹{line.pricePerPieceInr.toLocaleString("en-IN")}/pc
                  </strong>{" "}
                  (₹{line.pricePerCbmInr.toLocaleString("en-IN")}/CBM)
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="inline-flex items-center">
                  <button
                    type="button"
                    aria-label={`Decrease ${line.label} quantity`}
                    disabled={line.pieces <= 0 || wouldDropBelowMoq}
                    title={
                      wouldDropBelowMoq
                        ? `Minimum batch order is ${batch.moq} ${batch.moqUnit}`
                        : undefined
                    }
                    onClick={() =>
                      onUpdateLineQuantity(
                        batch.id,
                        line.label,
                        candidatePieces
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-l-lg border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="flex h-8 min-w-14 items-center justify-center border-y border-gray-200 bg-white px-2 text-xs font-black tabular-nums">
                    {line.pieces.toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${line.label} quantity`}
                    onClick={() =>
                      onUpdateLineQuantity(
                        batch.id,
                        line.label,
                        line.pieces + stepSize
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-r-lg border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <div className="text-right">
                  <span className="block text-[11px] font-semibold text-gray-500">
                    {lineCbm.toFixed(2)} CBM
                  </span>
                  <span className="text-sm font-black tabular-nums text-etukas-black">
                    {formatMoney(lineTotalMinor)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Smart Cross-Sell Add-ons */}
        {batch.addons.map((addon) => {
          const addonMinor = Math.round(addon.quantity * addon.unitPriceInr * 100);
          return (
            <div
              key={addon.id}
              className="flex flex-col justify-between gap-3 bg-orange-50/40 py-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-extrabold text-orange-800">
                    ADD-ON
                  </span>
                  <span className="text-sm font-bold text-etukas-black">
                    {addon.name}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  ₹{addon.unitPriceInr.toLocaleString("en-IN")} / {addon.unit}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAddonQuantity(batch.id, addon.id, addon.quantity - 1)
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-l-lg border border-gray-200 bg-white text-gray-700 hover:bg-etukas-pink"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="flex h-8 min-w-10 items-center justify-center border-y border-gray-200 bg-white px-2 text-xs font-black tabular-nums">
                    {addon.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAddonQuantity(batch.id, addon.id, addon.quantity + 1)
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-r-lg border border-gray-200 bg-white text-gray-700 hover:bg-etukas-pink"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <div className="text-right">
                  <span className="block text-[11px] font-semibold text-gray-500">
                    {addon.unit}
                  </span>
                  <span className="text-sm font-black tabular-nums text-etukas-black">
                    {formatMoney(addonMinor)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="space-y-2 border-t border-gray-100 bg-gray-50/90 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-extrabold text-etukas-black ring-1 ring-gray-200">
              {totals.totalPieces.toLocaleString("en-IN")} pcs •{" "}
              {totals.totalCbm.toFixed(2)} CBM ({totals.totalBrass.toFixed(2)} Brass) •{" "}
              {totals.totalTons.toFixed(2)} T
            </span>
            {totals.vehicle ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 ring-1 ring-emerald-200">
                <Truck size={12} /> Fit: {totals.vehicle.label}
              </span>
            ) : null}
            {totals.appliedSlab && totals.bulkDiscountInr > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                <Tag size={11} /> {totals.appliedSlab.label}: -₹
                {totals.bulkDiscountInr.toLocaleString("en-IN")}
              </span>
            ) : null}
            {totals.unloadingChargeInr > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800 ring-1 ring-amber-200">
                Unloading: +₹{totals.unloadingChargeInr.toLocaleString("en-IN")}
              </span>
            ) : null}
            {totals.deliveryChargeInr > 0 ? (
              <span className="rounded-full bg-blue-50 px-2.5 py-1 font-bold text-blue-800 ring-1 ring-blue-200">
                Delivery{batch.distanceKm != null ? ` (${batch.distanceKm} km)` : ""}: +₹
                {totals.deliveryChargeInr.toLocaleString("en-IN")}
              </span>
            ) : null}
          </div>

          <div className="text-right">
            <span className="text-xs text-gray-500">Subtotal: </span>
            <span className="text-base font-black text-etukas-red">
              {formatMoney(totals.grandTotalMinor)}
            </span>
          </div>
        </div>

        {batch.showBreakageNote && batch.breakageNote ? (
          <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
            <Info size={12} className="shrink-0 text-etukas-red" />
            <span>{batch.breakageNote}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}
