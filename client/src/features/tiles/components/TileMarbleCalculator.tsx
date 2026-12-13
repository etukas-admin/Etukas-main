import { useEffect, useMemo, useState } from "react";
import { Calculator, CheckCircle2, AlertTriangle, Ruler } from "lucide-react";
import {
  calculateMarbleRequirement,
  calculateTileRequirement,
  type TileMarbleMetadata
} from "../../../types/tilesMarbles";
import { cn } from "../../../lib/utils";

export interface TileMarbleCalculatorOutput {
  baseAreaSqFt: number;
  boxesNeeded: number;
  totalCoverageSqFt: number;
  approxWeightKg: number;
  totalSqFtToOrder: number;
  approxSlabs: number;
  totalPriceInr: number;
  singleLotSufficient: boolean;
}

interface TileMarbleCalculatorProps {
  meta: TileMarbleMetadata;
  stockFallback?: number;
  onChange?: (output: TileMarbleCalculatorOutput) => void;
}

const QUICK_AREA_PRESETS = [100, 150, 250, 500] as const;

export function TileMarbleCalculator({
  meta,
  stockFallback = 0,
  onChange
}: TileMarbleCalculatorProps) {
  const isTile = meta.productMode === "TILE";
  const [inputMode, setInputMode] = useState<"sqft" | "dimensions">("sqft");
  const [directSqFt, setDirectSqFt] = useState<string>("200");
  const [lengthFt, setLengthFt] = useState<string>("16");
  const [widthFt, setWidthFt] = useState<string>("12");
  const [addWastage, setAddWastage] = useState<boolean>(true);
  const [addSkirting, setAddSkirting] = useState<boolean>(false);

  const enteredAreaSqFt = useMemo(() => {
    if (inputMode === "sqft") {
      return Math.max(0, Number(directSqFt) || 0);
    }
    const l = Math.max(0, Number(lengthFt) || 0);
    const w = Math.max(0, Number(widthFt) || 0);
    return Math.round(l * w * 10) / 10;
  }, [inputMode, directSqFt, lengthFt, widthFt]);

  const tileCalc = useMemo(() => {
    return calculateTileRequirement({
      areaSqFt: enteredAreaSqFt,
      sqFtPerBox: meta.sqFtPerBox ?? 16,
      pricePerSqFt: meta.pricePerSqFt,
      weightPerBoxKg: meta.weightPerBoxKg ?? 30,
      addWastage,
      wastagePercent: 10
    });
  }, [enteredAreaSqFt, meta, addWastage]);

  const marbleCalc = useMemo(() => {
    return calculateMarbleRequirement({
      areaSqFt: enteredAreaSqFt,
      pricePerSqFt: meta.pricePerSqFt,
      avgSlabSqFt: meta.avgSlabSqFt ?? 50,
      availableLotSqFt: meta.availableLotSqFt ?? stockFallback,
      addWastage,
      wastagePercent: 15,
      addSkirting,
      skirtingPercent: 7
    });
  }, [enteredAreaSqFt, meta, stockFallback, addWastage, addSkirting]);

  useEffect(() => {
    if (!onChange) return;
    if (isTile) {
      onChange({
        baseAreaSqFt: tileCalc.baseAreaSqFt,
        boxesNeeded: tileCalc.boxesNeeded,
        totalCoverageSqFt: tileCalc.totalCoverageSqFt,
        approxWeightKg: tileCalc.approxWeightKg,
        totalSqFtToOrder: tileCalc.totalCoverageSqFt,
        approxSlabs: 0,
        totalPriceInr: tileCalc.totalPriceInr,
        singleLotSufficient: true
      });
    } else {
      onChange({
        baseAreaSqFt: marbleCalc.baseAreaSqFt,
        boxesNeeded: 1,
        totalCoverageSqFt: marbleCalc.totalSqFtToOrder,
        approxWeightKg: 0,
        totalSqFtToOrder: marbleCalc.totalSqFtToOrder,
        approxSlabs: marbleCalc.approxSlabs,
        totalPriceInr: marbleCalc.totalPriceInr,
        singleLotSufficient: marbleCalc.singleLotSufficient
      });
    }
  }, [isTile, tileCalc, marbleCalc, onChange]);

  const availableBoxes = meta.stockBoxes ?? stockFallback;
  const availableLotSqFt = meta.availableLotSqFt ?? stockFallback;

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-etukas-red text-white">
          <Calculator size={18} />
        </div>
        <div>
          <h3 className="text-sm font-black text-etukas-black sm:text-base">
            {isTile ? "Box & Area Calculator" : "Slab & Lot Area Calculator"}
          </h3>
          <p className="text-xs text-gray-500">
            No manual math — we auto-calculate exact quantity &amp; wastage
          </p>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
        <button
          type="button"
          onClick={() => setInputMode("sqft")}
          className={cn(
            "min-h-[44px] rounded-lg px-3 py-2 text-xs font-extrabold transition",
            inputMode === "sqft"
              ? "bg-white text-etukas-black shadow-xs"
              : "text-gray-600 hover:text-gray-900"
          )}
        >
          I know total Sq. Ft.
        </button>
        <button
          type="button"
          onClick={() => setInputMode("dimensions")}
          className={cn(
            "inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-extrabold transition",
            inputMode === "dimensions"
              ? "bg-white text-etukas-black shadow-xs"
              : "text-gray-600 hover:text-gray-900"
          )}
        >
          <Ruler size={13} />
          <span>Room Size (L × W)</span>
        </button>
      </div>

      {/* Area Inputs */}
      {inputMode === "sqft" ? (
        <div className="mt-3 space-y-2.5">
          <label className="block text-xs font-bold text-gray-700">
            Total Area to Cover (Sq. Ft.)
          </label>
          <input
            type="number"
            min={1}
            step="1"
            inputMode="numeric"
            value={directSqFt}
            onChange={(e) => setDirectSqFt(e.target.value)}
            placeholder="e.g. 200"
            className="min-h-[48px] w-full rounded-xl border border-gray-300 bg-gray-50 px-3.5 text-base font-black text-gray-900 outline-none focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15"
          />
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pt-0.5">
            {QUICK_AREA_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDirectSqFt(String(preset))}
                className={cn(
                  "min-h-[38px] shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition",
                  Number(directSqFt) === preset
                    ? "border-etukas-red bg-etukas-pink text-etukas-red"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
                )}
              >
                {preset} sq. ft.
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700">
              Length (ft)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              inputMode="decimal"
              value={lengthFt}
              onChange={(e) => setLengthFt(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-gray-300 bg-gray-50 px-3 text-base font-black text-gray-900 outline-none focus:border-etukas-red focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700">
              Width (ft)
            </label>
            <input
              type="number"
              min={1}
              step="0.5"
              inputMode="decimal"
              value={widthFt}
              onChange={(e) => setWidthFt(e.target.value)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-gray-300 bg-gray-50 px-3 text-base font-black text-gray-900 outline-none focus:border-etukas-red focus:bg-white"
            />
          </div>
          <p className="col-span-2 text-xs font-semibold text-gray-600">
            Room area:{" "}
            <strong className="text-gray-900">
              {enteredAreaSqFt.toLocaleString("en-IN")} sq. ft.
            </strong>
          </p>
        </div>
      )}

      {/* Wastage Checkboxes */}
      <div className="mt-3 space-y-2">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs font-bold text-gray-800">
          <input
            type="checkbox"
            checked={addWastage}
            onChange={(e) => setAddWastage(e.target.checked)}
            className="h-4 w-4 accent-etukas-red"
          />
          <span>
            {isTile
              ? "Add +10% extra for cutting & breakage (recommended)"
              : "Add +15% extra for cutting & natural veins (recommended)"}
          </span>
        </label>

        {!isTile ? (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs font-bold text-gray-800">
            <input
              type="checkbox"
              checked={addSkirting}
              onChange={(e) => setAddSkirting(e.target.checked)}
              className="h-4 w-4 accent-etukas-red"
            />
            <span>Add +7% extra for wall skirting (4-inch border)</span>
          </label>
        ) : null}
      </div>

      {/* Live Output Box */}
      {isTile ? (
        <div className="mt-4 rounded-xl border border-red-200 bg-etukas-pink/60 p-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">
                Total Boxes Needed
              </p>
              <p className="text-2xl font-black text-etukas-red">
                {tileCalc.boxesNeeded}{" "}
                <span className="text-sm font-extrabold">
                  {tileCalc.boxesNeeded === 1 ? "Box" : "Boxes"}
                </span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">
                Total Price
              </p>
              <p className="text-2xl font-black text-gray-900">
                ₹{tileCalc.totalPriceInr.toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-red-200/70 pt-2 text-xs font-semibold text-gray-700">
            <span>
              Coverage:{" "}
              <strong className="text-gray-900">
                {tileCalc.totalCoverageSqFt} sq. ft.
              </strong>
            </span>
            <span className="text-right">
              Approx. Weight:{" "}
              <strong className="text-gray-900">
                {tileCalc.approxWeightKg} kg
              </strong>
            </span>
          </div>

          {availableBoxes > 0 && tileCalc.boxesNeeded > availableBoxes ? (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-amber-800">
              <AlertTriangle size={13} className="shrink-0" />
              Dealer currently has {availableBoxes} boxes in stock — call dealer to confirm restock.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">
                Sq. Ft. to Order
              </p>
              <p className="text-2xl font-black text-etukas-black">
                {marbleCalc.totalSqFtToOrder.toLocaleString("en-IN")}{" "}
                <span className="text-sm font-extrabold">sq. ft.</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-600">
                Approx. Slabs
              </p>
              <p className="text-2xl font-black text-gray-900">
                ~{marbleCalc.approxSlabs}{" "}
                <span className="text-sm font-bold text-gray-600">
                  {marbleCalc.approxSlabs === 1 ? "slab" : "slabs"}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-xs font-bold text-gray-700">
            <span>Estimated Lot Total</span>
            <span className="text-sm font-black text-gray-900">
              ₹{marbleCalc.totalPriceInr.toLocaleString("en-IN")}
            </span>
          </div>

          <div
            className={cn(
              "mt-2.5 flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs font-bold",
              marbleCalc.singleLotSufficient
                ? "bg-emerald-100/80 text-emerald-900"
                : "bg-amber-100/80 text-amber-900"
            )}
          >
            {marbleCalc.singleLotSufficient ? (
              <>
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-700" />
                <span>
                  Single lot covers full area ({availableLotSqFt.toLocaleString("en-IN")} sq. ft. available in {meta.lotNumber || "this lot"}).
                </span>
              </>
            ) : (
              <>
                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-700" />
                <span>
                  Needs {marbleCalc.shortfallSqFt.toLocaleString("en-IN")} sq. ft. more than this lot ({availableLotSqFt.toLocaleString("en-IN")} sq. ft.) — ask dealer for matching blocks.
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
