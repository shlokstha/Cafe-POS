import type { ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui";

/*
 * Chart conventions (single-series charts, so identity comes from axis labels and the title):
 * one brand hue, 2px lines, ~10% area wash, bars ≤ 24px with 4px rounded data-ends,
 * hairline solid gridlines, tooltips on hover, and a table/summary rendered alongside.
 */
export const CHART_COLOR = "#b45309"; // brand-600
const CHART_GRID_COLOR = "#e7e5e4"; // stone-200
const CHART_TICK_STYLE = { fill: "#78716c", fontSize: 12 }; // stone-500

const formatCompactNumber = (value: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);

export interface ChartDatum {
  label: string;
  value: number;
}

function ReportChartTooltip({
  active,
  payload,
  format,
  valueLabel,
}: {
  active?: boolean;
  payload?: { payload: ChartDatum }[];
  format: (value: number) => string;
  valueLabel: string;
}) {
  const chartDatum = payload?.[0]?.payload;
  if (!active || !chartDatum) return null;
  return (
    <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-stone-900">{chartDatum.label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-stone-600">
        <span className="size-2 rounded-full" style={{ background: CHART_COLOR }} aria-hidden />
        {valueLabel}:{" "}
        <span className="font-medium text-stone-900 tabular-nums">{format(chartDatum.value)}</span>
      </p>
    </div>
  );
}

interface ReportChartProps {
  data: ChartDatum[];
  ariaLabel: string;
  valueLabel: string;
  format: (value: number) => string;
  height?: number;
  isLoading?: boolean;
  emptyText?: string;
}

function ReportChartFrame({
  isLoading,
  empty,
  emptyText,
  height,
  ariaLabel,
  children,
}: {
  isLoading?: boolean;
  empty: boolean;
  emptyText?: string;
  height: number;
  ariaLabel: string;
  children: ReactNode;
}) {
  if (isLoading) return <Skeleton className="h-60 w-full" />;
  if (empty) return <EmptyState title={emptyText ?? "No data for this period"} className="py-8" />;
  return (
    <div role="img" aria-label={ariaLabel} style={{ height }} className="w-full">
      {children}
    </div>
  );
}

export function TrendChart({
  data: chartData,
  ariaLabel,
  valueLabel,
  format,
  height = 260,
  isLoading,
  emptyText,
}: ReportChartProps) {
  const empty = chartData.length === 0 || chartData.every((chartDatum) => chartDatum.value === 0);
  return (
    <ReportChartFrame
      isLoading={isLoading}
      empty={empty}
      emptyText={emptyText}
      height={height}
      ariaLabel={ariaLabel}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART_GRID_COLOR} vertical={false} />
          <XAxis
            dataKey="label"
            tick={CHART_TICK_STYLE}
            tickLine={false}
            axisLine={{ stroke: CHART_GRID_COLOR }}
            minTickGap={16}
          />
          <YAxis tick={CHART_TICK_STYLE} tickLine={false} axisLine={false} tickFormatter={formatCompactNumber} width={48} />
          <Tooltip
            cursor={{ stroke: "#a8a29e", strokeWidth: 1 }}
            content={<ReportChartTooltip format={format} valueLabel={valueLabel} />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={CHART_COLOR}
            strokeWidth={2}
            fill={CHART_COLOR}
            fillOpacity={0.1}
            dot={
              chartData.length <= 31
                ? { r: 4, fill: CHART_COLOR, stroke: "#fff", strokeWidth: 2 }
                : false
            }
            activeDot={{ r: 5, fill: CHART_COLOR, stroke: "#fff", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ReportChartFrame>
  );
}

/** Horizontal bars — best for ranking categories with readable labels. */
export function HorizontalBarChart({
  data: chartData,
  ariaLabel,
  valueLabel,
  format,
  isLoading,
  emptyText,
}: ReportChartProps) {
  const empty = chartData.length === 0 || chartData.every((chartDatum) => chartDatum.value === 0);
  const height = Math.max(120, chartData.length * 40 + 24);
  return (
    <ReportChartFrame
      isLoading={isLoading}
      empty={empty}
      emptyText={emptyText}
      height={height}
      ariaLabel={ariaLabel}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={CHART_GRID_COLOR} horizontal={false} />
          <XAxis
            type="number"
            tick={CHART_TICK_STYLE}
            tickLine={false}
            axisLine={false}
            tickFormatter={formatCompactNumber}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={CHART_TICK_STYLE}
            tickLine={false}
            axisLine={{ stroke: CHART_GRID_COLOR }}
            width={110}
          />
          <Tooltip
            cursor={{ fill: "#f5f5f4" }}
            content={<ReportChartTooltip format={format} valueLabel={valueLabel} />}
          />
          <Bar
            dataKey="value"
            fill={CHART_COLOR}
            barSize={20}
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ReportChartFrame>
  );
}
