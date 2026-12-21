import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Mail,
  MessageSquarePlus,
  Phone,
  RefreshCw,
  Search,
  X
} from "lucide-react";
import type {
  AdminCustomerFeedbacksSummary,
  CustomerFeedbackRecord,
  CustomerFeedbackStatus
} from "@etukas/shared";

type AdminFeedbacksTableProps = {
  feedbacks: CustomerFeedbackRecord[];
  summary?: AdminCustomerFeedbacksSummary;
  isLoading: boolean;
  isFetching: boolean;
  errorMessage: string | null;
  updatingId?: string | null;
  onRefresh: () => void;
  onUpdateStatus: (id: string, status: CustomerFeedbackStatus) => void;
};

type FeedbackFilter = "ALL" | CustomerFeedbackStatus;

function formatFeedbackDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return iso;
  }
}

export function AdminFeedbacksTable({
  feedbacks,
  summary,
  isLoading,
  isFetching,
  errorMessage,
  updatingId,
  onRefresh,
  onUpdateStatus
}: AdminFeedbacksTableProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<FeedbackFilter>("ALL");

  const stats = useMemo<AdminCustomerFeedbacksSummary>(() => {
    if (summary) return summary;
    return {
      total: feedbacks.length,
      newCount: feedbacks.filter((f) => f.status === "NEW").length,
      reviewedCount: feedbacks.filter((f) => f.status === "REVIEWED").length
    };
  }, [feedbacks, summary]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return feedbacks.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.customerName.toLowerCase().includes(q) ||
        item.customerEmail.toLowerCase().includes(q) ||
        item.customerMobile.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [feedbacks, search, statusFilter]);

  return (
    <section id="feedbacks" className="scroll-mt-32 space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Total Feedbacks
          </p>
          <p className="mt-1 text-2xl font-black text-gray-900 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
            New
          </p>
          <p className="mt-1 text-2xl font-black text-amber-950 tabular-nums">
            {stats.newCount}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            Reviewed
          </p>
          <p className="mt-1 text-2xl font-black text-emerald-950 tabular-nums">
            {stats.reviewedCount}
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">
              Customer Feedbacks
            </h2>
            <p className="text-xs text-gray-500">
              App suggestions and experience feedback submitted from My Account &gt; Give Feedback
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 transition hover:border-etukas-red/40 hover:text-etukas-red disabled:opacity-60"
          >
            <RefreshCw size={13} className={isFetching ? "animate-spin text-etukas-red" : ""} />
            <span>{isFetching ? "Refreshing..." : "Refresh"}</span>
          </button>
        </div>

        {/* Search & Status Filter */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer, phone, email, or feedback..."
              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-8 text-xs font-medium text-gray-900 outline-none focus:border-etukas-red focus:bg-white focus:ring-1 focus:ring-etukas-red"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["ALL", `All (${stats.total})`],
                ["NEW", `New (${stats.newCount})`],
                ["REVIEWED", `Reviewed (${stats.reviewedCount})`]
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === id
                    ? "bg-gray-900 text-white"
                    : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* States */}
        {errorMessage ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">
            {errorMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-xl border border-gray-100 bg-gray-50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-10 text-center">
            <MessageSquarePlus size={28} className="mx-auto text-gray-400" />
            <p className="mt-2 text-sm font-bold text-gray-900">
              {search || statusFilter !== "ALL"
                ? "No matching feedbacks found"
                : "No customer feedbacks yet"}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {search || statusFilter !== "ALL"
                ? "Try clearing your search or switching status filters."
                : "Feedback submitted from the Customer App will appear here automatically."}
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {filtered.map((item) => {
              const isNew = item.status === "NEW";
              const isUpdating = updatingId === item.id;
              return (
                <article
                  key={item.id}
                  className={`rounded-xl border p-4 transition ${
                    isNew
                      ? "border-amber-200/80 bg-amber-50/20"
                      : "border-gray-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-gray-900">
                          {item.customerName}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isNew
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isNew ? <Clock size={10} /> : <CheckCircle2 size={10} />}
                          {item.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-600">
                        {item.customerMobile ? (
                          <a
                            href={`tel:${item.customerMobile}`}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-gray-700 hover:text-etukas-red"
                          >
                            <Phone size={11} className="text-gray-400" />
                            {item.customerMobile}
                          </a>
                        ) : null}
                        {item.customerEmail ? (
                          <a
                            href={`mailto:${item.customerEmail}`}
                            className="inline-flex items-center gap-1 hover:text-etukas-red"
                          >
                            <Mail size={11} className="text-gray-400" />
                            {item.customerEmail}
                          </a>
                        ) : null}
                        <span className="text-gray-400">
                          {formatFeedbackDate(item.createdAt)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() =>
                        onUpdateStatus(item.id, isNew ? "REVIEWED" : "NEW")
                      }
                      className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                        isNew
                          ? "bg-etukas-red text-white hover:bg-red-700"
                          : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {isUpdating
                        ? "Saving..."
                        : isNew
                        ? "Mark Reviewed"
                        : "Mark as New"}
                    </button>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap rounded-xl border border-gray-100 bg-gray-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-gray-800 sm:text-sm">
                    {item.message}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
