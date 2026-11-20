import { useState } from "react";
import type { DateRange } from "@/components/common/date-range-filter";
import { useFormatters } from "@/features/settings";
import type { OrderType } from "@/types/api";

export function useReportFilters() {
  const { today } = useFormatters();
  const todayDate = today();
  const [range, setRange] = useState<DateRange>({
    from: `${todayDate.slice(0, 8)}01`,
    to: todayDate,
  });
  const [orderType, setOrderType] = useState<OrderType | "">("");

  return {
    range,
    onRangeChange: setRange,
    today: todayDate,
    orderType,
    onOrderTypeChange: setOrderType,
    queryParams: { ...range, orderType: orderType || undefined },
  };
}
