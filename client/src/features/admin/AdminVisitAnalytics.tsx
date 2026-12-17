import {
  Activity,
  BarChart3,
  Clock,
  Eye,
  FileSpreadsheet,
  Globe,
  Megaphone,
  RefreshCw,
  Timer,
  TrendingUp,
  UserPlus,
  Users
} from "lucide-react";
import { downloadSpreadsheetCsv } from "../../lib/exportSpreadsheet";
import type { AdminAnalyticsRange, AdminAnalyticsResponse } from "../../services/api";
import {
  CategoryDemandBarChart,
  DeviceAudienceDonutChart,
  HourlyTrafficChart,
  TrafficTrendChart
} from "./AdminAnalyticsCharts";
import { buildAnalyticsPitchExportData, formatDurationHuman } from "./adminUtils";

type AdminVisitAnalyticsProps = {
  analytics?: AdminAnalyticsResponse;
  range: AdminAnalyticsRange;
  onRangeChange: (range: AdminAnalyticsRange) => void;
  isLoading: boolean;
  isFetching: boolean;
  errorMessage: string | null;
  onRefresh: () => void;
  onExportSuccess?: (message: string) => void;
};

const RANGE_OPTIONS: ReadonlyArray<{ key: AdminAnalyticsRange; label: string }> = [
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "90d", label: "Last 90 Days" },
  { key: "all", label: "All Time" }
];

