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
const GRID = "#e7e5e4"; // stone-200
const TICK = { fill: "#78716c", fontSize: 12 }; // stone-500

const compact = (v: number) =>
  new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v);

export interface ChartDatum {
  label: string;
  value: number;
}

function TooltipBox({
  active,
  payload,
  format,
  valueLabel,
}: {
  active?: boolean;
  payload?: { payload: ChartDatum }[];
  format: (v: number) => string;
  valueLabel: string;
}) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return (
    <div className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-medium text-stone-900">{d.label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-stone-600">
        <span className="size-2 rounded-full" style={{ background: CHART_COLOR }} aria-hidden />
        {valueLabel}:{" "}
        <span className="font-medium text-stone-900 tabular-nums">{format(d.value)}</span>
      </p>
    </div>
  );
}

interface ChartProps {
  data: ChartDatum[];
  ariaLabel: string;
  valueLabel: string;
  format: (v: number) => string;
  height?: number;
  isLoading?: boolean;
  emptyText?: string;
}

function Frame({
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
  data,
  ariaLabel,
  valueLabel,
  format,
  height = 260,
  isLoading,
  emptyText,
}: ChartProps) {
  const empty = data.length === 0 || data.every((d) => d.value === 0);
  return (
    <Frame
      isLoading={isLoading}
      empty={empty}
      emptyText={emptyText}
      height={height}
      ariaLabel={ariaLabel}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="label"
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            minTickGap={16}
          />
          <YAxis tick={TICK} tickLine={false} axisLine={false} tickFormatter={compact} width={48} />
          <Tooltip
            cursor={{ stroke: "#a8a29e", strokeWidth: 1 }}
            content={<TooltipBox format={format} valueLabel={valueLabel} />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={CHART_COLOR}
            strokeWidth={2}
            fill={CHART_COLOR}
            fillOpacity={0.1}
            dot={
              data.length <= 31
                ? { r: 4, fill: CHART_COLOR, stroke: "#fff", strokeWidth: 2 }
                : false
            }
            activeDot={{ r: 5, fill: CHART_COLOR, stroke: "#fff", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </Frame>
  );
}

/** Horizontal bars — best for ranking categories with readable labels. */
export function HBarChart({
  data,
  ariaLabel,
  valueLabel,
  format,
  isLoading,
  emptyText,
}: ChartProps) {
  const empty = data.length === 0 || data.every((d) => d.value === 0);
  const height = Math.max(120, data.length * 40 + 24);
  return (
    <Frame
      isLoading={isLoading}
      empty={empty}
      emptyText={emptyText}
      height={height}
      ariaLabel={ariaLabel}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis
            type="number"
            tick={TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={compact}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={TICK}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            width={110}
          />
          <Tooltip
            cursor={{ fill: "#f5f5f4" }}
            content={<TooltipBox format={format} valueLabel={valueLabel} />}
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
    </Frame>
  );
}
