import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardList,
  Droplets,
  ImagePlus,
  Lock,
  PaintBucket,
  Percent,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  XCircle
} from "lucide-react";
import {
  computeEffectivePaintPrice,
  PAINT_BASE_TYPES,
  PAINT_FINISH_TYPES,
  PAINT_SUBCATEGORIES,
  PAINT_SUBCATEGORY_META,
  PAINT_TIERS,
  SHADE_PRICING_MODES,
  type PaintBaseType,
  type PaintFinishType,
  type PaintMode,
  type PaintShadeConfirmationDto,
  type PaintSubCategory,
  type PaintTier,
  type ShadePricingMode
} from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { queryKeys } from "../../lib/queryKeys";
import { marketplaceApi } from "../../services/api";

type RuleDraft = {
  brandName: string;
  subCategory: PaintSubCategory;
  defaultDiscountPct: number;
  hasTintingMachine: boolean;
  isActive: boolean;
};

type OverrideEdit = {
  customPrice: string;
  isInStock: boolean;
  leadTimeHours: number;
  deliveryAvailable: boolean;
  pickupAvailable: boolean;
};

function ruleKey(brandName: string, subCategory: string) {
  return `${brandName}::${subCategory}`;
}

const SHADE_STATUS_STYLES: Record<PaintShadeConfirmationDto["status"], string> = {
  pending_dealer: "bg-amber-100 text-amber-900",
  quoted_awaiting_buyer: "bg-blue-100 text-blue-900",
  buyer_confirmed_locked: "bg-emerald-100 text-emerald-900",
  mixed_dispatched: "bg-gray-900 text-white",
  rejected: "bg-red-100 text-red-800",
  expired: "bg-gray-100 text-gray-600"
};

const SHADE_STATUS_LABELS: Record<PaintShadeConfirmationDto["status"], string> = {
  pending_dealer: "Needs Tint Quote",
  quoted_awaiting_buyer: "Awaiting Buyer Lock",
  buyer_confirmed_locked: "Locked — Ready to Mix",
  mixed_dispatched: "Mixed & Dispatched",
  rejected: "Rejected",
  expired: "Expired"
};

export type PaintsSellerSubTab = "matrix" | "overrides" | "shades" | "custom" | "quotes";

type CustomPackDraft = {
  id: string;
  variantLabel: string;
  packSizeValue: string;
  packUnit: string;
  mrp: string;
  customPrice: string;
};

type PaintsSellerManagerProps = {
  embeddedInModal?: boolean;
  defaultSubTab?: PaintsSellerSubTab;
};

const WALL_PAINT_PACK_PRESET: CustomPackDraft[] = [
  { id: "wp-1", variantLabel: "1L Can", packSizeValue: "1", packUnit: "L", mrp: "", customPrice: "" },
  { id: "wp-4", variantLabel: "4L Bucket", packSizeValue: "4", packUnit: "L", mrp: "", customPrice: "" },
  { id: "wp-10", variantLabel: "10L Bucket", packSizeValue: "10", packUnit: "L", mrp: "", customPrice: "" },
  { id: "wp-20", variantLabel: "20L Bucket", packSizeValue: "20", packUnit: "L", mrp: "", customPrice: "" }
];

const PUTTY_BAG_PACK_PRESET: CustomPackDraft[] = [
  { id: "pb-20", variantLabel: "20kg Bag", packSizeValue: "20", packUnit: "kg", mrp: "", customPrice: "" },
  { id: "pb-30", variantLabel: "30kg Bag", packSizeValue: "30", packUnit: "kg", mrp: "", customPrice: "" },
  { id: "pb-40", variantLabel: "40kg Bag", packSizeValue: "40", packUnit: "kg", mrp: "", customPrice: "" }
];

