import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ClipboardList,
  Percent,
  Plus,
  Save,
  Search,
  Sparkles,
  Wrench
} from "lucide-react";
import {
  computeEffectivePlumbingPrice,
  PLUMBING_SUBCATEGORIES,
  PLUMBING_SUBCATEGORY_META,
  PLUMBING_SYSTEM_TYPES,
  type PlumbingMode,
  type PlumbingSizeTier,
  type PlumbingSubCategory,
  type PlumbingSystemType
} from "@etukas/shared";
import { Button } from "../../components/ui/Button";
import { queryKeys } from "../../lib/queryKeys";
import { marketplaceApi } from "../../services/api";

type RuleDraft = {
  brandName: string;
  subCategory: PlumbingSubCategory;
  systemType: PlumbingSystemType;
  defaultDiscountPct: number;
  activeSizeTier: PlumbingSizeTier;
  isActive: boolean;
};

function comboKey(b: string, s: string, sys: string) {
  return `${b}::${s}::${sys}`;
}

export function PlumbingSellerManager() {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<"matrix" | "overrides" | "custom" | "quotes">("matrix");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const setupQuery = useQuery({
    queryKey: queryKeys.plumbing.sellerSetup(),
    queryFn: ({ signal }) => marketplaceApi.sellerPlumbingSetup({ signal })
  });

  const quotesQuery = useQuery({
    queryKey: queryKeys.plumbing.sellerQuotes(),
    queryFn: ({ signal }) => marketplaceApi.sellerPlumbingQuotes({ signal }),
    enabled: subTab === "quotes"
  });

  // ── 1. Brand Discount Matrix ───────────────────────────────────────────────
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, RuleDraft>>({});
  const [matrixSearch, setMatrixSearch] = useState("");

  useEffect(() => {
    const data = setupQuery.data;
    if (!data) return;
    const savedMap = new Map(
      data.rules.map((r) => [comboKey(r.brandName, r.subCategory, r.systemType), r])
    );
    const next: Record<string, RuleDraft> = {};
    for (const c of data.matrixCombos) {
      const k = comboKey(c.brandName, c.subCategory, c.systemType);
      const saved = savedMap.get(k);
      next[k] = {
        brandName: c.brandName,
        subCategory: c.subCategory,
        systemType: c.systemType,
        defaultDiscountPct: saved ? saved.defaultDiscountPct : 0,
        activeSizeTier: saved ? saved.activeSizeTier : "residential",
        isActive: saved ? saved.isActive : false
      };
    }
    setRuleDrafts(next);
  }, [setupQuery.data]);

  const saveRulesMutation = useMutation({
    mutationFn: () => {
      const activeOrChanged = Object.values(ruleDrafts);
      return marketplaceApi.sellerPlumbingSaveRules(activeOrChanged);
    },
    onSuccess: () => {
      setNotice({ type: "ok", text: "Saved brand discount rules. Customer prices updated instantly." });
      void queryClient.invalidateQueries({ queryKey: queryKeys.plumbing.sellerSetup() });
      void queryClient.invalidateQueries({ queryKey: ["plumbing"] });
    },
    onError: (err: any) => {
      setNotice({ type: "err", text: err?.message || "Could not save rules." });
    }
  });

  // ── 2. SKU Overrides ───────────────────────────────────────────────────────
  const [skuSearch, setSkuSearch] = useState("");
  const [overrideEdits, setOverrideEdits] = useState<
    Record<
      string,
      {
        customPrice: string;
        isInStock: boolean;
        leadTimeHours: number;
        deliveryAvailable: boolean;
        pickupAvailable: boolean;
      }
    >
  >({});

  const overrideBySkuId = useMemo(() => {
    const map = new Map<string, any>();
    for (const ov of setupQuery.data?.overrides ?? []) {
      map.set(ov.masterSkuId, ov);
    }
    return map;
  }, [setupQuery.data?.overrides]);

  const saveOverrideMutation = useMutation({
    mutationFn: (vars: {
      masterSkuId: string;
      customPrice: number | null;
      isInStock: boolean;
      leadTimeHours: number;
      deliveryAvailable: boolean;
      pickupAvailable: boolean;
    }) =>
      marketplaceApi.sellerPlumbingSaveSkuOverride(vars.masterSkuId, {
        customPrice: vars.customPrice,
        isInStock: vars.isInStock,
        leadTimeHours: vars.leadTimeHours,
        deliveryAvailable: vars.deliveryAvailable,
        pickupAvailable: vars.pickupAvailable
      }),
    onSuccess: () => {
      setNotice({ type: "ok", text: "SKU override saved." });
      void queryClient.invalidateQueries({ queryKey: queryKeys.plumbing.sellerSetup() });
    },
    onError: (err: any) => {
      setNotice({ type: "err", text: err?.message || "Could not save SKU override." });
    }
  });

  // ── 3. Custom Showroom Item ────────────────────────────────────────────────
  const [customMode, setCustomMode] = useState<PlumbingMode>("bathware");
  const [customSub, setCustomSub] = useState<PlumbingSubCategory>("sanitaryware");
  const [customBrand, setCustomBrand] = useState("");
  const [customSystem, setCustomSystem] = useState<PlumbingSystemType>("NA");
  const [customName, setCustomName] = useState("");
  const [customSeries, setCustomSeries] = useState("");
  const [customFinish, setCustomFinish] = useState("Chrome");
  const [customVariantLabel, setCustomVariantLabel] = useState("Standard Set");
  const [customMrp, setCustomMrp] = useState("4500");
  const [customOfferPrice, setCustomOfferPrice] = useState("");
  const [customLeadHours, setCustomLeadHours] = useState("0");

  const createCustomMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.sellerPlumbingCreateCustomFamily({
        mode: customMode,
        subCategory: customSub,
        brandName: customBrand.trim(),
        systemType: customSystem,
        name: customName.trim(),
        collectionSeries: customSeries.trim() || undefined,
        specsJson: { finish: customFinish },
        skus: [
          {
            variantLabel: customVariantLabel.trim() || "Standard Set",
            unitLabel: "Set",
            mrp: Number(customMrp),
            customPrice: customOfferPrice ? Number(customOfferPrice) : null,
            leadTimeHours: Number(customLeadHours || 0),
            isResidentialStandard: true
          }
        ]
      }),
    onSuccess: () => {
      setNotice({ type: "ok", text: "Custom showroom item added to your plumbing catalog!" });
      setCustomBrand("");
      setCustomName("");
      setCustomSeries("");
      setCustomOfferPrice("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.plumbing.sellerSetup() });
    },
    onError: (err: any) => {
      setNotice({ type: "err", text: err?.message || "Failed to add custom item." });
    }
  });

  // ── 4. Plumber's Slip Quote Response ───────────────────────────────────────
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, { amount: string; eta: string; notes: string }>
  >({});

  const respondQuoteMutation = useMutation({
    mutationFn: (vars: { requestId: string; totalQuoteAmount: number; deliveryEta: string; partnerNotes?: string }) =>
      marketplaceApi.sellerPlumbingRespondQuote(vars.requestId, {
        totalQuoteAmount: vars.totalQuoteAmount,
        deliveryEta: vars.deliveryEta,
        partnerNotes: vars.partnerNotes
      }),
    onSuccess: () => {
      setNotice({ type: "ok", text: "Quote sent to customer!" });
      void queryClient.invalidateQueries({ queryKey: queryKeys.plumbing.sellerQuotes() });
    },
    onError: (err: any) => {
      setNotice({ type: "err", text: err?.message || "Failed to submit quote." });
    }
  });

  const filteredCombos = useMemo(() => {
    const combos = setupQuery.data?.matrixCombos ?? [];
    const q = matrixSearch.trim().toLowerCase();
    if (!q) return combos;
    return combos.filter((c) =>
      `${c.brandName} ${c.subCategory} ${c.systemType} ${c.mode}`.toLowerCase().includes(q)
    );
  }, [setupQuery.data?.matrixCombos, matrixSearch]);

  const flatSkus = useMemo(() => {
    const families = setupQuery.data?.masterFamilies ?? [];
    const q = skuSearch.trim().toLowerCase();
    const rows: Array<{
      familyName: string;
      brandName: string;
      subCategory: PlumbingSubCategory;
      systemType: PlumbingSystemType;
      sku: (typeof families)[number]["skus"][number];
    }> = [];
    for (const f of families) {
      for (const s of f.skus) {
        if (q && !`${f.brandName} ${f.name} ${s.variantLabel} ${s.skuCode}`.toLowerCase().includes(q)) {
          continue;
        }
        rows.push({
          familyName: f.name,
          brandName: f.brandName,
          subCategory: f.subCategory,
          systemType: f.systemType,
          sku: s
        });
      }
    }
    return rows.slice(0, 40);
  }, [setupQuery.data?.masterFamilies, skuSearch]);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-col justify-between gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-etukas-pink text-etukas-red">
            <Wrench size={20} />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-gray-900 sm:text-lg">
              Plumbing & Bathware Partner Studio
            </h3>
            <p className="text-xs text-gray-500">
              Set blanket % off MRP once — auto-calculates across every pipe, fitting, tank & bathware size.
            </p>
          </div>
        </div>
      </div>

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

      {/* Sub-tabs */}
      <div className="mt-4 flex flex-wrap gap-2">
        {([
          { id: "matrix", label: "Brand Discount Matrix", icon: Percent },
          { id: "overrides", label: "SKU Overrides & Stock", icon: Sparkles },
          { id: "custom", label: "Add Custom Item", icon: Plus },
          { id: "quotes", label: "Plumber's Slip Quotes", icon: ClipboardList }
        ] as const).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              subTab === id
                ? "bg-etukas-black text-white shadow-xs"
                : "border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100"
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {/* 1. Discount Matrix */}
      {subTab === "matrix" && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={matrixSearch}
                onChange={(e) => setMatrixSearch(e.target.value)}
                placeholder="Filter brand (e.g. Sudhakar, Ashirvad, Jaquar)..."
                className="w-full rounded-xl border border-gray-300 py-2 pl-8 pr-3 text-xs"
              />
            </div>
            <Button
              type="button"
              disabled={saveRulesMutation.isPending || setupQuery.isLoading}
              onClick={() => saveRulesMutation.mutate()}
              className="text-xs"
            >
              <Save size={14} /> {saveRulesMutation.isPending ? "Saving..." : "Save All Brand Rules"}
            </Button>
          </div>

          {setupQuery.isLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading master plumbing matrix...</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-2.5">Active</th>
                    <th className="px-3 py-2.5">Brand</th>
                    <th className="px-3 py-2.5">Category / System</th>
                    <th className="px-3 py-2.5">Discount % Off MRP</th>
                    <th className="px-3 py-2.5">Sizes Offered</th>
                    <th className="px-3 py-2.5">Sample Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredCombos.map((c) => {
                    const k = comboKey(c.brandName, c.subCategory, c.systemType);
                    const draft = ruleDrafts[k] ?? {
                      brandName: c.brandName,
                      subCategory: c.subCategory,
                      systemType: c.systemType,
                      defaultDiscountPct: 0,
                      activeSizeTier: "residential" as const,
                      isActive: false
                    };
                    const sample = computeEffectivePlumbingPrice(c.sampleMrp, draft.defaultDiscountPct);
                    return (
                      <tr key={k} className={draft.isActive ? "bg-emerald-50/30" : ""}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={draft.isActive}
                            onChange={(e) =>
                              setRuleDrafts((p) => ({
                                ...p,
                                [k]: { ...draft, isActive: e.target.checked }
                              }))
                            }
                            className="h-4 w-4 accent-etukas-red"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-bold text-gray-900">{c.brandName}</td>
                        <td className="px-3 py-2.5">
                          <span className="font-semibold text-gray-800">
                            {PLUMBING_SUBCATEGORY_META.find((m) => m.id === c.subCategory)?.shortLabel ?? c.subCategory}
                          </span>
                          {c.systemType !== "NA" && (
                            <span className="ml-1.5 rounded bg-gray-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              {c.systemType}
                            </span>
                          )}
                          <span className="block text-[10px] text-gray-500">{c.skuCount} SKUs</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={80}
                              step="0.5"
                              value={draft.defaultDiscountPct}
                              onChange={(e) =>
                                setRuleDrafts((p) => ({
                                  ...p,
                                  [k]: {
                                    ...draft,
                                    defaultDiscountPct: Math.min(80, Math.max(0, Number(e.target.value || 0)))
                                  }
                                }))
                              }
                              className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-right font-bold tabular-nums"
                            />
                            <span className="font-bold text-gray-500">%</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            value={draft.activeSizeTier}
                            onChange={(e) =>
                              setRuleDrafts((p) => ({
                                ...p,
                                [k]: { ...draft, activeSizeTier: e.target.value as PlumbingSizeTier }
                              }))
                            }
                            className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-[11px] font-semibold"
                          >
                            <option value="residential">Residential Standard</option>
                            <option value="all">All Sizes</option>
                          </select>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          <span className="font-black text-gray-900">₹{sample.effectivePrice}</span>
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

      {/* 2. Sparse SKU Overrides */}
      {subTab === "overrides" && (
        <div className="mt-5 space-y-3">
          <div className="relative max-w-md">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={skuSearch}
              onChange={(e) => setSkuSearch(e.target.value)}
              placeholder="Search SKU (e.g. 1000L, Texmo, Div, 20mm)..."
              className="w-full rounded-xl border border-gray-300 py-2 pl-8 pr-3 text-xs"
            />
          </div>
          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {flatSkus.map(({ brandName, subCategory, systemType, sku }) => {
              const existing = overrideBySkuId.get(sku.id);
              const rule = ruleDrafts[comboKey(brandName, subCategory, systemType)];
              const edit = overrideEdits[sku.id] ?? {
                customPrice: existing?.customPrice != null ? String(existing.customPrice) : "",
                isInStock: existing ? Boolean(existing.isInStock) : true,
                leadTimeHours: existing ? Number(existing.leadTimeHours ?? 0) : 0,
                deliveryAvailable: existing ? Boolean(existing.deliveryAvailable) : true,
                pickupAvailable: existing ? Boolean(existing.pickupAvailable) : true
              };
              const preview = computeEffectivePlumbingPrice(
                sku.mrp,
                rule?.defaultDiscountPct ?? 0,
                edit.customPrice ? Number(edit.customPrice) : null
              );
              return (
                <div key={sku.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-gray-900">
                      {brandName} — {sku.variantLabel}
                    </p>
                    <p className="text-[11px] text-gray-500 tabular-nums">
                      MRP ₹{sku.mrp} → Effective ₹{preview.effectivePrice}
                      {rule?.isActive ? ` (Rule: ${rule.defaultDiscountPct}% off)` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      placeholder="Custom ₹"
                      value={edit.customPrice}
                      onChange={(e) =>
                        setOverrideEdits((p) => ({ ...p, [sku.id]: { ...edit, customPrice: e.target.value } }))
                      }
                      className="w-24 rounded-lg border border-gray-300 px-2 py-1 text-xs tabular-nums"
                    />
                    <select
                      value={edit.leadTimeHours}
                      onChange={(e) =>
                        setOverrideEdits((p) => ({
                          ...p,
                          [sku.id]: { ...edit, leadTimeHours: Number(e.target.value) }
                        }))
                      }
                      className="rounded-lg border border-gray-300 px-2 py-1 text-[11px] font-semibold"
                    >
                      <option value={0}>Ready Stock (0h)</option>
                      <option value={24}>24h Order</option>
                      <option value={48}>48h Order</option>
                    </select>
                    <label className="inline-flex items-center gap-1 text-[11px] font-semibold">
                      <input
                        type="checkbox"
                        checked={edit.isInStock}
                        onChange={(e) =>
                          setOverrideEdits((p) => ({ ...p, [sku.id]: { ...edit, isInStock: e.target.checked } }))
                        }
                      />
                      In Stock
                    </label>
                    <button
                      type="button"
                      disabled={saveOverrideMutation.isPending}
                      onClick={() =>
                        saveOverrideMutation.mutate({
                          masterSkuId: sku.id,
                          customPrice: edit.customPrice.trim() ? Number(edit.customPrice) : null,
                          isInStock: edit.isInStock,
                          leadTimeHours: edit.leadTimeHours,
                          deliveryAvailable: edit.deliveryAvailable,
                          pickupAvailable: edit.pickupAvailable
                        })
                      }
                      className="rounded-lg bg-etukas-red px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700"
                    >
                      Save
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Custom Showroom Item */}
      {subTab === "custom" && (
        <form
          className="mt-5 grid gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            createCustomMutation.mutate();
          }}
        >
          <label className="text-xs font-bold text-gray-700">
            Shopping Mode
            <select
              value={customMode}
              onChange={(e) => setCustomMode(e.target.value as PlumbingMode)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="bathware">Bathware & Kitchen</option>
              <option value="rough_in">Rough-In (Pipes / Tanks)</option>
            </select>
          </label>
          <label className="text-xs font-bold text-gray-700">
            Sub-Category
            <select
              value={customSub}
              onChange={(e) => setCustomSub(e.target.value as PlumbingSubCategory)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {PLUMBING_SUBCATEGORIES.map((s) => (
                <option key={s} value={s}>
                  {PLUMBING_SUBCATEGORY_META.find((m) => m.id === s)?.label ?? s}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-700">
            Brand Name
            <input
              required
              value={customBrand}
              onChange={(e) => setCustomBrand(e.target.value)}
              placeholder="e.g. Grohe / Local Showroom"
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            System Type
            <select
              value={customSystem}
              onChange={(e) => setCustomSystem(e.target.value as PlumbingSystemType)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold"
            >
              {PLUMBING_SYSTEM_TYPES.map((sys) => (
                <option key={sys} value={sys}>
                  {sys}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-gray-700 sm:col-span-2">
            Product Family Name
            <input
              required
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g. Matte Black Rain Shower Combo"
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            Collection / Series
            <input
              value={customSeries}
              onChange={(e) => setCustomSeries(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            Finish
            <input
              value={customFinish}
              onChange={(e) => setCustomFinish(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            Variant Label
            <input
              required
              value={customVariantLabel}
              onChange={(e) => setCustomVariantLabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            MRP (₹)
            <input
              type="number"
              required
              min={1}
              value={customMrp}
              onChange={(e) => setCustomMrp(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            Your Selling Price (₹, optional)
            <input
              type="number"
              min={0}
              value={customOfferPrice}
              onChange={(e) => setCustomOfferPrice(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums"
            />
          </label>
          <label className="text-xs font-bold text-gray-700">
            Lead Time (Hours)
            <input
              type="number"
              min={0}
              value={customLeadHours}
              onChange={(e) => setCustomLeadHours(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs tabular-nums"
            />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={createCustomMutation.isPending} className="text-xs">
              {createCustomMutation.isPending ? "Creating..." : "Publish Custom Plumbing Item"}
            </Button>
          </div>
        </form>
      )}

      {/* 4. Plumber's Slip Quotes Inbox */}
      {subTab === "quotes" && (
        <div className="mt-5 space-y-3">
          {quotesQuery.isLoading ? (
            <p className="py-8 text-center text-xs text-gray-500">Loading nearby slip requests...</p>
          ) : !quotesQuery.data?.length ? (
            <p className="py-8 text-center text-xs text-gray-500">
              No open Plumber's Slip requests right now.
            </p>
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
                        <img
                          src={req.imageUrl}
                          alt="Customer plumber slip"
                          className="h-20 w-20 rounded-lg border border-gray-200 object-cover"
                        />
                      </a>
                      <div>
                        <p className="text-sm font-extrabold text-gray-900">
                          {req.customerName || "Buyer"} • {req.locationText}
                        </p>
                        {req.distanceKm != null && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            {req.distanceKm} km from your store
                          </p>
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
                      onChange={(e) =>
                        setQuoteDrafts((p) => ({ ...p, [req.id]: { ...draft, amount: e.target.value } }))
                      }
                      className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      placeholder="ETA (e.g. Same Day)"
                      value={draft.eta}
                      onChange={(e) =>
                        setQuoteDrafts((p) => ({ ...p, [req.id]: { ...draft, eta: e.target.value } }))
                      }
                      className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Notes (brand/discount details)"
                      value={draft.notes}
                      onChange={(e) =>
                        setQuoteDrafts((p) => ({ ...p, [req.id]: { ...draft, notes: e.target.value } }))
                      }
                      className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"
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
                      className="rounded-lg bg-etukas-red px-4 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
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
