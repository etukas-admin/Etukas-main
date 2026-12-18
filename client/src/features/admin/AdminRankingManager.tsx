import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Link2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2
} from "lucide-react";
import {
  CAMPAIGN_PLACEMENTS,
  SUBSCRIPTION_TIERS,
  type CampaignPlacement,
  type SubscriptionTier
} from "@etukas/shared";
import { queryKeys } from "../../lib/queryKeys";
import {
  marketplaceApi,
  type AdminSeller,
  type RankingWeightPreset
} from "../../services/api";

interface AdminRankingManagerProps {
  sellers: AdminSeller[];
  showToast: (type: "success" | "error", message: string) => void;
}

const CATEGORY_SLUG_OPTIONS = [
  "cement",
  "steel-iron-bars",
  "bricks-blocks",
  "sand-aggregates",
  "stones-aggregates",
  "tiles-flooring",
  "electrical-materials",
  "plumbing",
  "paints"
] as const;

export function computeWeightPresetSum(preset: Pick<
  RankingWeightPreset,
  "wPrice" | "wDistance" | "wReliability" | "wRating" | "wVelocity" | "wFreshness"
>): number {
  return Number(
    (
      preset.wPrice +
      preset.wDistance +
      preset.wReliability +
      preset.wRating +
      preset.wVelocity +
      preset.wFreshness
    ).toFixed(4)
  );
}

