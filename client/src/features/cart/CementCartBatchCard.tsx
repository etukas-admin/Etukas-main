import { useEffect, useState } from "react";
import { AlertTriangle, Info, Layers, MapPin, Minus, Plus, Store, Tag, Trash2, Truck } from "lucide-react";
import { Link } from "react-router-dom";
import { formatMoney } from "../../lib/utils";
import { bagsToTons, type CementUnloadingFloor } from "../../types/cement";
import {
  computeCementBatchTotals,
  type CementCartBatch
} from "../cement/cementCartStore";

interface CementCartBatchCardProps {
  batch: CementCartBatch;
  onUpdateLineQuantity: (batchId: string, variantId: string, bags: number) => void;
  onSetUnloading?: (
    batchId: string,
    floor: CementUnloadingFloor,
    upperFloorNumber?: number
  ) => void;
  onRemoveBatch: (batchId: string) => void;
}

export function CementCartBatchCard({
  batch,
  onUpdateLineQuantity,
  onSetUnloading,
  onRemoveBatch
}: CementCartBatchCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [batch.imageUrl]);

  const totals = computeCementBatchTotals(batch);

  return (
    <section className="overflow-hidden rounded-2xl border border-red-200/80 bg-white shadow-sm">
      {/* Parent Brand Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-100 bg-gradient-to-r from-etukas-pink/75 to-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {batch.imageUrl && !imgFailed ? (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white p-0.5 shadow-xs">
              <img
                src={batch.imageUrl}
                alt={batch.brandName}
                onError={() => setImgFailed(true)}
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-xs font-black text-white shadow-xs">
              CEM
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="truncate text-sm font-black text-etukas-black sm:text-base">
                {batch.brandName}
              </h2>
              {batch.isFreshStock ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                  Fresh Batch (&lt; 30d)
                </span>
              ) : null}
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
            to={`/products/cement/${encodeURIComponent(batch.brandSlug)}${
              batch.storeProductId
                ? `?seller=${encodeURIComponent(batch.storeProductId)}`
                : ""
            }`}
            className="rounded-xl border border-etukas-red/30 bg-white px-3 py-1.5 text-xs font-bold text-etukas-red transition hover:bg-etukas-pink"
          >
            Edit Grades
          </Link>
          <button
            type="button"
            onClick={() => onRemoveBatch(batch.id)}
            aria-label={`Remove ${batch.brandName} batch from cart`}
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

      {/* Grade Lines */}
      <div className="divide-y divide-gray-100 px-4">
        {batch.lines.map((line) => {
          const effectiveUnit =
            line.basePricePerBagInr +
            (line.packaging === "laminated" ? line.laminatedExtraPerBagInr : 0) -
            totals.slabDiscountPerBag;
          const lineTotalMinor = Math.round(line.bags * effectiveUnit * 100);
          const candidateBags = Math.max(0, line.bags - 5);
          const nextTotalBags = totals.totalBags - (line.bags - candidateBags);
          const wouldDropBelowMoq = nextTotalBags > 0 && nextTotalBags < batch.moqBags;

          return (
            <div
              key={line.variantId}
              className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-etukas-pink px-1.5 py-0.5 text-[10px] font-black text-etukas-red">
                    {line.grade}
                  </span>
                  <span className="text-sm font-black text-etukas-black">
                    {line.name}
                  </span>
                  <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-700">
                    {line.packaging === "laminated"
                      ? "Laminated Moisture-Proof"
                      : "HDPE Bag"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  {line.isCode} •{" "}
                  <strong className="text-gray-800">
                    ₹{effectiveUnit.toLocaleString("en-IN")}/bag
                  </strong>
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="inline-flex items-center">
                  <button
                    type="button"
                    aria-label={`Decrease ${line.name} bags`}
                    disabled={line.bags <= 0 || wouldDropBelowMoq}
                    title={
                      wouldDropBelowMoq
                        ? `Minimum batch order is ${batch.moqBags} bags`
                        : undefined
                    }
                    onClick={() =>
                      onUpdateLineQuantity(
                        batch.id,
                        line.variantId,
                        candidateBags
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-l-lg border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="flex h-8 min-w-12 items-center justify-center border-y border-gray-200 bg-white px-2 text-xs font-black tabular-nums">
                    {line.bags}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${line.name} bags`}
                    onClick={() =>
                      onUpdateLineQuantity(
                        batch.id,
                        line.variantId,
                        line.bags + 5
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-r-lg border border-gray-200 bg-gray-50 text-gray-700 hover:bg-etukas-pink hover:text-etukas-red"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <div className="text-right">
                  <span className="block text-[11px] font-semibold text-gray-500">
                    {bagsToTons(line.bags).toFixed(2)} MT
                  </span>
                  <span className="text-sm font-black tabular-nums text-etukas-black">
                    {formatMoney(lineTotalMinor)}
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
              {totals.totalBags} Bags • {totals.totalTons.toFixed(2)} MT
            </span>
            {totals.vehicle ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 ring-1 ring-emerald-200">
                <Truck size={12} /> Fit: {totals.vehicle.label}
              </span>
            ) : null}
            {totals.bulkSavingsInr > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                <Tag size={11} /> Bulk Saved: ₹
                {totals.bulkSavingsInr.toLocaleString("en-IN")}
              </span>
            ) : null}
            {totals.unloadingChargeInr > 0 ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800 ring-1 ring-amber-200">
                Unloading ({batch.unloadingFloor === "upper" ? `Floor ${batch.upperFloorNumber}` : "Ground"}): +₹
                {totals.unloadingChargeInr.toLocaleString("en-IN")}
              </span>
            ) : null}
          </div>

          <div className="text-right">
            <span className="text-xs text-gray-500">Brand Subtotal: </span>
            <span className="text-base font-black text-etukas-red">
              {formatMoney(totals.grandTotalMinor)}
            </span>
          </div>
        </div>

        {onSetUnloading ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-gray-700">
              <Layers size={13} className="text-etukas-red" />
              Unloading Floor:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSetUnloading(batch.id, "ground", 1)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  batch.unloadingFloor === "ground"
                    ? "border-etukas-red bg-etukas-pink text-etukas-red"
                    : "border-gray-200 bg-gray-50 text-gray-600"
                }`}
              >
                Ground Floor
              </button>
              <button
                type="button"
                onClick={() =>
                  onSetUnloading(batch.id, "upper", Math.max(1, batch.upperFloorNumber || 1))
                }
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  batch.unloadingFloor === "upper"
                    ? "border-etukas-red bg-etukas-pink text-etukas-red"
                    : "border-gray-200 bg-gray-50 text-gray-600"
                }`}
              >
                Upper Floor (+₹{batch.unloading.upper_floor_extra_per_bag_inr}/bag/floor)
              </button>
              {batch.unloadingFloor === "upper" ? (
                <select
                  aria-label="Upper floor number"
                  value={batch.upperFloorNumber || 1}
                  onChange={(e) =>
                    onSetUnloading(batch.id, "upper", Number(e.target.value) || 1)
                  }
                  className="h-7 rounded-lg border border-gray-300 bg-white px-2 text-[11px] font-extrabold text-etukas-black"
                >
                  {[1, 2, 3, 4].map((fl) => (
                    <option key={fl} value={fl}>
                      Floor {fl}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          </div>
        ) : null}

        <p className="flex items-center gap-1.5 text-[11px] text-gray-500">
          <Info size={12} className="shrink-0 text-etukas-red" />
          <span>{batch.monsoonNote}</span>
        </p>
      </div>
    </section>
  );
}
