"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { NormalizedRow, ReportChartConfig } from "@/types/pms";

const CHART_COLORS = [
  "#0284c7",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#6366f1",
];

function toNum(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") {
    const n = Number(v.replace(/,/g, "").trim());
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function ReportCharts({
  rows,
  chart,
  xLabel,
  yLabel,
  currency,
}: {
  rows: NormalizedRow[];
  chart: ReportChartConfig;
  xLabel: string;
  yLabel: string;
  currency: string;
}) {
  const seriesData = useMemo(() => {
    if (chart.type === "none" || rows.length === 0) return [];
    const buckets = new Map<string, { sum: number; count: number }>();

    for (const r of rows) {
      const rawKey = r[chart.xField];
      const key =
        rawKey === null || rawKey === undefined || String(rawKey).trim() === ""
          ? "Unspecified"
          : String(rawKey).trim();
      const val = chart.aggregation === "count" ? 1 : toNum(r[chart.yField]);
      const prev = buckets.get(key) ?? { sum: 0, count: 0 };
      buckets.set(key, { sum: prev.sum + val, count: prev.count + 1 });
    }

    const entries = Array.from(buckets.entries()).map(([name, agg]) => {
      let value = agg.sum;
      if (chart.aggregation === "avg") {
        value = agg.count > 0 ? agg.sum / agg.count : 0;
      } else if (chart.aggregation === "count") {
        value = agg.count;
      }
      return {
        name: name.length > 22 ? `${name.slice(0, 20)}…` : name,
        fullName: name,
        value: Number(value.toFixed(2)),
        count: agg.count,
      };
    });

    // Keep date-like x-axes chronological, otherwise sort descending and take top 14
    const looksLikeDate = entries.every((e) => /^\d{4}-\d{2}-\d{2}/.test(e.fullName));
    if (looksLikeDate) {
      entries.sort((a, b) => a.fullName.localeCompare(b.fullName));
      return entries.slice(-31);
    }

    entries.sort((a, b) => b.value - a.value);
    return entries.slice(0, 12);
  }, [rows, chart]);

  if (chart.type === "none") return null;

  if (seriesData.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
        No data matches the current filters to visualize.
      </div>
    );
  }

  const formatTick = (v: number) => {
    if (Math.abs(v) >= 1000) return `${(v / 1000).toFixed(1)}k`;
    return String(v);
  };

  const tooltipStyle = {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-strong)",
    borderRadius: "0.5rem",
    color: "var(--text-primary)",
    fontSize: "12px",
  };

  return (
    <section
      aria-label="Report visualization"
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4"
    >
      <div className="flex items-center justify-between mb-2.5 sm:mb-3">
        <div className="min-w-0">
          <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
            {chart.aggregation.toUpperCase()} of {yLabel} by {xLabel}
          </h3>
          <p className="text-[11px] sm:text-xs text-[var(--text-muted)]">
            Showing top {seriesData.length} groups ({currency})
          </p>
        </div>
      </div>

      <div className="h-[220px] sm:h-[260px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {chart.type === "bar" ? (
            <BarChart data={seriesData} margin={{ top: 6, right: 8, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="name"
                interval="preserveStartEnd"
                minTickGap={16}
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
              />
              <YAxis
                width={44}
                tickFormatter={formatTick}
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="value" name={yLabel} fill="var(--accent)" radius={[6, 6, 0, 0]} />
            </BarChart>
          ) : chart.type === "line" ? (
            <LineChart data={seriesData} margin={{ top: 6, right: 8, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="name"
                interval="preserveStartEnd"
                minTickGap={16}
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
              />
              <YAxis
                width={44}
                tickFormatter={formatTick}
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="value"
                name={yLabel}
                stroke="var(--accent)"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          ) : chart.type === "area" ? (
            <AreaChart data={seriesData} margin={{ top: 6, right: 8, left: 0, bottom: 6 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
              <XAxis
                dataKey="name"
                interval="preserveStartEnd"
                minTickGap={16}
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
              />
              <YAxis
                width={44}
                tickFormatter={formatTick}
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Area
                type="monotone"
                dataKey="value"
                name={yLabel}
                stroke="var(--accent)"
                fill="var(--accent)"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </AreaChart>
          ) : (
            <PieChart>
              <Pie
                data={seriesData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius="45%"
                outerRadius="76%"
                paddingAngle={2}
              >
                {seriesData.map((entry, idx) => (
                  <Cell
                    key={entry.fullName}
                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
            </PieChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
