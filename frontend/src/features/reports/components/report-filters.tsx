import { DateRangeFilter, type DateRange } from "@/components/common/date-range-filter";
import { Select } from "@/components/ui";
import { ORDER_TYPE_LABEL } from "@/lib/format";
import type { OrderType } from "@/types/api";

interface ReportFiltersProps {
  range: DateRange;
  onRangeChange: (dateRange: DateRange) => void;
  today: string;
  orderType: OrderType | "";
  onOrderTypeChange: (orderType: OrderType | "") => void;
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
        title={orderTypeDisabled ? "This report covers all order types" : undefined}
        onChange={(event) => onOrderTypeChange(event.target.value as OrderType | "")}
      >
        <option value="">All order types</option>
        {(Object.keys(ORDER_TYPE_LABEL) as OrderType[]).map((orderType) => (
          <option key={orderType} value={orderType}>
            {ORDER_TYPE_LABEL[orderType]}
          </option>
        ))}
      </Select>
    </div>
  );
}
