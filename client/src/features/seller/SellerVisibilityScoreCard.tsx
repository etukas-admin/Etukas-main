import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, RefreshCw, Sparkles, TrendingUp } from "lucide-react";
import { queryKeys } from "../../lib/queryKeys";
import { marketplaceApi } from "../../services/api";

interface SellerVisibilityScoreCardProps {
  onConfirmRatesSuccess?: (updatedCount: number) => void;
}

const STATUS_STYLE = {
  green: {
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200"
  },
  amber: {
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-900 border-amber-200"
  },
  red: {
    dot: "bg-red-500",
    badge: "bg-red-50 text-red-800 border-red-200"
  }
} as const;

export function SellerVisibilityScoreCard({
  onConfirmRatesSuccess
}: SellerVisibilityScoreCardProps) {
  const queryClient = useQueryClient();

  const visibilityQuery = useQuery({
    queryKey: queryKeys.seller.visibilityScore(),
    queryFn: ({ signal }) => marketplaceApi.sellerVisibilityScore({ signal }),
    staleTime: 60_000
  });

  const confirmRatesMutation = useMutation({
    mutationFn: () => marketplaceApi.sellerConfirmRates(),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.seller.visibilityScore() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.seller.products() });
      onConfirmRatesSuccess?.(res.updatedCount);
    }
  });

  const data = visibilityQuery.data;
  if (visibilityQuery.isLoading || !data) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-etukas-pink text-etukas-red">
            <span className="text-lg font-black leading-none">{data.overallScore}</span>
            <span className="text-[9px] font-bold uppercase">/ 100</span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-black text-gray-900 sm:text-base">
                <TrendingUp size={16} className="text-etukas-red" />
                <span>Local Search Visibility Score</span>
              </h3>
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[10px] font-extrabold text-gray-800">
                {data.tierLabel}
              </span>
              {data.subscription.tier !== "FREE" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                  <Sparkles size={10} /> {data.subscription.tier.replace("_", " ")} Plan
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-gray-500">
              Improve these 3 indicators to rank higher organically to nearby buyers.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={confirmRatesMutation.isPending || data.totalActiveListings === 0}
          onClick={() => confirmRatesMutation.mutate()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-etukas-red px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {confirmRatesMutation.isPending ? (
            <>
              <RefreshCw size={13} className="animate-spin" /> Confirming...
            </>
          ) : (
            <>
              <CheckCircle2 size={14} /> Confirm Today&apos;s Rates
            </>
          )}
        </button>
      </div>

      <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
        {data.indicators.map((ind) => {
          const style = STATUS_STYLE[ind.status];
          return (
            <div
              key={ind.key}
              className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-gray-800">{ind.label}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${style.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                  {ind.status.toUpperCase()}
                </span>
              </div>
              <p className="mt-1.5 font-extrabold text-gray-900">{ind.valueLabel}</p>
              <p className="mt-0.5 text-[11px] text-gray-500">{ind.hint}</p>
            </div>
          );
        })}
      </div>

      {data.subscription.tier !== "FREE" ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2 text-[11px] text-amber-950">
          <span>
            Promoted Views: <strong>{data.subscription.impressionsCount}</strong> · Clicks:{" "}
            <strong>{data.subscription.clicksCount}</strong>
          </span>
          {data.subscription.endsAt ? (
            <span>
              Plan valid until{" "}
              <strong>
                {new Date(data.subscription.endsAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric"
                })}
              </strong>
            </span>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
