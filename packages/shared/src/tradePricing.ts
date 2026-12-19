/**
 * Shared effective pricing formula used across Plumbing & Electricals trade catalogs:
 * COALESCE(custom_price, ROUND(mrp * (1 - COALESCE(default_discount_pct, 0) / 100.0)))
 */
export function computeEffectiveTradePrice(
  mrp: number,
  defaultDiscountPct?: number | null,
  customPrice?: number | null,
  maxDiscountPct = 85
): { effectivePrice: number; discountPct: number; savingsPerUnit: number; isCustomOverride: boolean } {
  const safeMrp = Math.max(0, Number(mrp) || 0);
  if (
    customPrice !== null &&
    customPrice !== undefined &&
    Number.isFinite(Number(customPrice)) &&
    Number(customPrice) >= 0
  ) {
    const eff = Math.round(Number(customPrice));
    const savings = Math.max(0, Math.round(safeMrp - eff));
    const pct = safeMrp > 0 ? Number((((safeMrp - eff) / safeMrp) * 100).toFixed(1)) : 0;
    return {
      effectivePrice: eff,
      discountPct: Math.max(0, pct),
      savingsPerUnit: savings,
      isCustomOverride: true
    };
  }
  const disc = Math.min(maxDiscountPct, Math.max(0, Number(defaultDiscountPct ?? 0) || 0));
  const eff = Math.round(safeMrp * (1 - disc / 100));
  const savings = Math.max(0, Math.round(safeMrp - eff));
  return {
    effectivePrice: eff,
    discountPct: Number(disc.toFixed(1)),
    savingsPerUnit: savings,
    isCustomOverride: false
  };
}

/**
 * Unit measure price matching SQL:
 * ROUND(effective_base_price / NULLIF(pack_size_value, 0))
 */
export function computeUnitMeasurePrice(
  effectiveBasePrice: number,
  packSizeValue?: number | null
): number | null {
  const size = Number(packSizeValue ?? 0);
  if (!Number.isFinite(size) || size <= 0) return null;
  return Math.round(Math.max(0, Number(effectiveBasePrice) || 0) / size);
}
