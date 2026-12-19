import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Info,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Store,
  Truck
} from "lucide-react";
import { formatMoney } from "../../lib/utils";
import {
  createSafeImageHandler,
  FALLBACK_PRODUCT_IMAGE
} from "../../utils/imageFallback";
import {
  computeDiscountPercent,
  getCategoryOrderMeta,
  type NormalizedCheckoutItem
} from "./checkoutUtils";

interface CheckoutItemCardProps {
  item: NormalizedCheckoutItem;
  effectiveUnitPriceMinor: number;
  canDecrement: boolean;
  canIncrement: boolean;
  onQuantityChange: (nextQty: number) => void;
}

export function CheckoutItemCard({
  item,
  effectiveUnitPriceMinor,
  canDecrement,
  canIncrement,
  onQuantityChange
}: CheckoutItemCardProps) {
  const [isQualityOpen, setIsQualityOpen] = useState(false);

  const unitOriginalMinor = Math.max(item.originalPriceMinor, effectiveUnitPriceMinor);
  const lineOriginalMinor = unitOriginalMinor * item.quantity;
  const lineEffectiveMinor = effectiveUnitPriceMinor * item.quantity;
  const lineSavingsMinor = Math.max(0, lineOriginalMinor - lineEffectiveMinor);
  const discountPct = computeDiscountPercent(unitOriginalMinor, effectiveUnitPriceMinor);
  const hasDiscount = lineSavingsMinor > 0;
  const hasRealRating =
    typeof item.rating === "number" &&
    item.rating > 0 &&
    typeof item.reviewCount === "number" &&
    item.reviewCount > 0;
  const meta = getCategoryOrderMeta(item);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-xs space-y-3.5">
      {/* Top Strip: real partner discount or neutral seller line */}
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
        {hasDiscount ? (
          <span className="text-emerald-700">
            {discountPct > 0
              ? `Partner Offer • ${discountPct}% OFF`
              : `Partner Offer • Save ${formatMoney(lineSavingsMinor)}`}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-gray-600">
            <Store size={12} className="text-gray-400 shrink-0" />
            <span className="truncate">Sold by {item.storeName}</span>
          </span>
        )}
        {hasDiscount && (
          <span className="truncate text-[10px] font-semibold text-gray-500">
            {item.storeName}
          </span>
        )}
      </div>

      <div className="flex gap-3.5">
        {/* Product Image */}
        <div className="relative h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-xl bg-gray-50 border border-gray-100 p-1 flex items-center justify-center">
          <img
            src={item.imageUrl}
            alt={item.productName}
            className="h-full w-full object-contain"
            onError={createSafeImageHandler(FALLBACK_PRODUCT_IMAGE)}
          />
        </div>

        {/* Details */}
        <div className="min-w-0 flex-1 space-y-1">
          <h4 className="font-extrabold text-xs sm:text-sm text-gray-900 line-clamp-2 leading-tight">
            {item.productName}
          </h4>
          <p className="text-[11px] text-gray-500 font-medium">
            Unit: {item.unit} • {item.category}
          </p>

          {/* Rating (only when real verified reviews exist) */}
          {hasRealRating && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-700 px-1.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
                {item.rating!.toFixed(1)} ★
              </span>
              <span className="text-[10px] text-gray-500 font-semibold tabular-nums">
                {item.reviewCount} {item.reviewCount === 1 ? "review" : "reviews"}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700">
                <ShieldCheck size={12} className="fill-blue-600 text-white" />
                <span>Verified</span>
              </span>
            </div>
          )}

          {/* Optional variant / shade tag */}
          {(item.selectedVariantOption || item.shadeCode) && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {item.selectedVariantOption && (
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-700">
                  Option: {item.selectedVariantOption}
                </span>
              )}
              {item.shadeCode && (
                <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  Shade: {item.shadeCode}
                  {item.shadeName ? ` (${item.shadeName})` : ""}
                </span>
              )}
            </div>
          )}

          {/* Pricing Row (real partner discount only — tabular numerals) */}
          <div className="flex flex-wrap items-baseline gap-2 pt-1 tabular-nums">
            {hasDiscount && discountPct > 0 && (
              <span className="text-xs font-black text-emerald-700">
                ↓ {discountPct}%
              </span>
            )}
            {hasDiscount && (
              <span className="text-xs text-gray-400 line-through">
                {formatMoney(lineOriginalMinor)}
              </span>
            )}
            <span className="text-sm sm:text-base font-black text-gray-900">
              {formatMoney(lineEffectiveMinor)}
            </span>
          </div>

          <p className="text-[11px] text-gray-500 tabular-nums">
            {formatMoney(effectiveUnitPriceMinor)} / {item.unit}
            {hasDiscount ? ` • You save ${formatMoney(lineSavingsMinor)}` : ""}
          </p>
        </div>
      </div>

      {/* Quantity Stepper (MOQ & stock aware, touch-friendly >= 36px) */}
      <div className="flex items-center justify-between border-t border-gray-100 pt-3">
        <div className="flex items-center gap-1 rounded-xl border border-gray-300 bg-white p-1">
          <button
            type="button"
            onClick={() => onQuantityChange(item.quantity - 1)}
            disabled={!canDecrement}
            aria-label={`Decrease quantity for ${item.productName}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 disabled:opacity-30 active:scale-95"
          >
            <Minus size={14} />
          </button>
          <span className="min-w-[2.5rem] px-1 text-center font-black text-xs text-gray-900 tabular-nums">
            {item.quantity}
          </span>
          <button
            type="button"
            onClick={() => onQuantityChange(item.quantity + 1)}
            disabled={!canIncrement}
            aria-label={`Increase quantity for ${item.productName}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 disabled:opacity-30 active:scale-95"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="text-right text-xs font-bold text-gray-500 tabular-nums">
          Total:{" "}
          <span className="font-black text-gray-900">
            {formatMoney(lineEffectiveMinor)}
          </span>
          {item.minOrderQuantity > 1 && (
            <div className="text-[10px] font-medium text-gray-400">
              Min order: {item.minOrderQuantity} {item.unit}
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Delivery Notice */}
      <div className="flex items-start gap-2 rounded-xl bg-gray-50 p-2.5 text-xs text-gray-700">
        <Truck size={15} className="text-etukas-red shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-semibold text-gray-800">{meta.deliveryLabel}</p>
          {meta.deliverySubtext && (
            <p className="text-[11px] text-gray-500 mt-0.5">{meta.deliverySubtext}</p>
          )}
        </div>
      </div>

      {/* Expandable Category-Specific Quality / Verification Note (omitted for generic items) */}
      {meta.qualityCheck && (
        <div
          className={`rounded-xl border overflow-hidden ${
            meta.qualityCheck.tone === "amber"
              ? "border-amber-200 bg-amber-50/70"
              : meta.qualityCheck.tone === "blue"
              ? "border-blue-100 bg-blue-50/50"
              : "border-gray-200/80 bg-gray-50"
          }`}
        >
          <button
            type="button"
            onClick={() => setIsQualityOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 p-2.5 text-left text-xs min-h-[40px]"
            aria-expanded={isQualityOpen}
          >
            <div className="flex items-center gap-2 min-w-0">
              {meta.qualityCheck.tone === "amber" ? (
                <Info size={15} className="text-amber-700 shrink-0" />
              ) : (
                <Package
                  size={15}
                  className={
                    meta.qualityCheck.tone === "blue"
                      ? "text-blue-700 shrink-0"
                      : "text-gray-600 shrink-0"
                  }
                />
              )}
              <span
                className={`font-semibold truncate ${
                  meta.qualityCheck.tone === "amber"
                    ? "text-amber-950"
                    : "text-gray-800"
                }`}
              >
                {meta.qualityCheck.title}
              </span>
            </div>
            {isQualityOpen ? (
              <ChevronUp size={15} className="text-gray-500 shrink-0" />
            ) : (
              <ChevronDown size={15} className="text-gray-500 shrink-0" />
            )}
          </button>

          {isQualityOpen && (
            <ul className="border-t border-black/5 px-3.5 py-2.5 space-y-1 text-[11px] text-gray-700 list-disc list-inside">
              {meta.qualityCheck.details.map((detail, idx) => (
                <li key={idx} className="leading-relaxed">
                  {detail}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
