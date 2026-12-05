import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calculator, CheckCircle2, Info, Truck, X } from "lucide-react";
import {
  calculateCementBagEstimate,
  recommendCementVehicle,
  type CementBrandCatalogItem,
  type CementCalculatorTab,
  type CementGrade
} from "../../../types/cement";
import { cn } from "../../../lib/utils";

interface CementBagCalculatorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  brands?: CementBrandCatalogItem[];
  onApply?: (result: {
    bags: number;
    recommendedGrade: CementGrade;
    tab: CementCalculatorTab;
    brandSlug?: string;
  }) => void;
}

export function CementBagCalculatorDrawer({
  isOpen,
  onClose,
  brandName,
  brands,
  onApply
}: CementBagCalculatorDrawerProps) {
  const [tab, setTab] = useState<CementCalculatorTab>("rcc");
  const [selectedBrandSlug, setSelectedBrandSlug] = useState<string>("");

  // RCC Slab / Concrete inputs
  const [rccAreaSqFt, setRccAreaSqFt] = useState("1000");
  const [slabThicknessInches, setSlabThicknessInches] = useState("5");
  const [concreteGrade, setConcreteGrade] = useState<"M20" | "M25">("M20");

  // Brickwork inputs
  const [wallAreaSqFt, setWallAreaSqFt] = useState("400");
  const [wallThickness, setWallThickness] = useState<"4.5in" | "9in">("9in");

  // Plastering inputs
  const [plasterAreaSqFt, setPlasterAreaSqFt] = useState("800");
  const [plasterThicknessMm, setPlasterThicknessMm] = useState<"12mm" | "15mm">("12mm");

  const resolvedBrands = brands ?? [];
  const defaultLiveBrand =
    resolvedBrands.find((b) => b.has_live_seller_listing && b.store_product_id) ??
    resolvedBrands[0];
  const effectiveBrandSlug =
    selectedBrandSlug && resolvedBrands.some((b) => b.slug === selectedBrandSlug)
      ? selectedBrandSlug
      : defaultLiveBrand?.slug ?? "";

  useEffect(() => {
    if (!isOpen) return;
    if (!selectedBrandSlug && defaultLiveBrand) {
      setSelectedBrandSlug(defaultLiveBrand.slug);
    }
  }, [isOpen, selectedBrandSlug, defaultLiveBrand]);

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

  const estimate = useMemo(
    () =>
      calculateCementBagEstimate({
        tab,
        areaSqFt: parseFloat(rccAreaSqFt) || 0,
        slabThicknessInches: parseFloat(slabThicknessInches) || 5,
        concreteGrade,
        wallAreaSqFt: parseFloat(wallAreaSqFt) || 0,
        wallThickness,
        plasterAreaSqFt: parseFloat(plasterAreaSqFt) || 0,
        plasterThicknessMm
      }),
    [
      tab,
      rccAreaSqFt,
      slabThicknessInches,
      concreteGrade,
      wallAreaSqFt,
      wallThickness,
      plasterAreaSqFt,
      plasterThicknessMm
    ]
  );

  const vehicle = useMemo(
    () => recommendCementVehicle(estimate.recommendedBags),
    [estimate.recommendedBags]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/60 backdrop-blur-xs sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label="How Many Cement Bags Do I Need Calculator"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-gray-50 shadow-2xl sm:max-h-full sm:max-w-lg sm:rounded-none sm:rounded-l-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
              <Calculator size={18} />
            </div>
            <div>
              <h2 className="text-base font-black text-etukas-black">
                How Many Cement Bags Do I Need?
              </h2>
              <p className="text-[11px] text-gray-500">
                {brandName
                  ? `Instant 50 kg bag estimator for ${brandName}`
                  : "RCC Slab (M20/M25), Brickwork & Plastering calculator"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cement bag calculator"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {!brandName && resolvedBrands.length > 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-3.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-gray-600">
                Target Cement Brand for Order
              </label>
              <select
                value={effectiveBrandSlug}
                onChange={(e) => setSelectedBrandSlug(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-black text-etukas-black outline-none focus:border-etukas-red focus:bg-white"
              >
                {resolvedBrands.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {b.name} — From ₹{b.starting_price_per_bag_inr}/bag
                    {b.has_live_seller_listing && b.store_name
                      ? ` (${b.store_name})`
                      : " (Reference)"}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {/* 3 Quick Tabs */}
          <div
            role="tablist"
            aria-label="Cement calculation mode"
            className="grid grid-cols-3 gap-1.5 rounded-2xl border border-gray-200 bg-white p-1.5"
          >
            {[
              { id: "rcc" as const, title: "RCC Slab", sub: "M20 / M25" },
              { id: "brickwork" as const, title: "Brickwork", sub: '4.5" / 9"' },
              { id: "plastering" as const, title: "Plastering", sub: "12 / 15mm" }
            ].map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "rounded-xl px-2 py-2 text-center transition",
                    active
                      ? "bg-etukas-red text-white shadow-xs"
                      : "text-gray-700 hover:bg-gray-100"
                  )}
                >
                  <span className="block text-xs font-black">{t.title}</span>
                  <span
                    className={cn(
                      "block text-[10px] font-semibold",
                      active ? "text-red-100" : "text-gray-500"
                    )}
                  >
                    {t.sub}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Tab Inputs */}
          {tab === "rcc" ? (
            <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
              <div>
                <label className="block text-xs font-extrabold text-gray-800">
                  Slab / Roof Area (sq.ft)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={rccAreaSqFt}
                  onChange={(e) => setRccAreaSqFt(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-black outline-none focus:border-etukas-red focus:bg-white"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[600, 1000, 1500, 2200].map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => setRccAreaSqFt(String(sq))}
                      className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:border-etukas-red hover:text-etukas-red"
                    >
                      {sq} sq.ft
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-gray-800">
                    Slab Thickness (inches)
                  </label>
                  <select
                    value={slabThicknessInches}
                    onChange={(e) => setSlabThicknessInches(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-black outline-none focus:border-etukas-red"
                  >
                    <option value="4">4&quot; (100 mm)</option>
                    <option value="5">5&quot; (125 mm Standard)</option>
                    <option value="6">6&quot; (150 mm Heavy)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-gray-800">
                    Concrete Mix Grade
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(["M20", "M25"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setConcreteGrade(g)}
                        className={cn(
                          "h-10 rounded-xl border text-xs font-black transition",
                          concreteGrade === g
                            ? "border-etukas-red bg-etukas-pink text-etukas-red"
                            : "border-gray-200 bg-gray-50 text-gray-700"
                        )}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : tab === "brickwork" ? (
            <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
              <div>
                <label className="block text-xs font-extrabold text-gray-800">
                  Total Wall Area (sq.ft)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={wallAreaSqFt}
                  onChange={(e) => setWallAreaSqFt(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-black outline-none focus:border-etukas-red focus:bg-white"
                />
              </div>

              <div>
                <span className="block text-xs font-extrabold text-gray-800">
                  Wall Thickness (1:6 Mortar)
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setWallThickness("4.5in")}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition",
                      wallThickness === "4.5in"
                        ? "border-etukas-red bg-etukas-pink text-etukas-red"
                        : "border-gray-200 bg-gray-50 text-gray-700"
                    )}
                  >
                    <span className="block text-xs font-black">4.5&quot; Half-Brick</span>
                    <span className="block text-[10px] text-gray-500">Internal Partitions</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallThickness("9in")}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition",
                      wallThickness === "9in"
                        ? "border-etukas-red bg-etukas-pink text-etukas-red"
                        : "border-gray-200 bg-gray-50 text-gray-700"
                    )}
                  >
                    <span className="block text-xs font-black">9&quot; Full-Brick</span>
                    <span className="block text-[10px] text-gray-500">Main Exterior Walls</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
              <div>
                <label className="block text-xs font-extrabold text-gray-800">
                  Total Plastering Area (sq.ft)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={plasterAreaSqFt}
                  onChange={(e) => setPlasterAreaSqFt(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm font-black outline-none focus:border-etukas-red focus:bg-white"
                />
              </div>

              <div>
                <span className="block text-xs font-extrabold text-gray-800">
                  Plaster Coat Thickness (1:5 Mortar)
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPlasterThicknessMm("12mm")}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition",
                      plasterThicknessMm === "12mm"
                        ? "border-etukas-red bg-etukas-pink text-etukas-red"
                        : "border-gray-200 bg-gray-50 text-gray-700"
                    )}
                  >
                    <span className="block text-xs font-black">12 mm Smooth</span>
                    <span className="block text-[10px] text-gray-500">Internal Walls &amp; Ceiling</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlasterThicknessMm("15mm")}
                    className={cn(
                      "rounded-xl border p-2.5 text-left transition",
                      plasterThicknessMm === "15mm"
                        ? "border-etukas-red bg-etukas-pink text-etukas-red"
                        : "border-gray-200 bg-gray-50 text-gray-700"
                    )}
                  >
                    <span className="block text-xs font-black">15 mm Rough/Double</span>
                    <span className="block text-[10px] text-gray-500">External Weather Walls</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Output Result Card */}
          <div className="rounded-2xl border border-red-200 bg-gradient-to-br from-etukas-pink via-white to-amber-50/40 p-4 shadow-xs space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white p-3 ring-1 ring-gray-200/80">
                <span className="block text-[10px] font-bold uppercase text-gray-500">
                  Required Cement (50 kg)
                </span>
                <strong className="mt-0.5 block text-2xl font-black tabular-nums text-etukas-red">
                  {estimate.recommendedBags.toLocaleString("en-IN")} Bags
                </strong>
                <span className="text-[11px] font-semibold text-gray-500">
                  {estimate.recommendedTons.toFixed(2)} Metric Tons
                </span>
              </div>

              <div className="rounded-xl bg-white p-3 ring-1 ring-gray-200/80">
                <span className="block text-[10px] font-bold uppercase text-gray-500">
                  Suggested Grade
                </span>
                <strong className="mt-0.5 block text-lg font-black text-etukas-black">
                  {estimate.recommendedGrade}
                </strong>
                <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <Truck size={11} />
                  {vehicle ? vehicle.label : "Enter dimensions"}
                </span>
              </div>
            </div>

            <p className="flex items-start gap-1.5 text-[11px] text-gray-600">
              <Info size={13} className="mt-0.5 shrink-0 text-etukas-red" />
              <span>{estimate.summaryText}</span>
            </p>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50"
          >
            Close
          </button>

          {onApply ? (
            <button
              type="button"
              disabled={estimate.recommendedBags <= 0}
              onClick={() => {
                onApply({
                  bags: estimate.recommendedBags,
                  recommendedGrade: estimate.recommendedGrade,
                  tab,
                  brandSlug: effectiveBrandSlug || undefined
                });
                onClose();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-etukas-red px-5 py-2.5 text-xs font-black text-white shadow-md transition hover:bg-red-700 disabled:opacity-50"
            >
              <CheckCircle2 size={15} />
              <span>
                Apply {estimate.recommendedBags} Bags ({estimate.recommendedGrade})
              </span>
              <ArrowRight size={14} />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
