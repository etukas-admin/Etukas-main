import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calculator, CheckCircle2, Truck, X } from "lucide-react";
import {
  estimateAggregateLoadForWork,
  type AggregateBuyerSizeChipId,
  type AggregateBuyerVehicleChipId,
  type AggregateWorkType
} from "../../../types/aggregates";
import { cn } from "../../../lib/utils";

interface AggregateLoadHelperModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (result: {
    sizeChip: AggregateBuyerSizeChipId;
    vehicleChip: AggregateBuyerVehicleChipId;
  }) => void;
}

const WORK_OPTIONS: ReadonlyArray<{
  id: AggregateWorkType;
  title: string;
  subtitle: string;
  stoneLabel: string;
}> = [
  {
    id: "slab",
    title: "Roof Slab & Pillars",
    subtitle: "RCC concrete work",
    stoneLabel: "20 mm Stone"
  },
  {
    id: "foundation",
    title: "Foundation / Base",
    subtitle: "Footing & PCC base",
    stoneLabel: "40 mm Stone"
  },
  {
    id: "flooring",
    title: "Flooring & Concrete",
    subtitle: "Small chips / screed",
    stoneLabel: "12 mm Baby Chips"
  },
  {
    id: "pavers",
    title: "Pavers & Levelling",
    subtitle: "Parking / tiles base",
    stoneLabel: "6 mm / Stone Dust"
  }
];

const AREA_PRESETS = [
  { label: "Small Repair", sub: "200 sq.ft", area: 200 },
  { label: "1 Room", sub: "400 sq.ft", area: 400 },
  { label: "House Slab", sub: "1,000 sq.ft", area: 1000 },
  { label: "Big Building", sub: "2,000 sq.ft", area: 2000 }
] as const;

export function AggregateLoadHelperModal({
  isOpen,
  onClose,
  onApply
}: AggregateLoadHelperModalProps) {
  const [workType, setWorkType] = useState<AggregateWorkType>("slab");
  const [areaSqFt, setAreaSqFt] = useState<string>("1000");

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  const estimate = useMemo(
    () => estimateAggregateLoadForWork(workType, Number(areaSqFt) || 200),
    [workType, areaSqFt]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stone-helper-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white">
              <Calculator size={18} />
            </div>
            <div>
              <h2
                id="stone-helper-title"
                className="text-base font-black text-gray-900 sm:text-lg"
              >
                How Much Stone Do I Need?
              </h2>
              <p className="text-xs text-gray-500">
                Pick your work &amp; area to see the right stone size &amp; truck
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close helper"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Step 1: Work Type */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
              1. What work are you doing?
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {WORK_OPTIONS.map((opt) => {
                const active = workType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setWorkType(opt.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      active
                        ? "border-etukas-red bg-red-50/70 ring-1 ring-etukas-red"
                        : "border-gray-200 bg-white hover:border-gray-300"
                    )}
                  >
                    <span className="block text-xs font-black text-gray-900">
                      {opt.title}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-gray-500">
                      {opt.subtitle}
                    </span>
                    <span className="mt-1.5 inline-block rounded-md bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-etukas-red border border-red-100">
                      {opt.stoneLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Area */}
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
              2. How big is the area?
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AREA_PRESETS.map((preset) => {
                const active = Number(areaSqFt) === preset.area;
                return (
                  <button
                    key={preset.area}
                    type="button"
                    onClick={() => setAreaSqFt(String(preset.area))}
                    className={cn(
                      "rounded-xl border px-2.5 py-2 text-center transition",
                      active
                        ? "border-etukas-black bg-etukas-black text-white"
                        : "border-gray-200 bg-gray-50 text-gray-800 hover:bg-gray-100"
                    )}
                  >
                    <span className="block text-[11px] font-extrabold">
                      {preset.label}
                    </span>
                    <span
                      className={cn(
                        "block text-[10px]",
                        active ? "text-gray-300" : "text-gray-500"
                      )}
                    >
                      {preset.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <label className="text-xs font-bold text-gray-600 shrink-0">
                Or enter sq.ft:
              </label>
              <input
                type="number"
                min={50}
                max={50000}
                value={areaSqFt}
                onChange={(e) => setAreaSqFt(e.target.value)}
                className="h-9 w-32 rounded-xl border border-gray-300 px-3 text-xs font-extrabold text-gray-900 focus:border-etukas-red focus:outline-none"
              />
              <span className="text-xs font-semibold text-gray-500">sq.ft</span>
            </div>
          </div>

          {/* Result Box */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-emerald-800">
              <CheckCircle2 size={15} className="text-emerald-600" />
              <span>Recommended For Your Work</span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white p-2.5 text-center shadow-2xs">
                <span className="block text-[10px] font-bold text-gray-500">
                  Stone Size
                </span>
                <span className="mt-0.5 block text-sm font-black text-etukas-red">
                  {estimate.recommendedSize.toUpperCase()}
                </span>
              </div>
              <div className="rounded-xl bg-white p-2.5 text-center shadow-2xs">
                <span className="block text-[10px] font-bold text-gray-500">
                  Approx. Weight
                </span>
                <span className="mt-0.5 block text-sm font-black text-gray-900">
                  ~{estimate.estimatedTonnes} T
                </span>
              </div>
              <div className="rounded-xl bg-white p-2.5 text-center shadow-2xs">
                <span className="block text-[10px] font-bold text-gray-500">
                  Best Truck
                </span>
                <span className="mt-0.5 block text-xs font-black text-gray-900">
                  {estimate.estimatedLoads}× {estimate.recommendedVehicleLabel.split(" ")[0]}
                </span>
              </div>
            </div>
            <p className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <Truck size={14} className="shrink-0 text-emerald-700" />
              <span>{estimate.summary}</span>
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-xs font-extrabold text-gray-700 hover:bg-gray-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onApply({
                sizeChip: estimate.sizeChip,
                vehicleChip: estimate.recommendedVehicleChip
              });
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-red-700"
          >
            <span>Show Matching Crushers</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
