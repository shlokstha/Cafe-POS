import { RoleBadge } from "@/components/common/status-badges";
import { useFormatters } from "@/features/settings";
import type { CashierRow } from "../types/report.types";
import { ReportTable, type ReportTableColumn } from "./report-table";

export function CashierTable({ rows }: { rows: CashierRow[] }) {
  const { money } = useFormatters();
  const columns: ReportTableColumn<CashierRow>[] = [
    {
      header: "Staff",
      cell: (cashierRow) => (
        <span className="flex items-center gap-2">
          <span className="font-medium text-stone-900">{cashierRow.user.name}</span>
          <RoleBadge role={cashierRow.user.role} />
        </span>
      ),
    },
    { header: "Orders", align: "right", cell: (cashierRow) => cashierRow.orders },
    { header: "Net sales", align: "right", cell: (cashierRow) => money(cashierRow.netSales) },
    { header: "Payments taken", align: "right", cell: (cashierRow) => cashierRow.paymentsCount },
    { header: "Collected", align: "right", cell: (cashierRow) => money(cashierRow.collected) },
    { header: "Refunds issued", align: "right", cell: (cashierRow) => money(cashierRow.refundsIssued) },
  ];
  return (
    <ReportTable
      caption="Sales and collections by staff member"
      columns={columns}
      rows={rows}
      rowKey={(cashierRow) => cashierRow.user.id}
    />
  );
}
