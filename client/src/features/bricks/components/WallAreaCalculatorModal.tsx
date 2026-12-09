import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calculator, CheckCircle2, Info, Sparkles, Truck, X } from "lucide-react";
import {
  BRICKS_SUBCATEGORIES,
  calculateWallMaterialEstimate,
  recommendBricksVehicle,
  type BricksSubCategory,
  type WallThicknessOption
} from "../../../types/bricks";
import { cn } from "../../../lib/utils";

interface WallAreaCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultSubCategory?: BricksSubCategory;
  itemName?: string;
  allowSubCategorySwitch?: boolean;
  onApply?: (result: {
    subCategory: BricksSubCategory;
    variantLabel: string;
    pieces: number;
    cbm: number;
  }) => void;
}

const WALL_PRESETS = [
  { label: "10 × 10 ft Room Wall", length: 10, height: 10, doors: 0, windows: 0 },
  { label: "12 × 10 ft Bedroom Wall", length: 12, height: 10, doors: 1, windows: 1 },
  { label: "40 × 10 ft Exterior Run", length: 40, height: 10, doors: 1, windows: 2 },
  { label: "100 × 6 ft Compound Wall", length: 100, height: 6, doors: 0, windows: 0 }
] as const;

export function WallAreaCalculatorModal({
  isOpen,
  onClose,
  defaultSubCategory = "red-clay-bricks",
  itemName,
  allowSubCategorySwitch = false,
  onApply
}: WallAreaCalculatorModalProps) {
  const [subCategory, setSubCategory] = useState<BricksSubCategory>(defaultSubCategory);
  const [wallLengthFt, setWallLengthFt] = useState<string>("20");
  const [wallHeightFt, setWallHeightFt] = useState<string>("10");
  const [thickness, setThickness] = useState<WallThicknessOption>(
    defaultSubCategory === "aac-blocks" || defaultSubCategory === "concrete-blocks"
      ? "200mm"
      : "9in"
  );
  const [doorCount, setDoorCount] = useState<number>(1);
  const [windowCount, setWindowCount] = useState<number>(1);
  const [customDeductionSqFt, setCustomDeductionSqFt] = useState<string>("0");
  const [useModularBricks, setUseModularBricks] = useState<boolean>(false);

  useEffect(() => {
    setSubCategory(defaultSubCategory);
    setThickness(
      defaultSubCategory === "aac-blocks" || defaultSubCategory === "concrete-blocks"
        ? "200mm"
        : "9in"
    );
  }, [defaultSubCategory, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  const isBlockCategory =
    subCategory === "aac-blocks" || subCategory === "concrete-blocks";

  const estimate = useMemo(
    () =>
      calculateWallMaterialEstimate({
        subCategory,
        wallLengthFt: parseFloat(wallLengthFt) || 0,
        wallHeightFt: parseFloat(wallHeightFt) || 0,
        thickness,
        doorCount,
        windowCount,
        customDeductionSqFt: parseFloat(customDeductionSqFt) || 0,
        useModularBricks
      }),
    [
      subCategory,
      wallLengthFt,
      wallHeightFt,
      thickness,
      doorCount,
      windowCount,
      customDeductionSqFt,
      useModularBricks
    ]
  );

  const vehicle = useMemo(
    () =>
      recommendBricksVehicle({
        subCategory,
        totalPieces: estimate.recommendedPieces,
        totalCbm: estimate.recommendedCbm
      }),
    [subCategory, estimate.recommendedPieces, estimate.recommendedCbm]
  );

  if (!isOpen) return null;

  const thicknessOptions: Array<{
    value: WallThicknessOption;
    title: string;
    subtitle: string;
  }> = isBlockCategory
    ? [
        { value: "100mm", title: '4" (100 mm)', subtitle: "Internal Partition" },
        { value: "150mm", title: '6" (150 mm)', subtitle: "Semi-External" },
        { value: "200mm", title: '8" (200 mm)', subtitle: "Exterior Main Wall" },
        { value: "225mm", title: '9" (225 mm)', subtitle: "Heavy Exterior" }
      ]
    : [
        { value: "4.5in", title: '4.5" Half-Brick Wall', subtitle: "Internal Partition (~4.62/sq.ft)" },
        { value: "9in", title: '9" Full-Brick Wall', subtitle: "Main Exterior Wall (~9.24/sq.ft)" }
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wall Area to Brick and Block Calculator"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-gray-50 shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
              <Calculator size={18} />
            </div>
            <div>
              <h2 className="text-base font-black text-etukas-black sm:text-lg">
                Wall Area &rarr; Brick/Block Calculator
              </h2>
              <p className="text-[11px] text-gray-500">
                {itemName
                  ? `Computing exact quantity for ${itemName} (includes 5% wastage buffer)`
                  : "Enter wall dimensions, thickness & openings — includes 5% wastage buffer"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close wall area calculator"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 transition hover:bg-gray-100"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {allowSubCategorySwitch ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500">
                Material Type
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {BRICKS_SUBCATEGORIES.map((sc) => {
                  const active = sc.slug === subCategory;
                  return (
                    <button
                      key={sc.slug}
                      type="button"
                      onClick={() => {
                        setSubCategory(sc.slug);
                        setThickness(
                          sc.slug === "aac-blocks" || sc.slug === "concrete-blocks"
                            ? "200mm"
                            : "9in"
                        );
                      }}
                      className={cn(
                        "rounded-xl border px-2.5 py-2 text-left text-xs font-extrabold transition",
                        active
                          ? "border-etukas-red bg-etukas-pink text-etukas-red"
                          : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300"
                      )}
                    >
                      <span className="block truncate">{sc.shortName}</span>
                      <span className="block text-[10px] font-semibold text-gray-500">
                        {sc.isCode}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Quick Wall Presets */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Quick Presets:
            </span>
            {WALL_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setWallLengthFt(String(preset.length));
                  setWallHeightFt(String(preset.height));
                  setDoorCount(preset.doors);
                  setWindowCount(preset.windows);
                  setCustomDeductionSqFt("0");
                }}
                className="shrink-0 rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-bold text-gray-700 transition hover:border-etukas-red hover:text-etukas-red"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Dimensions & Wall Thickness */}
          <div className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-extrabold text-gray-800">
                Wall Length (feet)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                value={wallLengthFt}
                onChange={(e) => setWallLengthFt(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-black text-etukas-black outline-none focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-gray-800">
                Wall Height (feet)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.5"
                value={wallHeightFt}
                onChange={(e) => setWallHeightFt(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-black text-etukas-black outline-none focus:border-etukas-red focus:bg-white focus:ring-2 focus:ring-etukas-red/15"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-extrabold text-gray-800">
                Wall Thickness
              </span>
              <div
                className={cn(
                  "mt-2 grid gap-2",
                  isBlockCategory ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-2"
                )}
              >
                {thicknessOptions.map((opt) => {
                  const active = thickness === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setThickness(opt.value)}
                      className={cn(
                        "rounded-xl border p-2.5 text-left transition",
                        active
                          ? "border-etukas-red bg-etukas-pink/70 ring-1 ring-etukas-red/30"
                          : "border-gray-200 bg-gray-50 hover:border-gray-300"
                      )}
                    >
                      <span
                        className={cn(
                          "block text-xs font-black",
                          active ? "text-etukas-red" : "text-etukas-black"
                        )}
                      >
                        {opt.title}
                      </span>
                      <span className="block text-[11px] text-gray-500">
                        {opt.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!isBlockCategory ? (
                <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-600">
                  <input
                    type="checkbox"
                    checked={useModularBricks}
                    onChange={(e) => setUseModularBricks(e.target.checked)}
                    className="h-4 w-4 accent-etukas-red"
                  />
                  <span>Use BIS Modular (190 × 90 × 90 mm) brick sizing instead of TS/AP 9&quot; × 4&quot; × 3&quot;</span>
                </label>
              ) : null}
            </div>
          </div>

          {/* Doors & Windows Deductions */}
          <div className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-gray-800">
                Deduct Doors &amp; Windows (Optional)
              </span>
              <span className="text-[11px] text-gray-500">
                Door = 21 sq.ft (7×3 ft) • Window = 16 sq.ft (4×4 ft)
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                <span className="text-xs font-bold text-gray-700">Doors</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDoorCount((c) => Math.max(0, c - 1))}
                    className="h-7 w-7 rounded-lg border border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-etukas-pink"
                  >
                    -
                  </button>
                  <span className="w-5 text-center text-sm font-black tabular-nums">
                    {doorCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDoorCount((c) => c + 1)}
                    className="h-7 w-7 rounded-lg border border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-etukas-pink"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                <span className="text-xs font-bold text-gray-700">Windows</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWindowCount((c) => Math.max(0, c - 1))}
                    className="h-7 w-7 rounded-lg border border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-etukas-pink"
                  >
                    -
                  </button>
                  <span className="w-5 text-center text-sm font-black tabular-nums">
                    {windowCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setWindowCount((c) => c + 1)}
                    className="h-7 w-7 rounded-lg border border-gray-200 bg-white text-sm font-bold text-gray-700 hover:bg-etukas-pink"
                  >
                    +
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                <span className="text-xs font-bold text-gray-700">Extra Ded. (sq.ft)</span>
                <input
                  type="number"
                  min={0}
                  value={customDeductionSqFt}
                  onChange={(e) => setCustomDeductionSqFt(e.target.value)}
                  className="h-7 w-16 rounded-lg border border-gray-200 bg-white px-2 text-center text-xs font-black outline-none focus:border-etukas-red"
                />
              </label>
            </div>
          </div>

          {/* Live Computation Result Card */}
          <div className="rounded-2xl border border-red-200 bg-gradient-to-br from-etukas-pink via-white to-amber-50/40 p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-etukas-red">
                <Sparkles size={14} /> Recommended Order Quantity
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-gray-700 ring-1 ring-gray-200">
                Net Wall: {estimate.netAreaSqFt} sq.ft (Gross {estimate.grossAreaSqFt} −{" "}
                {estimate.deductionSqFt})
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-white p-3 ring-1 ring-gray-200/80">
                <span className="block text-[10px] font-bold uppercase text-gray-500">
                  Total Needed (+5% buffer)
                </span>
                <strong className="mt-0.5 block text-xl font-black tabular-nums text-etukas-red">
                  {estimate.recommendedPieces.toLocaleString("en-IN")}
                </strong>
                <span className="text-[11px] font-semibold text-gray-500">
                  {isBlockCategory ? "Blocks" : "Bricks"} ({estimate.basePieces} +{" "}
                  {estimate.wastagePieces} wastage)
                </span>
              </div>

              <div className="rounded-xl bg-white p-3 ring-1 ring-gray-200/80">
                <span className="block text-[10px] font-bold uppercase text-gray-500">
                  Volume (CBM / Brass)
                </span>
                <strong className="mt-0.5 block text-lg font-black tabular-nums text-etukas-black">
                  {estimate.recommendedCbm.toFixed(2)} CBM
                </strong>
                <span className="text-[11px] font-semibold text-gray-500">
                  ≈ {estimate.recommendedBrass.toFixed(2)} Brass
                </span>
              </div>

              <div className="rounded-xl bg-white p-3 ring-1 ring-gray-200/80">
                <span className="block text-[10px] font-bold uppercase text-gray-500">
                  Matched Size Row
                </span>
                <strong className="mt-0.5 block line-clamp-2 text-xs font-black text-etukas-black">
                  {estimate.targetVariantLabel}
                </strong>
              </div>

              <div className="rounded-xl bg-white p-3 ring-1 ring-gray-200/80">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-gray-500">
                  <Truck size={11} className="text-etukas-red" /> Vehicle Fit
                </span>
                <strong className="mt-0.5 block text-xs font-black text-emerald-700">
                  {vehicle ? vehicle.label : "Enter dimensions"}
                </strong>
                {vehicle ? (
                  <span className="text-[10px] text-gray-500">{vehicle.capacityLabel}</span>
                ) : null}
              </div>
            </div>

            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-gray-600">
              <Info size={12} className="shrink-0 text-etukas-red" />
              <span>
                Calculation includes a standard 5% masonry cutting &amp; handling wastage buffer.
              </span>
            </p>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>

          {onApply ? (
            <button
              type="button"
              disabled={estimate.recommendedPieces <= 0}
              onClick={() => {
                onApply({
                  subCategory,
                  variantLabel: estimate.targetVariantLabel,
                  pieces: estimate.recommendedPieces,
                  cbm: estimate.recommendedCbm
                });
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              <CheckCircle2 size={16} />
              <span>
                Apply Quantity to Order ({estimate.recommendedPieces.toLocaleString("en-IN")}{" "}
                {isBlockCategory ? "Blocks" : "Bricks"})
              </span>
              <ArrowRight size={15} />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
