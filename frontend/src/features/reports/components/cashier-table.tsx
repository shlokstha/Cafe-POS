import { RoleBadge } from "@/components/common/status-badges";
import { useFormatters } from "@/features/settings";
import type { CashierRow } from "../types/report.types";
import { SimpleTable, type SimpleColumn } from "./simple-table";

export function CashierTable({ rows }: { rows: CashierRow[] }) {
  const { money } = useFormatters();
  const columns: SimpleColumn<CashierRow>[] = [
    {
      header: "Staff",
      cell: (r) => (
        <span className="flex items-center gap-2">
          <span className="font-medium text-stone-900">{r.user.name}</span>
          <RoleBadge role={r.user.role} />
        </span>
      ),
    },
    { header: "Orders", align: "right", cell: (r) => r.orders },
    { header: "Net sales", align: "right", cell: (r) => money(r.netSales) },
    { header: "Payments taken", align: "right", cell: (r) => r.paymentsCount },
    { header: "Collected", align: "right", cell: (r) => money(r.collected) },
    { header: "Refunds issued", align: "right", cell: (r) => money(r.refundsIssued) },
  ];
  return (
    <SimpleTable
      caption="Sales and collections by staff member"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.user.id}
    />
  );
}
