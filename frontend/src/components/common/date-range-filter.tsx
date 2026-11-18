import { Input } from "@/components/ui";
import { shiftDay } from "@/lib/format";

export interface DateRange {
  from: string;
  to: string;
}

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  today: string;
}

export function DateRangeFilter({ value, onChange, today }: DateRangeFilterProps) {
  const presets: { label: string; range: DateRange }[] = [
    { label: "Today", range: { from: today, to: today } },
    { label: "Yesterday", range: { from: shiftDay(today, -1), to: shiftDay(today, -1) } },
    { label: "7 days", range: { from: shiftDay(today, -6), to: today } },
    { label: "30 days", range: { from: shiftDay(today, -29), to: today } },
    { label: "This month", range: { from: `${today.slice(0, 8)}01`, to: today } },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1">
        {presets.map((preset) => {
          const active = preset.range.from === value.from && preset.range.to === value.to;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.range)}
              aria-pressed={active}
              className={
                active
                  ? "rounded-lg bg-stone-900 px-3 py-1.5 text-sm font-medium text-white"
                  : "rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
              }
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <Input
          type="date"
          aria-label="From date"
          className="h-9 w-38"
          value={value.from}
          max={value.to}
          onChange={(event) => event.target.value && onChange({ ...value, from: event.target.value })}
        />
        <span className="text-stone-400">–</span>
        <Input
          type="date"
          aria-label="To date"
          className="h-9 w-38"
          value={value.to}
          min={value.from}
          onChange={(event) => event.target.value && onChange({ ...value, to: event.target.value })}
        />
      </div>
    </div>
  );
}
