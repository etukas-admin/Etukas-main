import { useState } from "react";
import type {
  AdminCategoryAnalyticsItem,
  AdminDailyTrafficPoint,
  AdminDeviceAnalyticsItem,
  AdminHourlyTrafficPoint
} from "../../services/api";
import { formatDurationHuman } from "./adminUtils";

type TrendMetric = "visits" | "duration" | "engagement";

const CATEGORY_COLORS = [
  "#c52228",
  "#ea580c",
  "#2563eb",
  "#059669",
  "#7c3aed",
  "#d97706",
  "#0891b2",
  "#4f46e5"
];

export function TrafficTrendChart({
  data
}: {
  data: readonly AdminDailyTrafficPoint[];
}) {
  const [metric, setMetric] = useState<TrendMetric>("visits");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/70 text-xs text-gray-500">
        Visit trend chart will populate automatically as storefront traffic arrives.
      </div>
    );
  }

  const width = 760;
  const height = 250;
  const padLeft = 46;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const primaryValues = data.map((d) =>
    metric === "visits" ? d.visits : metric === "duration" ? d.avgTimeSeconds : d.pageViews
  );
  const secondaryValues = data.map((d) =>
    metric === "visits" ? d.uniqueVisitors : metric === "engagement" ? d.signups : 0
  );

  const rawMax = Math.max(1, ...primaryValues, ...secondaryValues);
  const maxVal = rawMax <= 4 ? 4 : Math.ceil(rawMax * 1.15);

  const xFor = (idx: number) =>
    data.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (data.length - 1)) * plotW;

  const yFor = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const primaryPoints = data.map((_, i) => ({ x: xFor(i), y: yFor(primaryValues[i]) }));
  const secondaryPoints = data.map((_, i) => ({ x: xFor(i), y: yFor(secondaryValues[i]) }));

  const linePath = (pts: { x: number; y: number }[]) =>
    pts.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  const areaPath =
    primaryPoints.length > 0
      ? `${linePath(primaryPoints)} L${primaryPoints[primaryPoints.length - 1].x.toFixed(1)},${(
          padTop + plotH
        ).toFixed(1)} L${primaryPoints[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} Z`
      : "";

  const activeIdx =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < data.length
      ? hoveredIdx
      : data.length - 1;
  const activePoint = data[activeIdx];
  const labelStride = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
          {(
            [
              ["visits", "Visits & Unique Visitors"],
              ["duration", "Avg Time Spent (sec)"],
              ["engagement", "Page Views & Signups"]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`rounded-lg px-2.5 py-1.5 transition ${
                metric === key
                  ? "bg-etukas-red text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Active Day Summary Pill */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px]">
          <span className="font-bold text-gray-900">{activePoint.label}</span>
          <span className="font-semibold text-etukas-red">{activePoint.visits} visits</span>
          <span className="text-gray-600">{activePoint.uniqueVisitors} unique</span>
          <span className="text-gray-600">
            Avg {formatDurationHuman(activePoint.avgTimeSeconds)}
          </span>
          <span className="font-semibold text-emerald-700">{activePoint.signups} signups</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-60 w-full min-w-[520px] select-none"
          role="img"
          aria-label="Daily site visits and engagement trend chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="etukasTrafficFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c52228" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#c52228" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const val = Math.round(maxVal * ratio);
            const y = yFor(val);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-semibold"
                >
                  {metric === "duration" ? formatDurationHuman(val) : val}
                </text>
              </g>
            );
          })}

          {/* Area & Primary Line */}
          {areaPath ? <path d={areaPath} fill="url(#etukasTrafficFill)" /> : null}
          {primaryPoints.length > 1 ? (
            <path
              d={linePath(primaryPoints)}
              fill="none"
              stroke="#c52228"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Secondary Comparison Line */}
          {metric !== "duration" && secondaryPoints.length > 1 ? (
            <path
              d={linePath(secondaryPoints)}
              fill="none"
              stroke="#2563eb"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
          ) : null}

          {/* Crosshair for Active Point */}
          <line
            x1={primaryPoints[activeIdx].x}
            y1={padTop}
            x2={primaryPoints[activeIdx].x}
            y2={padTop + plotH}
            stroke="#94a3b8"
            strokeDasharray="3 3"
            strokeWidth="1"
          />

          {/* Interactive Data Points & Hover Hit Targets */}
          {data.map((d, idx) => {
            const p1 = primaryPoints[idx];
            const p2 = secondaryPoints[idx];
            const isActive = idx === activeIdx;
            const slotW = data.length > 1 ? plotW / (data.length - 1) : plotW;
            return (
              <g key={d.date}>
                {(idx % labelStride === 0 || idx === data.length - 1) && (
                  <text
                    x={p1.x}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-semibold"
                  >
                    {d.label}
                  </text>
                )}

                <circle
                  cx={p1.x}
                  cy={p1.y}
                  r={isActive ? 5 : data.length <= 15 ? 3 : 2}
                  fill="#c52228"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />

                {metric !== "duration" ? (
                  <circle
                    cx={p2.x}
                    cy={p2.y}
                    r={isActive ? 4 : 2}
                    fill="#2563eb"
                    stroke="#ffffff"
                    strokeWidth="1"
                  />
                ) : null}

                <rect
                  x={Math.max(padLeft, p1.x - slotW / 2)}
                  y={padTop}
                  width={Math.max(12, slotW)}
                  height={plotH + 16}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-etukas-red" />
          {metric === "visits"
            ? "Total Visits"
            : metric === "duration"
              ? "Average Active Time Spent"
              : "Total Page Views"}
        </span>
        {metric !== "duration" ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            {metric === "visits" ? "Unique Visitors" : "Customer Signups"}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function CategoryDemandBarChart({
  categories
}: {
  categories: readonly AdminCategoryAnalyticsItem[];
}) {
  if (categories.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/70 text-xs text-gray-500">
        Category interest metrics for Cement, TMT Steel, Tiles, and Electricals will appear as visitors browse.
      </div>
    );
  }

  const maxVisits = Math.max(1, ...categories.map((c) => c.visits));

  return (
    <div className="space-y-3">
      {categories.slice(0, 8).map((cat, idx) => {
        const widthPct = Math.max(4, Math.round((cat.visits / maxVisits) * 100));
        const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];

        return (
          <div key={cat.categoryKey} className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-gray-900">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <span>{cat.categoryLabel}</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-gray-600">
                <span className="font-bold text-gray-900">{cat.visits} visits</span>
                <span>{cat.uniqueVisitors} unique</span>
                <span>Avg {formatDurationHuman(cat.avgTimeSeconds)}</span>
                <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gray-700">
                  {cat.sharePct}%
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${widthPct}%`, backgroundColor: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DeviceAudienceDonutChart({
  devices,
  totalVisits,
  uniqueVisitors,
  returningVisitors
}: {
  devices: readonly AdminDeviceAnalyticsItem[];
  totalVisits: number;
  uniqueVisitors: number;
  returningVisitors: number;
}) {
  const palette: Record<string, string> = {
    mobile: "#c52228",
    desktop: "#2563eb",
    tablet: "#f59e0b"
  };

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let accumulatedPct = 0;

  const newVisitors = Math.max(0, uniqueVisitors - returningVisitors);
  const returningPct =
    uniqueVisitors > 0 ? Math.round((returningVisitors / uniqueVisitors) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90">
            <circle
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="16"
            />
            {devices.map((dev) => {
              const pct = Math.max(0, Math.min(100, dev.sharePct));
              const dash = (pct / 100) * circumference;
              const offset = -(accumulatedPct / 100) * circumference;
              accumulatedPct += pct;
              return (
                <circle
                  key={dev.deviceType}
                  cx="65"
                  cy="65"
                  r={radius}
                  fill="none"
                  stroke={palette[dev.deviceType.toLowerCase()] || "#64748b"}
                  strokeWidth="16"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-lg font-black text-gray-900">{totalVisits}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
              Visits
            </span>
          </div>
        </div>

        <div className="w-full flex-1 space-y-2.5 text-xs">
          {devices.length === 0 ? (
            <p className="text-gray-500">No device telemetry recorded yet.</p>
          ) : (
            devices.map((dev) => (
              <div
                key={dev.deviceType}
                className="flex items-center justify-between gap-2 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
              >
                <div className="flex items-center gap-2 font-bold capitalize text-gray-900">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: palette[dev.deviceType.toLowerCase()] || "#64748b"
                    }}
                  />
                  <span>{dev.deviceType}</span>
                </div>
                <div className="text-right text-[11px] text-gray-600">
                  <span className="font-bold text-gray-900">{dev.sharePct}%</span> · {dev.visits}{" "}
                  visits · Avg {formatDurationHuman(dev.avgTimeSeconds)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Returning vs New Visitors Split */}
      <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-xs">
        <div className="flex items-center justify-between font-bold text-gray-800">
          <span>Visitor Loyalty (New vs Returning)</span>
          <span className="text-etukas-red">{returningPct}% Returning</span>
        </div>
        <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-gray-200">
          <div
            className="bg-emerald-600 transition-all"
            style={{ width: `${Math.max(0, 100 - returningPct)}%` }}
            title={`New visitors: ${newVisitors}`}
          />
          <div
            className="bg-etukas-red transition-all"
            style={{ width: `${returningPct}%` }}
            title={`Returning visitors: ${returningVisitors}`}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-gray-500">
          <span>New unique: {newVisitors}</span>
          <span>Returning: {returningVisitors}</span>
        </div>
      </div>
    </div>
  );
}

export function HourlyTrafficChart({
  hours
}: {
  hours: readonly AdminHourlyTrafficPoint[];
}) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const maxVisits = Math.max(1, ...hours.map((h) => h.visits));
  const peakHour = hours.reduce(
    (best, curr) => (curr.visits > best.visits ? curr : best),
    hours[0] || { hour: 10, label: "10:00", visits: 0, avgTimeSeconds: 0 }
  );
  const activeHour =
    hoveredHour !== null && hours[hoveredHour] ? hours[hoveredHour] : peakHour;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-gray-500">Hourly visit distribution (IST)</span>
        <span className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-bold text-gray-800">
          {activeHour.label} IST · {activeHour.visits} visits · Avg{" "}
          {formatDurationHuman(activeHour.avgTimeSeconds)}
        </span>
      </div>

      <div
        className="grid h-40 items-end gap-1 rounded-xl border border-gray-100 bg-gray-50/70 px-2.5 pb-6 pt-4"
        style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
      >
        {hours.map((bucket) => {
          const heightPct =
            bucket.visits > 0 ? Math.max(8, Math.round((bucket.visits / maxVisits) * 100)) : 4;
          const isPeak = bucket.visits > 0 && bucket.hour === peakHour.hour;
          return (
            <div
              key={bucket.hour}
              onMouseEnter={() => setHoveredHour(bucket.hour)}
              onMouseLeave={() => setHoveredHour(null)}
              className="group relative flex h-full flex-col items-center justify-end"
              title={`${bucket.label} IST: ${bucket.visits} visits`}
            >
              <div
                className={`w-full rounded-t transition-all ${
                  isPeak
                    ? "bg-etukas-red"
                    : bucket.visits > 0
                      ? "bg-rose-400/80 group-hover:bg-etukas-red"
                      : "bg-gray-200"
                }`}
                style={{ height: `${heightPct}%` }}
              />
              {bucket.hour % 4 === 0 ? (
                <span className="absolute -bottom-5 text-[9px] font-semibold text-gray-400">
                  {String(bucket.hour).padStart(2, "0")}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