export function AdminRankingManager({ sellers, showToast }: AdminRankingManagerProps) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<"weights" | "subscriptions" | "cross_sell">("weights");

  // ── 1. Weights state ─────────────────────────────────────────────────────
  const weightsQuery = useQuery({
    queryKey: queryKeys.admin.rankingWeights(),
    queryFn: ({ signal }) => marketplaceApi.adminRankingWeights({ signal })
  });
  const [weightDrafts, setWeightDrafts] = useState<Record<string, RankingWeightPreset>>({});

  useEffect(() => {
    if (!weightsQuery.data) return;
    const next: Record<string, RankingWeightPreset> = {};
    for (const w of weightsQuery.data) {
      next[w.presetKey] = { ...w };
    }
    setWeightDrafts(next);
  }, [weightsQuery.data]);

  const saveWeightMutation = useMutation({
    mutationFn: ({ presetKey, draft }: { presetKey: string; draft: RankingWeightPreset }) =>
      marketplaceApi.adminUpdateRankingWeight(presetKey, {
        label: draft.label,
        wPrice: draft.wPrice,
        wDistance: draft.wDistance,
        wReliability: draft.wReliability,
        wRating: draft.wRating,
        wVelocity: draft.wVelocity,
        wFreshness: draft.wFreshness,
        distanceDecayKm: draft.distanceDecayKm,
        coldStartBoostPts: draft.coldStartBoostPts,
        coldStartDays: draft.coldStartDays,
        bayesianPriorMean: draft.bayesianPriorMean,
        bayesianPriorCount: draft.bayesianPriorCount
      }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.rankingWeights() });
      showToast("success", `Updated '${updated.presetKey}' ranking weights.`);
    },
    onError: (err: Error) => showToast("error", err.message)
  });

  // ── 2. Subscriptions & Featured Campaigns state ──────────────────────────
  const subsQuery = useQuery({
    queryKey: queryKeys.admin.subscriptions(),
    queryFn: ({ signal }) => marketplaceApi.adminSubscriptions({ signal })
  });
  const campaignsQuery = useQuery({
    queryKey: queryKeys.admin.campaigns(),
    queryFn: ({ signal }) => marketplaceApi.adminCampaigns({ signal })
  });

  const approvedSellers = sellers.filter((s) => s.verificationStatus === "APPROVED");
  const [selectedSellerId, setSelectedSellerId] = useState("");
  const [assignTier, setAssignTier] = useState<SubscriptionTier>("PRO");
  const [durationDays, setDurationDays] = useState(30);
  const [paymentRef, setPaymentRef] = useState("");

  const [campSellerId, setCampSellerId] = useState("");
  const [campPlacement, setCampPlacement] = useState<CampaignPlacement>("category");
  const [campCategorySlug, setCampCategorySlug] = useState("cement");
  const [campBadge, setCampBadge] = useState<"Featured" | "Sponsored">("Featured");
  const [campRadiusKm, setCampRadiusKm] = useState(25);
  const [campDays, setCampDays] = useState(30);

  const assignSubMutation = useMutation({
    mutationFn: () => {
      const now = new Date();
      const ends = new Date(now.getTime() + Math.max(1, durationDays) * 86_400_000);
      return marketplaceApi.adminAssignSubscription({
        sellerProfileId: selectedSellerId,
        tier: assignTier,
        startsAt: now.toISOString(),
        endsAt: ends.toISOString(),
        paymentReference: paymentRef.trim() || null
      });
    },
    onSuccess: () => {
      setPaymentRef("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.subscriptions() });
      showToast("success", "Subscription tier assigned.");
    },
    onError: (err: Error) => showToast("error", err.message)
  });

  const toggleSubMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      marketplaceApi.adminUpdateSubscriptionStatus(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.subscriptions() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.campaigns() });
      showToast("success", "Subscription status updated.");
    },
    onError: (err: Error) => showToast("error", err.message)
  });

  const createCampMutation = useMutation({
    mutationFn: () => {
      const seller = approvedSellers.find((s) => s.id === campSellerId);
      const storeId = seller?.stores?.[0]?.id;
      if (!seller || !storeId) {
        throw new Error("Select an approved partner with an active store.");
      }
      const now = new Date();
      const ends = new Date(now.getTime() + Math.max(1, campDays) * 86_400_000);
      return marketplaceApi.adminCreateCampaign({
        sellerProfileId: seller.id,
        storeId,
        categorySlug: campCategorySlug || null,
        placement: campPlacement,
        badgeLabel: campBadge,
        targetRadiusKm: campRadiusKm,
        startsAt: now.toISOString(),
        endsAt: ends.toISOString()
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.campaigns() });
      showToast("success", "Featured campaign created.");
    },
    onError: (err: Error) => showToast("error", err.message)
  });

  const toggleCampMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      marketplaceApi.adminUpdateCampaign(id, { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.campaigns() });
    }
  });

  const deleteCampMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.adminDeleteCampaign(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.campaigns() });
      showToast("success", "Campaign deleted.");
    }
  });

  // ── 3. Cross-Sell Pairings state ─────────────────────────────────────────
  const crossSellQuery = useQuery({
    queryKey: queryKeys.admin.crossSell(),
    queryFn: ({ signal }) => marketplaceApi.adminCrossSellRules({ signal })
  });

  const [csSource, setCsSource] = useState("cement");
  const [csTarget, setCsTarget] = useState("sand-aggregates");
  const [csPriority, setCsPriority] = useState(1);
  const [csReason, setCsReason] = useState("");

  const saveCrossSellMutation = useMutation({
    mutationFn: () =>
      marketplaceApi.adminUpsertCrossSellRule({
        sourceCategorySlug: csSource,
        targetCategorySlug: csTarget,
        priority: csPriority,
        reasonLabel: csReason.trim() || `Recommended with ${csSource}`,
        isActive: true
      }),
    onSuccess: () => {
      setCsReason("");
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.crossSell() });
      showToast("success", "Cross-sell pairing saved.");
    },
    onError: (err: Error) => showToast("error", err.message)
  });

  const toggleCrossSellMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      marketplaceApi.adminUpdateCrossSellRule(id, { isActive }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.crossSell() });
    }
  });

  const deleteCrossSellMutation = useMutation({
    mutationFn: (id: string) => marketplaceApi.adminDeleteCrossSellRule(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admin.crossSell() });
      showToast("success", "Pairing removed.");
    }
  });

  return (
    <section id="ranking" className="scroll-mt-32 space-y-5">
      {/* Header + Sub-tabs */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
              Discovery &amp; Monetization Engine
            </p>
            <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
              Ranking Weights, Subscriptions &amp; Cross-Sell
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Tune local organic ranking presets, manage Basic/Pro/Pro Ultra Featured placements with Quality Gates, and configure complementary suggestions.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-gray-200 bg-gray-50 p-1 text-xs font-bold">
            {(
              [
                { id: "weights", label: "Ranking Weights", icon: SlidersHorizontal },
                { id: "subscriptions", label: "Subscriptions & Featured", icon: Crown },
                { id: "cross_sell", label: "Cross-Sell Pairings", icon: Link2 }
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  subTab === id
                    ? "bg-etukas-red text-white shadow-xs"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: RANKING WEIGHT PRESETS */}
      {subTab === "weights" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {Object.values(weightDrafts).map((draft) => {
            const sum = computeWeightPresetSum(draft);
            const isValidSum = Math.abs(sum - 1) <= 0.002;
            const updateField = (patch: Partial<RankingWeightPreset>) =>
              setWeightDrafts((curr) => ({
                ...curr,
                [draft.presetKey]: { ...curr[draft.presetKey], ...patch }
              }));

            return (
              <div
                key={draft.presetKey}
                className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-3">
                  <div>
                    <span className="rounded bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase text-etukas-red">
                      {draft.presetKey}
                    </span>
                    <h3 className="mt-1 text-base font-extrabold text-gray-900">{draft.label}</h3>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      isValidSum
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    Sum: {(sum * 100).toFixed(0)}%
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                  {(
                    [
                      ["wPrice", "Landed Price"],
                      ["wDistance", "Distance Proximity"],
                      ["wReliability", "Reliability & Delivery"],
                      ["wRating", "Bayesian Rating"],
                      ["wVelocity", "30d Order Velocity"],
                      ["wFreshness", "Price Freshness"]
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="font-semibold text-gray-700">
                      {label} (%)
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(draft[field] * 100)}
                        onChange={(e) =>
                          updateField({ [field]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100 })
                        }
                        className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono"
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 border-t border-gray-100 pt-3 text-xs">
                  <label className="font-semibold text-gray-700">
                    Distance Decay (km)
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={draft.distanceDecayKm}
                      onChange={(e) =>
                        updateField({ distanceDecayKm: Math.max(1, Number(e.target.value) || 15) })
                      }
                      className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono"
                    />
                  </label>
                  <label className="font-semibold text-gray-700">
                    Cold-Start Boost (pts)
                    <input
                      type="number"
                      min={0}
                      max={25}
                      step={0.5}
                      value={draft.coldStartBoostPts}
                      onChange={(e) =>
                        updateField({ coldStartBoostPts: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono"
                    />
                  </label>
                  <label className="font-semibold text-gray-700">
                    Cold-Start Days
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={draft.coldStartDays}
                      onChange={(e) =>
                        updateField({ coldStartDays: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono"
                    />
                  </label>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2">
                  {!isValidSum ? (
                    <span className="flex items-center gap-1 text-xs font-semibold text-red-600">
                      <AlertCircle size={14} /> Weights must equal 100%
                    </span>
                  ) : (
                    <span className="text-[11px] text-gray-500">
                      Bayesian prior: {draft.bayesianPriorMean}★ (C={draft.bayesianPriorCount})
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={!isValidSum || saveWeightMutation.isPending}
                    onClick={() =>
                      saveWeightMutation.mutate({ presetKey: draft.presetKey, draft })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-50"
                  >
                    {saveWeightMutation.isPending ? (
                      <RefreshCw size={13} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                    <span>Save Preset</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* TAB 2: SUBSCRIPTIONS & FEATURED CAMPAIGNS */}
      {subTab === "subscriptions" ? (
        <div className="space-y-6">
          {/* Assign Tier + Create Campaign Forms */}
          <div className="grid gap-5 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!selectedSellerId) return;
                assignSubMutation.mutate();
              }}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <h3 className="flex items-center gap-1.5 text-base font-extrabold text-gray-900">
                <Crown size={16} className="text-etukas-red" />
                Assign Seller Subscription Tier
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                Subscriptions auto-expire at end date (zero cron jobs needed).
              </p>

              <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <label className="font-semibold sm:col-span-2">
                  Approved Partner
                  <select
                    required
                    value={selectedSellerId}
                    onChange={(e) => setSelectedSellerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  >
                    <option value="">Select partner...</option>
                    {approvedSellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.businessName || s.contactPerson} ({s.stores?.[0]?.city || "No city"})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="font-semibold">
                  Plan Tier
                  <select
                    value={assignTier}
                    onChange={(e) => setAssignTier(e.target.value as SubscriptionTier)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  >
                    {SUBSCRIPTION_TIERS.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="font-semibold">
                  Duration (Days)
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Number(e.target.value) || 30)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-mono font-normal"
                  />
                </label>

                <label className="font-semibold sm:col-span-2">
                  Payment / Invoice Ref (Optional)
                  <input
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. UPI-REF-2026-01"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={!selectedSellerId || assignSubMutation.isPending}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <Plus size={14} /> Assign Subscription
              </button>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!campSellerId) return;
                createCampMutation.mutate();
              }}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <h3 className="flex items-center gap-1.5 text-base font-extrabold text-gray-900">
                <Sparkles size={16} className="text-etukas-red" />
                Create Featured Slot Campaign
              </h3>
              <p className="mt-0.5 text-xs text-gray-500">
                Enforces Quality Gate (Rating ≥ 3.8, Cancel ≤ 5%, Verified &amp; In-Stock) on Slots 1, 5, 10.
              </p>

              <div className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <label className="font-semibold sm:col-span-2">
                  Subscribed Partner
                  <select
                    required
                    value={campSellerId}
                    onChange={(e) => setCampSellerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  >
                    <option value="">Select partner...</option>
                    {approvedSellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.businessName || s.contactPerson}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="font-semibold">
                  Placement
                  <select
                    value={campPlacement}
                    onChange={(e) => setCampPlacement(e.target.value as CampaignPlacement)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  >
                    {CAMPAIGN_PLACEMENTS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="font-semibold">
                  Category Scope
                  <select
                    value={campCategorySlug}
                    onChange={(e) => setCampCategorySlug(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  >
                    <option value="">All Categories</option>
                    {CATEGORY_SLUG_OPTIONS.map((slug) => (
                      <option key={slug} value={slug}>
                        {slug}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="font-semibold">
                  Badge Label
                  <select
                    value={campBadge}
                    onChange={(e) => setCampBadge(e.target.value as "Featured" | "Sponsored")}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                  >
                    <option value="Featured">Featured</option>
                    <option value="Sponsored">Sponsored</option>
                  </select>
                </label>

                <label className="font-semibold">
                  Radius (km) &amp; Days
                  <div className="mt-1 flex gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={campRadiusKm}
                      onChange={(e) => setCampRadiusKm(Number(e.target.value) || 25)}
                      className="w-1/2 rounded-lg border border-gray-300 px-2 py-2 font-mono font-normal"
                      title="Target radius km"
                    />
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={campDays}
                      onChange={(e) => setCampDays(Number(e.target.value) || 30)}
                      className="w-1/2 rounded-lg border border-gray-300 px-2 py-2 font-mono font-normal"
                      title="Duration days"
                    />
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={!campSellerId || createCampMutation.isPending}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-etukas-black px-4 py-2 text-xs font-bold text-white hover:bg-etukas-red disabled:opacity-50"
              >
                <Sparkles size={14} /> Launch Campaign
              </button>
            </form>
          </div>

          {/* Active Subscriptions & Campaigns Lists */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-extrabold text-gray-900">
                Seller Subscriptions ({subsQuery.data?.length ?? 0})
              </h3>
              <div className="mt-3 divide-y divide-gray-100 text-xs">
                {(subsQuery.data ?? []).map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-gray-900">
                        {sub.businessName}{" "}
                        <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                          {sub.tier}
                        </span>
                      </p>
                      <p className="text-gray-500">
                        Ends {new Date(sub.endsAt).toLocaleDateString("en-IN")} ·{" "}
                        {sub.qualityGate.eligible ? (
                          <span className="font-semibold text-emerald-700">Quality Gate Pass</span>
                        ) : (
                          <span className="font-semibold text-red-600">
                            Blocked: {sub.qualityGate.reasons[0]}
                          </span>
                        )}
                      </p>
                    </div>
                    {sub.status === "ACTIVE" ? (
                      <button
                        type="button"
                        onClick={() => toggleSubMutation.mutate({ id: sub.id, status: "CANCELLED" })}
                        className="rounded border border-gray-200 px-2.5 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-100"
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                        {sub.status}
                      </span>
                    )}
                  </div>
                ))}
                {(subsQuery.data ?? []).length === 0 ? (
                  <p className="py-6 text-center text-gray-500">No subscriptions assigned yet.</p>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-extrabold text-gray-900">
                Featured Campaigns ({campaignsQuery.data?.length ?? 0})
              </h3>
              <div className="mt-3 divide-y divide-gray-100 text-xs">
                {(campaignsQuery.data ?? []).map((camp) => (
                  <div key={camp.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-gray-900">
                        {camp.businessName} ·{" "}
                        <span className="text-etukas-red">{camp.placement}</span>
                        {camp.categorySlug ? ` (${camp.categorySlug})` : ""}
                      </p>
                      <p className="text-gray-500">
                        {camp.impressionsCount} views · {camp.clicksCount} clicks ·{" "}
                        {camp.isCurrentlyLive ? (
                          <span className="font-semibold text-emerald-700">Live</span>
                        ) : (
                          <span className="font-semibold text-amber-700">
                            {camp.qualityGate.reasons[0] || camp.status}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          toggleCampMutation.mutate({
                            id: camp.id,
                            status: camp.status === "ACTIVE" ? "PAUSED" : "ACTIVE"
                          })
                        }
                        className="rounded border border-gray-200 px-2 py-1 text-[11px] font-bold text-gray-700 hover:bg-gray-100"
                      >
                        {camp.status === "ACTIVE" ? "Pause" : "Resume"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCampMutation.mutate(camp.id)}
                        aria-label="Delete campaign"
                        className="rounded p-1 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {(campaignsQuery.data ?? []).length === 0 ? (
                  <p className="py-6 text-center text-gray-500">No featured campaigns created yet.</p>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: CROSS-SELL PAIRINGS */}
      {subTab === "cross_sell" ? (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveCrossSellMutation.mutate();
            }}
            className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-5"
          >
            <h3 className="text-base font-extrabold text-gray-900">Add / Update Cross-Sell Rule</h3>
            <p className="mt-0.5 text-xs text-gray-500">
              Powers &quot;Often Bought Together for Your Site&quot; using local 3-layer ranking.
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <label className="block font-semibold">
                When Buyer Views / Has in Cart
                <select
                  value={csSource}
                  onChange={(e) => setCsSource(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                >
                  {CATEGORY_SLUG_OPTIONS.map((slug) => (
                    <option key={slug} value={slug}>
                      {slug}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-semibold">
                Suggest Complementary Category
                <select
                  value={csTarget}
                  onChange={(e) => setCsTarget(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                >
                  {CATEGORY_SLUG_OPTIONS.map((slug) => (
                    <option key={slug} value={slug}>
                      {slug}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-semibold">
                Priority (1 = shown first)
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={csPriority}
                  onChange={(e) => setCsPriority(Number(e.target.value) || 1)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-mono font-normal"
                />
              </label>

              <label className="block font-semibold">
                Buyer Reason Tag
                <input
                  required
                  value={csReason}
                  onChange={(e) => setCsReason(e.target.value)}
                  placeholder="e.g. Essential for concrete & mortar mix"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saveCrossSellMutation.isPending || csSource === csTarget}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-etukas-red px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              <Plus size={14} /> Save Pairing
            </button>
          </form>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm lg:col-span-7">
            <h3 className="text-base font-extrabold text-gray-900">
              Active Category Pairings ({crossSellQuery.data?.length ?? 0})
            </h3>
            <div className="mt-3 divide-y divide-gray-100 text-xs">
              {(crossSellQuery.data ?? []).map((rule) => (
                <div key={rule.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900">
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px]">
                        {rule.sourceCategorySlug}
                      </span>{" "}
                      &rarr;{" "}
                      <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[11px] text-etukas-red">
                        {rule.targetCategorySlug}
                      </span>{" "}
                      <span className="ml-1 text-[10px] text-gray-400">#{rule.priority}</span>
                    </p>
                    <p className="mt-0.5 truncate text-gray-500">{rule.reasonLabel}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        toggleCrossSellMutation.mutate({
                          id: rule.id,
                          isActive: !rule.isActive
                        })
                      }
                      className={`rounded px-2 py-1 text-[10px] font-bold ${
                        rule.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {rule.isActive ? "Active" : "Paused"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCrossSellMutation.mutate(rule.id)}
                      aria-label="Delete pairing"
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