export function PaintsSellerManager({
  embeddedInModal = false,
  defaultSubTab = "matrix"
}: PaintsSellerManagerProps = {}) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<PaintsSellerSubTab>(defaultSubTab);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const setupQuery = useQuery({
    queryKey: queryKeys.paints.sellerSetup(),
    queryFn: ({ signal }) => marketplaceApi.sellerPaintSetup({ signal })
  });

  const shadesQuery = useQuery({
    queryKey: queryKeys.paints.sellerShades(),
    queryFn: ({ signal }) => marketplaceApi.sellerPaintShades({ signal }),
    enabled: subTab === "shades"
  });

  const quotesQuery = useQuery({
    queryKey: queryKeys.paints.sellerQuotes(),
    queryFn: ({ signal }) => marketplaceApi.sellerPaintQuotes({ signal }),
    enabled: subTab === "quotes"
  });

  // ── 1. Brand & Tinting Rules ────────────────────────────────────────────────
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, RuleDraft>>({});
  const [matrixSearch, setMatrixSearch] = useState("");

  useEffect(() => {
    const data = setupQuery.data;
    if (!data) return;
    const savedMap = new Map(
      data.rules.map((r) => [ruleKey(r.brandName, r.subCategory), r])
    );
    const next: Record<string, RuleDraft> = {};
    for (const c of data.matrixCombos) {
      const k = ruleKey(c.brandName, c.subCategory);
      const saved = savedMap.get(k);
      next[k] = {
        brandName: c.brandName,
        subCategory: c.subCategory,
        defaultDiscountPct: saved ? saved.defaultDiscountPct : 0,
        hasTintingMachine: saved ? saved.hasTintingMachine : false,
        isActive: saved ? saved.isActive : false
      };
    }
    setRuleDrafts(next);
  }, [setupQuery.data]);

  const saveRulesMutation = useMutation({
    mutationFn: () => marketplaceApi.sellerPaintSaveRules(Object.values(ruleDrafts)),
    onSuccess: () => {
      setNotice({
        type: "ok",
        text: "Saved brand discounts & tinting machine flags. Marketplace prices updated instantly."
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.sellerSetup() });
      void queryClient.invalidateQueries({ queryKey: ["paints"] });
    },
    onError: (err: any) => setNotice({ type: "err", text: err?.message || "Could not save brand rules." })
  });

  // ── 2. 4-Column Pack Price Matrix ───────────────────────────────────────────
  const [familySearch, setFamilySearch] = useState("");
  const [familySubFilter, setFamilySubFilter] = useState<string>("all");
  const [overrideEdits, setOverrideEdits] = useState<Record<string, OverrideEdit>>({});

  const overrideBySkuId = useMemo(() => {
    const map = new Map<string, (typeof setupQuery.data extends undefined ? never : any)>();
    for (const ov of setupQuery.data?.overrides ?? []) map.set(ov.masterSkuId, ov);
    return map;
  }, [setupQuery.data?.overrides]);

  const saveOverridesBatchMutation = useMutation({
    mutationFn: (vars: {
      familyName: string;
      overrides: Array<{
        masterSkuId: string;
        customPrice: number | null;
        isInStock: boolean;
        leadTimeHours: number;
        deliveryAvailable: boolean;
        pickupAvailable: boolean;
      }>;
    }) => marketplaceApi.sellerPaintSaveOverridesBatch(vars.overrides),
    onSuccess: (_res, vars) => {
      setNotice({ type: "ok", text: `Saved pack prices & stock for ${vars.familyName}.` });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.sellerSetup() });
      void queryClient.invalidateQueries({ queryKey: ["paints"] });
    },
    onError: (err: any) => setNotice({ type: "err", text: err?.message || "Could not save pack row." })
  });

  // ── 3. Custom Shade Confirmation Queue ──────────────────────────────────────
  const [tintDrafts, setTintDrafts] = useState<Record<string, string>>({});

  const quoteShadeMutation = useMutation({
    mutationFn: (vars: { id: string; tintChargePerUnit: number }) =>
      marketplaceApi.sellerPaintQuoteShade(vars.id, vars.tintChargePerUnit),
    onSuccess: () => {
      setNotice({
        type: "ok",
        text: "Tinting charge sent to buyer. Do not mix until buyer locks the shade."
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.sellerShades() });
    },
    onError: (err: any) => setNotice({ type: "err", text: err?.message || "Could not send tint quote." })
  });

  const updateShadeStatusMutation = useMutation({
    mutationFn: (vars: { id: string; status: "mixed_dispatched" | "rejected" }) =>
      marketplaceApi.sellerPaintUpdateShadeStatus(vars.id, vars.status),
    onSuccess: (_res, vars) => {
      setNotice({
        type: "ok",
        text:
          vars.status === "mixed_dispatched"
            ? "Shade marked Mixed & Dispatched."
            : "Shade confirmation request rejected."
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.sellerShades() });
    },
    onError: (err: any) => setNotice({ type: "err", text: err?.message || "Could not update shade status." })
  });

  // ── 4. Custom Paint Item (multi-pack + optional photo) ─────────────────────
  const [customMode, setCustomMode] = useState<PaintMode>("finishes");
  const [customSub, setCustomSub] = useState<PaintSubCategory>("interior_paints");
  const [customBrand, setCustomBrand] = useState("");
  const [customSeries, setCustomSeries] = useState("");
  const [customName, setCustomName] = useState("");
  const [customTier, setCustomTier] = useState<PaintTier>("mid");
  const [customFinish, setCustomFinish] = useState<PaintFinishType>("soft_sheen");
  const [customBase, setCustomBase] = useState<PaintBaseType>("water_based");
  const [customShadeMode, setCustomShadeMode] = useState<ShadePricingMode>("fixed_white");
  const [customCoverage, setCustomCoverage] = useState("130");
  const [customWarranty, setCustomWarranty] = useState("5");
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const [customImageError, setCustomImageError] = useState<string | null>(null);
  const [customPacks, setCustomPacks] = useState<CustomPackDraft[]>([
    { id: "pack-1", variantLabel: "4L Bucket", packSizeValue: "4", packUnit: "L", mrp: "", customPrice: "" }
  ]);

  const handleCustomPhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setCustomImageError("Only JPG, PNG, or WebP images are allowed.");
      e.target.value = "";
      return;
    }
    if (file.size > 500 * 1024) {
      setCustomImageError("Image must be under 500 KB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setCustomImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const updateCustomPack = (id: string, patch: Partial<CustomPackDraft>) => {
    setCustomPacks((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addCustomPackRow = () => {
    setCustomPacks((prev) => [
      ...prev,
      {
        id: `pack-${Date.now()}-${prev.length}`,
        variantLabel: "",
        packSizeValue: "1",
        packUnit: customMode === "prep_waterproofing" ? "kg" : "L",
        mrp: "",
        customPrice: ""
      }
    ]);
  };

  const removeCustomPackRow = (id: string) => {
    setCustomPacks((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const createCustomMutation = useMutation({
    mutationFn: () => {
      const validSkus = customPacks
        .map((p) => ({
          variantLabel: p.variantLabel.trim() || `${p.packSizeValue}${p.packUnit}`,
          packSizeValue: Number(p.packSizeValue || 0),
          packUnit: p.packUnit.trim() || "L",
          mrp: Number(p.mrp || 0),
          customPrice: p.customPrice.trim() ? Number(p.customPrice) : null,
          leadTimeHours: 0
        }))
        .filter((s) => s.packSizeValue > 0 && s.mrp > 0);

      if (validSkus.length === 0) {
        throw new Error("Add at least one pack size with a valid MRP (₹).");
      }

      return marketplaceApi.sellerPaintCreateCustomFamily({
        mode: customMode,
        subCategory: customSub,
        brandName: customBrand.trim(),
        seriesName: customSeries.trim() || undefined,
        tier: customTier,
        finishType: customFinish,
        baseType: customBase,
        shadePricingMode: customShadeMode,
        coverageSqftPerUnit: customCoverage ? Number(customCoverage) : null,
        recommendedCoats: 2,
        warrantyYears: customWarranty ? Number(customWarranty) : null,
        isSealedFactoryPack: true,
        name: customName.trim(),
        imageUrl: customImageUrl,
        skus: validSkus
      });
    },
    onSuccess: () => {
      setNotice({ type: "ok", text: "Paint/putty product published! It is now live on the Customer Marketplace." });
      setCustomBrand("");
      setCustomSeries("");
      setCustomName("");
      setCustomImageUrl(null);
      setCustomImageError(null);
      setCustomPacks([
        { id: `pack-${Date.now()}`, variantLabel: "4L Bucket", packSizeValue: "4", packUnit: "L", mrp: "", customPrice: "" }
      ]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.sellerSetup() });
      void queryClient.invalidateQueries({ queryKey: ["paints"] });
    },
    onError: (err: any) => setNotice({ type: "err", text: err?.message || "Failed to publish custom item." })
  });

  // ── 5. Painter's List Quote Responses ───────────────────────────────────────
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, { amount: string; eta: string; notes: string }>
  >({});

  const respondQuoteMutation = useMutation({
    mutationFn: (vars: { requestId: string; totalQuoteAmount: number; deliveryEta: string; partnerNotes?: string }) =>
      marketplaceApi.sellerPaintRespondQuote(vars.requestId, {
        totalQuoteAmount: vars.totalQuoteAmount,
        deliveryEta: vars.deliveryEta,
        partnerNotes: vars.partnerNotes
      }),
    onSuccess: () => {
      setNotice({ type: "ok", text: "Painter's list quote sent to buyer!" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.paints.sellerQuotes() });
    },
    onError: (err: any) => setNotice({ type: "err", text: err?.message || "Failed to send quote." })
  });

  const filteredCombos = useMemo(() => {
    const combos = setupQuery.data?.matrixCombos ?? [];
    const q = matrixSearch.trim().toLowerCase();
    if (!q) return combos;
    return combos.filter((c) => `${c.brandName} ${c.subCategory} ${c.mode}`.toLowerCase().includes(q));
  }, [setupQuery.data?.matrixCombos, matrixSearch]);

  const filteredFamilies = useMemo(() => {
    const families = setupQuery.data?.masterFamilies ?? [];
    const q = familySearch.trim().toLowerCase();
    return families
      .filter((f) => familySubFilter === "all" || f.subCategory === familySubFilter)
      .filter((f) => !q || `${f.brandName} ${f.name} ${f.seriesName ?? ""}`.toLowerCase().includes(q))
      .slice(0, 30);
  }, [setupQuery.data?.masterFamilies, familySearch, familySubFilter]);

  function getSkuEdit(skuId: string): OverrideEdit {
    if (overrideEdits[skuId]) return overrideEdits[skuId];
    const existing = overrideBySkuId.get(skuId);
    return {
      customPrice: existing?.customPrice != null ? String(existing.customPrice) : "",
      isInStock: existing ? Boolean(existing.isInStock) : true,
      leadTimeHours: existing ? Number(existing.leadTimeHours ?? 0) : 0,
      deliveryAvailable: existing ? Boolean(existing.deliveryAvailable) : true,
      pickupAvailable: existing ? Boolean(existing.pickupAvailable) : true
    };
  }

  return (
    <section
      className={
        embeddedInModal
          ? "space-y-4"
          : "rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6"
      }
    >
      {!embeddedInModal && (
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-etukas-red">
              <PaintBucket size={20} />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-gray-900 sm:text-lg">
                Paints, Putty & Waterproofing Studio
              </h3>
              <p className="text-xs text-gray-500">
                Manage brand % discounts (up to 75%), tinting machines, 4-column pack prices & custom shade quotes.
              </p>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`mt-4 flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-bold">
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {([
          { id: "matrix", label: "Brand & Tinting Rules", icon: Percent },
          { id: "overrides", label: "Pack Price Matrix", icon: Sparkles },
          { id: "shades", label: "Custom Shade Queue", icon: Droplets },
          { id: "custom", label: "Add Custom Item", icon: Plus },
          { id: "quotes", label: "Painter's Quotes", icon: ClipboardList }
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              subTab === id
                ? "bg-etukas-black text-white shadow-xs"
                : "border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* ── Tab 1: Brand & Tinting Rules ── */}
      {subTab === "matrix" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative max-w-sm flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={matrixSearch}
                onChange={(e) => setMatrixSearch(e.target.value)}
                placeholder="Filter brand or category (e.g. Asian Paints, Dr. Fixit)..."
                className="min-h-[44px] w-full rounded-xl border border-gray-300 py-2 pl-8 pr-3 text-xs"
              />
            </div>
            <Button
              type="button"
              disabled={saveRulesMutation.isPending || setupQuery.isLoading}
              onClick={() => saveRulesMutation.mutate()}
              className="min-h-[44px] text-xs"
            >
              <Save size={14} /> {saveRulesMutation.isPending ? "Saving..." : "Save All Brand Rules"}
            </Button>
          </div>

          {setupQuery.isLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading paint & putty master matrix...</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2.5">Active</th>
                    <th className="px-3 py-2.5">Brand</th>
                    <th className="px-3 py-2.5">Sub-Category</th>
                    <th className="px-3 py-2.5">Tinting Machine</th>
                    <th className="px-3 py-2.5">Discount % Off MRP</th>
                    <th className="px-3 py-2.5">Sample Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredCombos.map((c) => {
                    const k = ruleKey(c.brandName, c.subCategory);
                    const draft = ruleDrafts[k] ?? {
                      brandName: c.brandName,
                      subCategory: c.subCategory,
                      defaultDiscountPct: 0,
                      hasTintingMachine: false,
                      isActive: false
                    };
                    const sample = computeEffectivePaintPrice(c.sampleMrp, null, draft.defaultDiscountPct);
                    return (
                      <tr key={k} className={draft.isActive ? "bg-rose-50/30" : ""}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={draft.isActive}
                            onChange={(e) =>
                              setRuleDrafts((p) => ({ ...p, [k]: { ...draft, isActive: e.target.checked } }))
                            }
                            className="h-5 w-5 accent-etukas-red"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-bold text-gray-900">{c.brandName}</td>
                        <td className="px-3 py-2.5">
                          <span className="font-semibold text-gray-800">
                            {PAINT_SUBCATEGORY_META.find((m) => m.id === c.subCategory)?.shortLabel ?? c.subCategory}
                          </span>
                          <span className="block text-[10px] text-gray-500">
                            {c.familyCount} lines • {c.skuCount} packs
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          {c.isTintable ? (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-gray-800">
                              <input
                                type="checkbox"
                                checked={draft.hasTintingMachine}
                                onChange={(e) =>
                                  setRuleDrafts((p) => ({
                                    ...p,
                                    [k]: { ...draft, hasTintingMachine: e.target.checked }
                                  }))
                                }
                                className="h-4 w-4 accent-etukas-red"
                              />
                              <span className={draft.hasTintingMachine ? "text-emerald-700 font-bold" : "text-gray-500"}>
                                {draft.hasTintingMachine ? "Color Bank Ready" : "Base White Only"}
                              </span>
                            </label>
                          ) : (
                            <span className="text-[10px] text-gray-400">N/A (Fixed pack)</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={75}
                              step="0.5"
                              value={draft.defaultDiscountPct}
                              onChange={(e) =>
                                setRuleDrafts((p) => ({
                                  ...p,
                                  [k]: {
                                    ...draft,
                                    defaultDiscountPct: Math.min(75, Math.max(0, Number(e.target.value || 0)))
                                  }
                                }))
                              }
                              className="w-20 rounded-lg border border-gray-300 px-2 py-1.5 text-right font-bold tabular-nums"
                            />
                            <span className="font-bold text-gray-500">%</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          <span className="font-black text-gray-900">₹{sample.effectiveBasePrice}</span>
                          {draft.defaultDiscountPct > 0 && (
                            <span className="ml-1 text-[10px] text-gray-400 line-through">₹{c.sampleMrp}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: 4-Column Pack Price Matrix ── */}
      {subTab === "overrides" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={familySearch}
                onChange={(e) => setFamilySearch(e.target.value)}
                placeholder="Search line (e.g. Tractor Shyne, WallCare, Raincoat)..."
                className="min-h-[44px] w-full rounded-xl border border-gray-300 py-2 pl-8 pr-3 text-xs"
              />
            </div>
            <select
              value={familySubFilter}
              onChange={(e) => setFamilySubFilter(e.target.value)}
              className="min-h-[44px] rounded-xl border border-gray-300 bg-white px-3 text-xs font-semibold"
            >
              <option value="all">All Sub-Categories</option>
              {PAINT_SUBCATEGORY_META.map((m) => (
                <option key={m.id} value={m.id}>{m.shortLabel}</option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {filteredFamilies.map((f) => {
              const rule = ruleDrafts[ruleKey(f.brandName, f.subCategory)];
              return (
                <div key={f.id} className="rounded-xl border border-gray-200 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
                    <div>
                      <p className="text-sm font-extrabold text-gray-900">
                        {f.brandName} — {f.name}
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {PAINT_SUBCATEGORY_META.find((m) => m.id === f.subCategory)?.shortLabel ?? f.subCategory}
                        {" • "}Rule discount: {rule?.defaultDiscountPct ?? 0}%
                        {f.shadePricingMode === "one_price" && (
                          <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                            Any Color One Price
                          </span>
                        )}
                      </p>
                    </div>
                    <Button
                      type="button"
                      disabled={saveOverridesBatchMutation.isPending}
                      onClick={() =>
                        saveOverridesBatchMutation.mutate({
                          familyName: f.name,
                          overrides: f.skus.map((sku) => {
                            const ed = getSkuEdit(sku.id);
                            return {
                              masterSkuId: sku.id,
                              customPrice: ed.customPrice.trim() ? Number(ed.customPrice) : null,
                              isInStock: ed.isInStock,
                              leadTimeHours: ed.leadTimeHours,
                              deliveryAvailable: ed.deliveryAvailable,
                              pickupAvailable: ed.pickupAvailable
                            };
                          })
                        })
                      }
                      className="min-h-[40px] text-xs"
                    >
                      <Save size={13} /> Save Pack Row
                    </Button>
                  </div>

                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {f.skus.map((sku) => {
                      const ed = getSkuEdit(sku.id);
                      const eff = computeEffectivePaintPrice(
                        sku.mrp,
                        sku.packSizeValue,
                        rule?.defaultDiscountPct ?? 0,
                        ed.customPrice.trim() ? Number(ed.customPrice) : null
                      );
                      return (
                        <div key={sku.id} className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5 text-xs">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-extrabold text-gray-900">{sku.variantLabel}</span>
                            <span className="text-[10px] text-gray-500 tabular-nums">MRP ₹{sku.mrp}</span>
                          </div>
                          <input
                            type="number"
                            min={0}
                            placeholder={`Net ₹ (auto ${eff.effectiveBasePrice})`}
                            value={ed.customPrice}
                            onChange={(e) =>
                              setOverrideEdits((p) => ({
                                ...p,
                                [sku.id]: { ...ed, customPrice: e.target.value }
                              }))
                            }
                            className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                          />
                          <p className="mt-1 text-[10px] font-semibold text-gray-600 tabular-nums">
                            ₹{eff.effectiveBasePrice}
                            {eff.pricePerUnitMeasure != null ? ` • ₹${eff.pricePerUnitMeasure}/${sku.packUnit}` : ""}
                          </p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-700">
                              <input
                                type="checkbox"
                                checked={ed.isInStock}
                                onChange={(e) =>
                                  setOverrideEdits((p) => ({
                                    ...p,
                                    [sku.id]: { ...ed, isInStock: e.target.checked }
                                  }))
                                }
                                className="h-4 w-4 accent-etukas-red"
                              />
                              In Stock
                            </label>
                            <select
                              value={ed.leadTimeHours}
                              onChange={(e) =>
                                setOverrideEdits((p) => ({
                                  ...p,
                                  [sku.id]: { ...ed, leadTimeHours: Number(e.target.value) }
                                }))
                              }
                              className="rounded border border-gray-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold"
                            >
                              <option value={0}>0h</option>
                              <option value={24}>24h</option>
                              <option value={48}>48h</option>
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {!filteredFamilies.length && !setupQuery.isLoading && (
              <p className="py-8 text-center text-xs text-gray-500">No paint lines match your search.</p>
            )}
          </div>
        </div>
      )}

      {/* ── Tab 3: Custom Shade Confirmation Queue ── */}
      {subTab === "shades" && (
        <div className="mt-5 space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
            <strong>Dealer Protection Rule:</strong> Enter the colorant charge from your tinting software. Never mix a custom shade until status changes to <strong>Locked — Ready to Mix</strong> (buyer non-returnable ack verified).
          </div>
          {shadesQuery.isLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading custom shade requests...</p>
          ) : !shadesQuery.data?.length ? (
            <p className="py-8 text-center text-xs text-gray-500">No custom shade confirmation requests yet.</p>
          ) : (
            shadesQuery.data.map((sh) => {
              const tintVal = tintDrafts[sh.id] ?? (sh.tintChargePerUnit != null ? String(sh.tintChargePerUnit) : "");
              return (
                <div key={sh.id} className="rounded-xl border border-gray-200 p-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-gray-900">
                        {sh.brandName} — {sh.familyName} ({sh.variantLabel})
                      </p>
                      <p className="mt-0.5 text-gray-600">
                        Buyer: <strong>{sh.customerName || "Customer"}</strong> • Qty: <strong>{sh.quantity}</strong> • Shade:{" "}
                        <span className="rounded bg-gray-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                          {sh.shadeCode}
                        </span>
                        {sh.shadeName ? ` (${sh.shadeName})` : ""} • Tier: <span className="capitalize">{sh.shadeTier}</span>
                      </p>
                      <p className="mt-1 tabular-nums text-gray-700">
                        Base ₹{Math.round(sh.baseUnitPrice).toLocaleString("en-IN")}/unit
                        {sh.tintChargePerUnit != null && ` + Tint ₹${Math.round(sh.tintChargePerUnit).toLocaleString("en-IN")}/unit`}
                        {sh.finalTotalAmount != null && (
                          <strong className="ml-1.5 text-gray-900">
                            = Total ₹{Math.round(sh.finalTotalAmount).toLocaleString("en-IN")}
                          </strong>
                        )}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${SHADE_STATUS_STYLES[sh.status]}`}>
                      {sh.status === "buyer_confirmed_locked" && <Lock size={11} />}
                      {SHADE_STATUS_LABELS[sh.status]}
                    </span>
                  </div>

                  {sh.status === "pending_dealer" && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                      <input
                        type="number"
                        min={0}
                        placeholder="Tint charge ₹ per unit"
                        value={tintVal}
                        onChange={(e) => setTintDrafts((p) => ({ ...p, [sh.id]: e.target.value }))}
                        className="min-h-[44px] w-48 rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={tintVal === "" || Number(tintVal) < 0 || quoteShadeMutation.isPending}
                        onClick={() =>
                          quoteShadeMutation.mutate({ id: sh.id, tintChargePerUnit: Number(tintVal) })
                        }
                        className="min-h-[44px] rounded-lg bg-etukas-red px-4 text-xs font-bold text-white disabled:opacity-50"
                      >
                        Send Tint Quote
                      </button>
                      <button
                        type="button"
                        disabled={updateShadeStatusMutation.isPending}
                        onClick={() => updateShadeStatusMutation.mutate({ id: sh.id, status: "rejected" })}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-bold text-red-700"
                      >
                        <XCircle size={13} /> Reject
                      </button>
                    </div>
                  )}

                  {sh.status === "buyer_confirmed_locked" && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                        <CheckCircle2 size={13} /> Buyer accepted non-returnable policy. Safe to tint & pack.
                      </span>
                      <button
                        type="button"
                        disabled={updateShadeStatusMutation.isPending}
                        onClick={() =>
                          updateShadeStatusMutation.mutate({ id: sh.id, status: "mixed_dispatched" })
                        }
                        className="min-h-[44px] rounded-lg bg-gray-900 px-4 text-xs font-bold text-white"
                      >
                        Mark Mixed & Dispatched
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── Tab 4: Add Custom Paint Item (multi-pack + photo) ── */}
      {subTab === "custom" && (
        <form
          className="mt-5 space-y-4 rounded-xl border border-gray-200 bg-gray-50 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            createCustomMutation.mutate();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-gray-700">
              Shopping Mode
              <select
                value={customMode}
                onChange={(e) => setCustomMode(e.target.value as PaintMode)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold"
              >
                <option value="finishes">Wall Colors &amp; Finishes</option>
                <option value="prep_waterproofing">Putty, Primer &amp; Waterproofing</option>
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">
              Sub-Category
              <select
                value={customSub}
                onChange={(e) => setCustomSub(e.target.value as PaintSubCategory)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold"
              >
                {PAINT_SUBCATEGORIES.map((s) => (
                  <option key={s} value={s}>
                    {PAINT_SUBCATEGORY_META.find((m) => m.id === s)?.label ?? s}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">
              Brand Name
              <input required value={customBrand} onChange={(e) => setCustomBrand(e.target.value)} placeholder="e.g. Asian Paints, Berger, Birla White" className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs" />
            </label>
            <label className="text-xs font-bold text-gray-700">
              Series Name (Optional)
              <input value={customSeries} onChange={(e) => setCustomSeries(e.target.value)} placeholder="e.g. Tractor Shyne, WallCare" className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs" />
            </label>
            <label className="text-xs font-bold text-gray-700 sm:col-span-2">
              Product Name
              <input required value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Asian Paints Tractor Shyne Emulsion" className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs" />
            </label>
            <label className="text-xs font-bold text-gray-700">
              Tier
              <select value={customTier} onChange={(e) => setCustomTier(e.target.value as PaintTier)} className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs capitalize">
                {PAINT_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">
              Finish Type
              <select value={customFinish} onChange={(e) => setCustomFinish(e.target.value as PaintFinishType)} className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs capitalize">
                {PAINT_FINISH_TYPES.map((f) => <option key={f} value={f}>{f.replace("_", " ")}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">
              Base Type
              <select value={customBase} onChange={(e) => setCustomBase(e.target.value as PaintBaseType)} className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs capitalize">
                {PAINT_BASE_TYPES.map((b) => <option key={b} value={b}>{b.replace("_", " ")}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">
              Shade Pricing Mode
              <select value={customShadeMode} onChange={(e) => setCustomShadeMode(e.target.value as ShadePricingMode)} className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs">
                {SHADE_PRICING_MODES.map((m) => <option key={m} value={m}>{m.replace(/_/g, " ")}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700">
              Coverage (sq.ft/unit, 2 coats)
              <input type="number" min={0} value={customCoverage} onChange={(e) => setCustomCoverage(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs tabular-nums" />
            </label>
            <label className="text-xs font-bold text-gray-700">
              Warranty (Years)
              <input type="number" min={0} max={25} value={customWarranty} onChange={(e) => setCustomWarranty(e.target.value)} className="mt-1 min-h-[44px] w-full rounded-lg border border-gray-300 bg-white px-3 text-xs tabular-nums" />
            </label>
          </div>

          {/* Optional Product Photo */}
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {customImageUrl ? (
                  <img src={customImageUrl} alt="Paint preview" className="h-14 w-14 rounded-lg border border-gray-200 object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-gray-100 text-gray-400">
                    <ImagePlus size={20} />
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-gray-800">Product Photo (Optional)</p>
                  <p className="text-[11px] text-gray-500">JPG, PNG, or WebP under 500 KB</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-gray-50 px-3 py-1.5 text-xs font-bold text-gray-800 hover:bg-gray-100">
                  <ImagePlus size={13} />
                  <span>{customImageUrl ? "Change" : "Upload"}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={handleCustomPhotoSelect} />
                </label>
                {customImageUrl && (
                  <button
                    type="button"
                    onClick={() => setCustomImageUrl(null)}
                    className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {customImageError && (
              <p className="mt-2 text-[11px] font-semibold text-red-600">{customImageError}</p>
            )}
          </div>

          {/* Multi-Pack Size & Pricing Rows */}
          <div className="space-y-2.5 rounded-xl border border-gray-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-gray-700">
                Pack Sizes &amp; Your Prices
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCustomPacks(WALL_PAINT_PACK_PRESET.map((p) => ({ ...p, id: `${p.id}-${Date.now()}` })))}
                  className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-900 hover:bg-purple-100"
                >
                  Wall Paint Packs (1L, 4L, 10L, 20L)
                </button>
                <button
                  type="button"
                  onClick={() => setCustomPacks(PUTTY_BAG_PACK_PRESET.map((p) => ({ ...p, id: `${p.id}-${Date.now()}` })))}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-900 hover:bg-blue-100"
                >
                  Putty Bags (20kg, 30kg, 40kg)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {customPacks.map((pack) => (
                <div key={pack.id} className="grid gap-2 rounded-lg border border-gray-100 bg-gray-50 p-2.5 sm:grid-cols-[1.4fr_80px_80px_1fr_1fr_auto] sm:items-end">
                  <label className="text-[11px] font-bold text-gray-600">
                    Label
                    <input
                      required
                      value={pack.variantLabel}
                      onChange={(e) => updateCustomPack(pack.id, { variantLabel: e.target.value })}
                      placeholder="e.g. 4L Bucket"
                      className="mt-0.5 min-h-[38px] w-full rounded-lg border border-gray-300 bg-white px-2.5 text-xs"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-gray-600">
                    Size
                    <input
                      type="number"
                      required
                      step="0.1"
                      min={0.1}
                      value={pack.packSizeValue}
                      onChange={(e) => updateCustomPack(pack.id, { packSizeValue: e.target.value })}
                      className="mt-0.5 min-h-[38px] w-full rounded-lg border border-gray-300 bg-white px-2 text-xs tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-gray-600">
                    Unit
                    <select
                      value={pack.packUnit}
                      onChange={(e) => updateCustomPack(pack.id, { packUnit: e.target.value })}
                      className="mt-0.5 min-h-[38px] w-full rounded-lg border border-gray-300 bg-white px-2 text-xs"
                    >
                      <option value="L">L</option>
                      <option value="kg">kg</option>
                      <option value="ml">ml</option>
                      <option value="Piece">Piece</option>
                      <option value="Set">Set</option>
                    </select>
                  </label>
                  <label className="text-[11px] font-bold text-gray-600">
                    MRP (₹)
                    <input
                      type="number"
                      required
                      min={1}
                      value={pack.mrp}
                      onChange={(e) => updateCustomPack(pack.id, { mrp: e.target.value })}
                      placeholder="e.g. 1450"
                      className="mt-0.5 min-h-[38px] w-full rounded-lg border border-gray-300 bg-white px-2.5 text-xs tabular-nums"
                    />
                  </label>
                  <label className="text-[11px] font-bold text-gray-600">
                    Selling Price (₹)
                    <input
                      type="number"
                      min={0}
                      value={pack.customPrice}
                      onChange={(e) => updateCustomPack(pack.id, { customPrice: e.target.value })}
                      placeholder="Optional (defaults to MRP)"
                      className="mt-0.5 min-h-[38px] w-full rounded-lg border border-gray-300 bg-white px-2.5 text-xs tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={customPacks.length <= 1}
                    onClick={() => removeCustomPackRow(pack.id)}
                    aria-label="Remove pack row"
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addCustomPackRow}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-dashed border-etukas-red/50 bg-etukas-pink/40 px-3 py-1.5 text-xs font-bold text-etukas-red hover:bg-etukas-pink"
            >
              <Plus size={13} /> Add Pack Size
            </button>
          </div>

          <div>
            <Button type="submit" disabled={createCustomMutation.isPending} className="min-h-[44px] text-xs">
              {createCustomMutation.isPending ? "Publishing..." : "Publish Paint Product"}
            </Button>
          </div>
        </form>
      )}

      {/* ── Tab 5: Painter's List Quote Inbox ── */}
      {subTab === "quotes" && (
        <div className="mt-5 space-y-3">
          {quotesQuery.isLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading Painter's List requests...</p>
          ) : !quotesQuery.data?.length ? (
            <p className="py-8 text-center text-xs text-gray-500">No open Painter's List requests right now.</p>
          ) : (
            quotesQuery.data.map((req) => {
              const myResp = req.responses[0];
              const draft = quoteDrafts[req.id] ?? {
                amount: myResp ? String(myResp.totalQuoteAmount) : "",
                eta: myResp?.deliveryEta ?? "Same / Next Day",
                notes: myResp?.partnerNotes ?? ""
              };
              return (
                <div key={req.id} className="rounded-xl border border-gray-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <a href={req.imageUrl} target="_blank" rel="noreferrer">
                        <img src={req.imageUrl} alt="Painter list" className="h-20 w-20 rounded-lg border object-cover" />
                      </a>
                      <div>
                        <p className="text-sm font-extrabold text-gray-900">
                          {req.customerName || "Buyer"} • {req.locationText}
                        </p>
                        {req.distanceKm != null && (
                          <p className="text-[11px] font-semibold text-emerald-700">{req.distanceKm} km away</p>
                        )}
                        {req.notes && <p className="mt-1 text-xs text-gray-600">{req.notes}</p>}
                      </div>
                    </div>
                    {myResp && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        <CheckCircle2 size={11} /> Quoted ₹{Math.round(myResp.totalQuoteAmount).toLocaleString("en-IN")}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 grid gap-2 border-t border-gray-100 pt-3 sm:grid-cols-[140px_160px_1fr_auto]">
                    <input
                      type="number"
                      min={1}
                      placeholder="Total Quote ₹"
                      value={draft.amount}
                      onChange={(e) => setQuoteDrafts((p) => ({ ...p, [req.id]: { ...draft, amount: e.target.value } }))}
                      className="min-h-[44px] rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      placeholder="ETA"
                      value={draft.eta}
                      onChange={(e) => setQuoteDrafts((p) => ({ ...p, [req.id]: { ...draft, eta: e.target.value } }))}
                      className="min-h-[44px] rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Notes (brand/base/tinting)"
                      value={draft.notes}
                      onChange={(e) => setQuoteDrafts((p) => ({ ...p, [req.id]: { ...draft, notes: e.target.value } }))}
                      className="min-h-[44px] rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!draft.amount || Number(draft.amount) <= 0 || respondQuoteMutation.isPending}
                      onClick={() =>
                        respondQuoteMutation.mutate({
                          requestId: req.id,
                          totalQuoteAmount: Number(draft.amount),
                          deliveryEta: draft.eta || "Same / Next Day",
                          partnerNotes: draft.notes || undefined
                        })
                      }
                      className="min-h-[44px] rounded-lg bg-etukas-red px-4 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {myResp ? "Update Quote" : "Send Quote"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