export function AdminVisitAnalytics({
  analytics,
  range,
  onRangeChange,
  isLoading,
  isFetching,
  errorMessage,
  onRefresh,
  onExportSuccess
}: AdminVisitAnalyticsProps) {
  const handleExportPitch = () => {
    if (!analytics) return;
    const { headers, rows } = buildAnalyticsPitchExportData(analytics);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadSpreadsheetCsv(`etukas-brand-ad-analytics-${range}-${dateStamp}.csv`, headers, rows);
    onExportSuccess?.("Exported Brand Ad Pitch analytics spreadsheet.");
  };

  const summary = analytics?.summary;

  return (
    <section id="analytics" className="scroll-mt-32 space-y-6">
      {/* Header & Controls */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-etukas-red">
                Traffic &amp; Brand Sponsorship Intelligence
              </p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                {summary?.activeVisitorsNow ?? 0} Active Now
              </span>
            </div>
            <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
              Visitor Traffic, Time Spent &amp; Brand Ad Demand
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Live storefront visit tracking across Cement, TMT Steel, Tiles &amp; Marbles, and Electricals for brand advertising insights.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-gray-200 bg-gray-50 p-1 text-xs font-bold">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onRangeChange(opt.key)}
                  className={`rounded-lg px-2.5 py-1.5 transition ${
                    range === opt.key
                      ? "bg-etukas-red text-white shadow-sm"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-700 shadow-sm transition hover:border-etukas-red hover:text-etukas-red"
            >
              <RefreshCw
                size={14}
                className={isFetching ? "animate-spin text-etukas-red" : ""}
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportPitch}
              disabled={!analytics}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-40"
            >
              <FileSpreadsheet size={15} />
              <span>Export Brand Pitch CSV</span>
            </button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-gray-200 bg-white py-16 text-center text-sm text-gray-500 shadow-sm">
          Loading visitor analytics...
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      ) : null}

      {!isLoading && !errorMessage && analytics && summary ? (
        <>
          {/* 6 KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
            {[
              {
                label: "Total Visits",
                value: summary.totalVisits.toLocaleString("en-IN"),
                detail: `${summary.returningVisitors} returning visitors`,
                icon: TrendingUp
              },
              {
                label: "Unique Visitors",
                value: summary.uniqueVisitors.toLocaleString("en-IN"),
                detail: "Distinct devices/browsers",
                icon: Users
              },
              {
                label: "Avg Time Spent",
                value: formatDurationHuman(summary.avgTimeSpentSeconds),
                detail: `Total: ${formatDurationHuman(summary.totalTimeSpentSeconds)}`,
                icon: Timer
              },
              {
                label: "Total Page Views",
                value: summary.totalPageViews.toLocaleString("en-IN"),
                detail: `${summary.avgPagesPerVisit} pages / visit`,
                icon: Eye
              },
              {
                label: "Live Active Visitors",
                value: summary.activeVisitorsNow.toLocaleString("en-IN"),
                detail: "Active in last 5 mins",
                icon: Activity
              },
              {
                label: "Customer Signups",
                value: summary.customerSignupsInRange.toLocaleString("en-IN"),
                detail: `${summary.signupConversionPct}% conversion (${summary.totalRegisteredCustomers} total)`,
                icon: UserPlus
              }
            ].map(({ label, value, detail, icon: Icon }) => (
              <div
                key={label}
                className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-gray-500">{label}</p>
                  <span className="rounded-lg bg-etukas-pink p-2 text-etukas-red">
                    <Icon size={16} />
                  </span>
                </div>
                <p className="mt-2.5 text-2xl font-extrabold sm:text-3xl">{value}</p>
                <p className="mt-1 truncate text-[11px] text-gray-500">{detail}</p>
              </div>
            ))}
          </div>

          {/* Traffic & Engagement Trend + Brand Category Demand */}
          <div className="grid gap-5 xl:grid-cols-12">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm xl:col-span-7">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-gray-100 pb-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-extrabold text-gray-900">
                    <BarChart3 size={17} className="text-etukas-red" />
                    Daily Site Visits &amp; Active Time Trend
                  </h3>
                  <p className="text-xs text-gray-500">
                    Hover any day to inspect total visits, unique visitors, active duration, and signups.
                  </p>
                </div>
              </div>
              <TrafficTrendChart data={analytics.dailyTraffic} />
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm xl:col-span-5">
              <div className="mb-3 border-b border-gray-100 pb-3">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-gray-900">
                  <Megaphone size={17} className="text-etukas-red" />
                  Brand Ad Category Demand
                </h3>
                <p className="text-xs text-gray-500">
                  Buyer attention across Cement, TMT Steel, Tiles, Electricals, and Core Materials.
                </p>
              </div>
              <CategoryDemandBarChart categories={analytics.categoryBreakdown} />
            </div>
          </div>

          {/* Device Split + Hourly Peak Hours */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-3 border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900">
                  Device Split &amp; Visitor Retention
                </h3>
                <p className="text-xs text-gray-500">
                  Mobile vs Desktop reach for planning responsive ad banner placements.
                </p>
              </div>
              <DeviceAudienceDonutChart
                devices={analytics.deviceBreakdown}
                totalVisits={summary.totalVisits}
                uniqueVisitors={summary.uniqueVisitors}
                returningVisitors={summary.returningVisitors}
              />
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-3 border-b border-gray-100 pb-3">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-gray-900">
                  <Clock size={16} className="text-etukas-red" />
                  Peak Buyer Hours (IST)
                </h3>
                <p className="text-xs text-gray-500">
                  Shows when contractors and homeowners actively browse materials.
                </p>
              </div>
              <HourlyTrafficChart hours={analytics.hourlyDistribution} />
            </div>
          </div>

          {/* Regional Locations + Top Pages */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-3 border-b border-gray-100 pb-3">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-gray-900">
                  <Globe size={16} className="text-etukas-red" />
                  Top Visitor Cities &amp; Regions
                </h3>
                <p className="text-xs text-gray-500">
                  Regional demand density for geo-targeted cement, TMT &amp; tile brand ads.
                </p>
              </div>

              {analytics.topLocations.length === 0 ? (
                <p className="py-8 text-center text-xs text-gray-500">
                  No visitor location records yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-[11px] font-bold uppercase text-gray-500">
                      <tr>
                        <th className="px-3 py-2.5">City / Region</th>
                        <th className="px-3 py-2.5 text-right">Visits</th>
                        <th className="px-3 py-2.5 text-right">Unique</th>
                        <th className="px-3 py-2.5 text-right">Avg Time</th>
                        <th className="px-3 py-2.5 text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {analytics.topLocations.map((loc) => (
                        <tr key={`${loc.city}-${loc.state || ""}`} className="hover:bg-gray-50/70">
                          <td className="px-3 py-2.5 font-bold text-gray-900">
                            {loc.city}
                            {loc.state ? (
                              <span className="ml-1 font-normal text-gray-500">
                                ({loc.state})
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold">{loc.visits}</td>
                          <td className="px-3 py-2.5 text-right text-gray-600">
                            {loc.uniqueVisitors}
                          </td>
                          <td className="px-3 py-2.5 text-right text-gray-600">
                            {formatDurationHuman(loc.avgTimeSeconds)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-etukas-red">
                            {loc.sharePct}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-3 border-b border-gray-100 pb-3">
                <h3 className="text-base font-extrabold text-gray-900">
                  Most Visited Storefront Pages
                </h3>
                <p className="text-xs text-gray-500">
                  Highest-traffic routes and average time spent per page view.
                </p>
              </div>

              {analytics.topPages.length === 0 ? (
                <p className="py-8 text-center text-xs text-gray-500">
                  No page view data recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-[11px] font-bold uppercase text-gray-500">
                      <tr>
                        <th className="px-3 py-2.5">Page Path</th>
                        <th className="px-3 py-2.5">Category</th>
                        <th className="px-3 py-2.5 text-right">Views</th>
                        <th className="px-3 py-2.5 text-right">Avg Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {analytics.topPages.map((pg) => (
                        <tr key={pg.path} className="hover:bg-gray-50/70">
                          <td className="max-w-[200px] truncate px-3 py-2.5 font-mono font-semibold text-gray-900">
                            {pg.path}
                          </td>
                          <td className="px-3 py-2.5 text-gray-600">{pg.categoryLabel}</td>
                          <td className="px-3 py-2.5 text-right font-bold">{pg.views}</td>
                          <td className="px-3 py-2.5 text-right text-gray-600">
                            {formatDurationHuman(pg.avgTimeSeconds)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Recent Live Visits Feed */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Recent Visitor &amp; Customer Sessions
                </h3>
                <p className="text-xs text-gray-500">
                  Latest 30 sessions showing guest vs signed-up customer details, location, browsed category, and time spent.
                </p>
              </div>
              <span className="text-[11px] font-semibold text-gray-400">
                Updated {new Date(analytics.generatedAt).toLocaleTimeString("en-IN")}
              </span>
            </div>

            {analytics.recentVisits.length === 0 ? (
              <p className="py-10 text-center text-xs text-gray-500">
                No storefront visits recorded in this date range yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="bg-gray-50 text-[11px] font-bold uppercase text-gray-500">
                    <tr>
                      <th className="px-3 py-2.5">Visitor / Customer</th>
                      <th className="px-3 py-2.5">Location</th>
                      <th className="px-3 py-2.5">Category Interest</th>
                      <th className="px-3 py-2.5">Last Page</th>
                      <th className="px-3 py-2.5">Device</th>
                      <th className="px-3 py-2.5 text-right">Pages</th>
                      <th className="px-3 py-2.5 text-right">Time Spent</th>
                      <th className="px-3 py-2.5 text-right">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {analytics.recentVisits.map((visit) => (
                      <tr key={visit.id} className="hover:bg-gray-50/70">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                visit.isLive ? "animate-pulse bg-emerald-500" : "bg-gray-300"
                              }`}
                              title={visit.isLive ? "Active now" : "Ended"}
                            />
                            <div>
                              <div className="font-bold text-gray-900">
                                {visit.customerName || `Guest (${visit.visitorId.slice(0, 10)})`}
                              </div>
                              {visit.customerMobile ? (
                                <div className="font-mono text-[10px] text-gray-500">
                                  {visit.customerMobile}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-gray-700">
                          {visit.city
                            ? `${visit.city}${visit.state ? `, ${visit.state}` : ""}`
                            : "Not shared"}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-etukas-red">
                            {visit.categoryLabel}
                          </span>
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2.5 font-mono text-[11px] text-gray-600">
                          {visit.lastPath}
                        </td>
                        <td className="px-3 py-2.5 capitalize text-gray-600">
                          {visit.deviceType} · {visit.platform}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {visit.pageViewsCount}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-gray-900">
                          {formatDurationHuman(visit.durationSeconds)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right text-[11px] text-gray-500">
                          {new Date(visit.lastSeenAt).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
