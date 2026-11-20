import { useState, type ReactNode } from "react";
import {
  Area,
  Cell,
  ComposedChart,
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";

/*
 * Chart conventions (single-series charts, so identity comes from axis labels and the title):
 * one brand hue, 2px lines, ~10% area wash, bars ≤ 24px with 4px rounded data-ends,
 * hairline solid gridlines, tooltips on hover, and a table/summary rendered alongside.
 */
export const CHART_COLOR = "#286047"; // brand-600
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
  view?: "area" | "bar";
  allowDecimals?: boolean;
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
  view = "area",
  allowDecimals = true,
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
        <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={CHART_GRID_COLOR} vertical={false} />
          <XAxis
            dataKey="label"
            tick={CHART_TICK_STYLE}
            tickLine={false}
            axisLine={{ stroke: CHART_GRID_COLOR }}
            minTickGap={16}
          />
          <YAxis
            tick={CHART_TICK_STYLE}
            allowDecimals={allowDecimals}
            tickLine={false}
            axisLine={false}
            tickFormatter={formatCompactNumber}
            width={48}
          />
          <Tooltip
            cursor={{ stroke: "#a8a29e", strokeWidth: 1 }}
            content={<ReportChartTooltip format={format} valueLabel={valueLabel} />}
          />
          {view === "bar" ? (
            <Bar
              dataKey="value"
              fill={CHART_COLOR}
              maxBarSize={36}
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
            />
          ) : (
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
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </ReportChartFrame>
  );
}

const BREAKDOWN_COLORS = [CHART_COLOR, "#c18d48", "#7d89a5", "#8caa97", "#b7796d"];

/** Legend buttons expose the same breakdown to keyboard and touch users. */
export function BreakdownChart({
  data,
  ariaLabel,
  valueLabel,
  format,
  isLoading,
  emptyText,
}: ReportChartProps) {
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const positiveData = data.filter((datum) => datum.value > 0);
  const total = positiveData.reduce((sum, datum) => sum + datum.value, 0);
  const selected = positiveData.find((datum) => datum.label === selectedLabel);

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (!positiveData.length)
    return <EmptyState title={emptyText ?? "No data for this period"} className="py-8" />;

  return (
    <div>
      <div className="relative h-52">
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16 text-center"
          aria-live="polite"
        >
          <span className="text-xs text-stone-500">{selected?.label ?? "Total"}</span>
          <span className="mt-1 max-w-full text-lg font-semibold break-words text-stone-900 tabular-nums">
            {format(selected?.value ?? total)}
          </span>
        </div>
        <div role="img" aria-label={ariaLabel} className="h-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={positiveData.map((datum) => ({ ...datum }))}
                dataKey="value"
                nameKey="label"
                innerRadius="73%"
                outerRadius="95%"
                paddingAngle={4}
                cornerRadius={5}
                isAnimationActive={false}
              >
                {positiveData.map((datum, index) => (
                  <Cell
                    key={datum.label}
                    fill={BREAKDOWN_COLORS[index % BREAKDOWN_COLORS.length]}
                    opacity={!selected || selected.label === datum.label ? 1 : 0.25}
                  />
                ))}
              </Pie>
              <Tooltip content={<ReportChartTooltip format={format} valueLabel={valueLabel} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
      <p className="mb-2 text-center text-xs text-stone-500">Select a category to highlight it</p>
      <ul className="space-y-1" aria-label={`${ariaLabel} breakdown`}>
        {positiveData.map((datum, index) => (
          <li key={datum.label}>
            <button
              type="button"
              aria-pressed={selected?.label === datum.label}
              onClick={() => setSelectedLabel(selected?.label === datum.label ? null : datum.label)}
              className={cn(
                "flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm transition-colors",
                selected?.label === datum.label ? "bg-brand-50" : "hover:bg-stone-50",
              )}
            >
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ background: BREAKDOWN_COLORS[index % BREAKDOWN_COLORS.length] }}
                aria-hidden
              />
              <span className="min-w-0 flex-1 text-stone-700">{datum.label}</span>
              <span className="font-medium text-stone-900 tabular-nums">{format(datum.value)}</span>
              <span className="w-10 text-right text-xs text-stone-500 tabular-nums">
                {Math.round((datum.value / total) * 100)}%
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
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
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
        >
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
