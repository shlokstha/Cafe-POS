import { useState } from "react";
import { PageHeader } from "@/components/common/page-header";
import type { DateRange } from "@/components/common/date-range-filter";
import { SegmentedControl } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import type { OrderType } from "@/types/api";
import { CashiersTab } from "../components/cashiers-tab";
import { MetricDefinitionsPanel } from "../components/metric-definitions-panel";
import { PaymentsTab } from "../components/payments-tab";
import { ProductsTab } from "../components/products-tab";
import { ProfitLossTab } from "../components/profit-loss-tab";
import { ReportFilters } from "../components/report-filters";
import { SalesTab } from "../components/sales-tab";

type ReportTab = "sales" | "profit-loss" | "products" | "payments" | "cashiers";

export default function ReportsPage() {
  const { today } = useFormatters();
  const todayDate = today();
  const [tab, setTab] = useState<ReportTab>("sales");
  const [range, setRange] = useState<DateRange>({ from: `${todayDate.slice(0, 8)}01`, to: todayDate });
  const [orderType, setOrderType] = useState<OrderType | "">("");
  const reportQueryParams = { from: range.from, to: range.to, orderType: orderType || undefined };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Sales, purchase costs, profit / loss, payment collections and staff performance."
      />
      <div className="mb-6 space-y-4">
        <ReportFilters
          range={range}
          onRangeChange={setRange}
          today={todayDate}
          orderType={tab === "profit-loss" ? "" : orderType}
          onOrderTypeChange={setOrderType}
          orderTypeDisabled={tab === "payments" || tab === "profit-loss"}
        />
        <SegmentedControl<ReportTab>
          ariaLabel="Report"
          value={tab}
          onChange={setTab}
          size="lg"
          className="w-full sm:w-auto"
          options={[
            { value: "sales", label: "Sales" },
            { value: "profit-loss", label: "Profit / Loss" },
            { value: "products", label: "Products" },
            { value: "payments", label: "Payments" },
            { value: "cashiers", label: "Staff" },
          ]}
        />
      </div>
      <section aria-live="polite">
        {tab === "sales" && <SalesTab range={reportQueryParams} />}
        {tab === "profit-loss" && <ProfitLossTab range={range} />}
        {tab === "products" && <ProductsTab range={reportQueryParams} />}
        {tab === "payments" && <PaymentsTab range={reportQueryParams} />}
        {tab === "cashiers" && <CashiersTab range={reportQueryParams} />}
      </section>
      <div className="mt-6">
        <MetricDefinitionsPanel />
      </div>
    </>
  );
}
