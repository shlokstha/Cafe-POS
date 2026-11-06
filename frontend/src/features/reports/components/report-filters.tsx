import { DateRangeFilter, type DateRange } from "@/components/common/date-range-filter";
import { Select } from "@/components/ui";
import { ORDER_TYPE_LABEL } from "@/lib/format";
import type { OrderType } from "@/types/api";

interface ReportFiltersProps {
  range: DateRange;
  onRangeChange: (r: DateRange) => void;
  today: string;
  orderType: OrderType | "";
  onOrderTypeChange: (t: OrderType | "") => void;
  orderTypeDisabled?: boolean;
}

export function ReportFilters({
  range,
  onRangeChange,
  today,
  orderType,
  onOrderTypeChange,
  orderTypeDisabled,
}: ReportFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <DateRangeFilter value={range} onChange={onRangeChange} today={today} />
      <Select
        aria-label="Order type"
        className="h-9 w-40"
        value={orderType}
        disabled={orderTypeDisabled}
        title={orderTypeDisabled ? "Payments are not split by order type" : undefined}
        onChange={(e) => onOrderTypeChange(e.target.value as OrderType | "")}
      >
        <option value="">All order types</option>
        {(Object.keys(ORDER_TYPE_LABEL) as OrderType[]).map((t) => (
          <option key={t} value={t}>
            {ORDER_TYPE_LABEL[t]}
          </option>
        ))}
      </Select>
    </div>
  );
}
