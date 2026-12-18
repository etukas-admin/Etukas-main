import { Clock, Minus, Plus, Store, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { formatMoney } from "../../../lib/utils";
import { computeElectricalBatchTotals, type ElectricalCartBatch } from "../electricalCartStore";

interface ElectricalCartBatchCardProps {
  batch: ElectricalCartBatch;
  onUpdateLineQuantity: (batchId: string, lineKey: string, quantity: number) => void;
  onRemoveBatch: (batchId: string) => void;
}

export function ElectricalCartBatchCard({
  batch,
  onUpdateLineQuantity,
  onRemoveBatch
}: ElectricalCartBatchCardProps) {
  const totals = computeElectricalBatchTotals(batch);

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-amber-50/50 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-etukas-red">
              {batch.brandName}
            </span>
            <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-bold text-white">
              {batch.insulationOrGrade}
            </span>
            <Link
              to={`/products/electrical-materials/${encodeURIComponent(batch.familySlug)}`}
              className="truncate text-sm font-extrabold text-gray-900 hover:text-etukas-red"
            >
              {batch.familyName}
            </Link>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
            <Store size={12} className="text-etukas-red" />
            <span className="font-semibold">{batch.storeName}</span>
            <span>• {batch.storeCity}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRemoveBatch(batch.id)}
          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
        >
          <Trash2 size={13} />
          Remove
        </button>
      </div>

      <div className="divide-y divide-gray-100">
        {batch.lines.map((line) => {
          const lineTotalMinor = Math.round(line.effectivePriceInr * line.quantity * 100);
          return (
            <div
              key={line.lineKey}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold text-gray-900 sm:text-sm">{line.variantLabel}</p>
                  {line.selectedVariantOption && (
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                      {line.selectedVariantOption}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                  <span className="tabular-nums font-bold text-gray-900">
                    ₹{line.effectivePriceInr.toLocaleString("en-IN")} / {line.unitLabel}
                  </span>
                  {line.mrpInr > line.effectivePriceInr && (
                    <span className="tabular-nums line-through">
                      ₹{line.mrpInr.toLocaleString("en-IN")}
                    </span>
                  )}
                  {line.discountPct > 0 && (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700">
                      {line.discountPct}% OFF
                    </span>
                  )}
                  {line.leadTimeHours > 0 && (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-amber-800">
                      <Clock size={10} /> {line.leadTimeHours}h order
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex items-center rounded-lg border border-gray-200 bg-white">
                  <button
                    type="button"
                    aria-label={`Decrease ${line.variantLabel}`}
                    onClick={() => onUpdateLineQuantity(batch.id, line.lineKey, line.quantity - 1)}
                    className="grid h-9 w-9 place-items-center text-gray-600 hover:bg-gray-50"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="min-w-[2.2rem] text-center text-xs font-extrabold tabular-nums">
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${line.variantLabel}`}
                    onClick={() => onUpdateLineQuantity(batch.id, line.lineKey, line.quantity + 1)}
                    className="grid h-9 w-9 place-items-center text-gray-600 hover:bg-gray-50"
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <strong className="w-24 text-right text-sm font-black tabular-nums text-gray-900">
                  {formatMoney(lineTotalMinor)}
                </strong>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2.5 text-xs sm:px-5">
        <div className="flex flex-wrap items-center gap-3 text-gray-600">
          <span>
            <strong className="tabular-nums text-gray-900">{totals.totalUnits}</strong> units across{" "}
            <strong className="tabular-nums text-gray-900">{totals.totalItems}</strong> items
          </span>
          {totals.totalSavingsInr > 0 && (
            <span className="font-bold text-emerald-700 tabular-nums">
              Saved ₹{Math.round(totals.totalSavingsInr).toLocaleString("en-IN")} vs MRP
            </span>
          )}
        </div>
        <strong className="text-sm font-black tabular-nums text-gray-900">
          Subtotal: {formatMoney(totals.totalMinor)}
        </strong>
      </div>
    </section>
  );
}
