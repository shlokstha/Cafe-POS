import { useState } from "react";
import { Link } from "react-router";
import {
  OrderStatusBadge,
  OrderTypeBadge,
  PaymentStatusBadge,
} from "@/components/common/status-badges";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { DataTablePagination } from "@/components/tables";
import { Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { formatDateTime } from "@/lib/format";
import { useCustomerOrders } from "../hooks/use-customers";

export function CustomerOrderHistory({ customerId }: { customerId: string }) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const { money, timeZone } = useFormatters();
  const query = useCustomerOrders(customerId, { page, limit });

  if (query.isLoading) {
    return (
      <div className="space-y-2 p-5">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-full" />
        ))}
      </div>
    );
  }
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data?.items.length) return <EmptyState title="No orders yet" />;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <caption className="sr-only">Order history</caption>
          <thead className="bg-stone-50 text-xs text-stone-500 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">
                Order
              </th>
              <th scope="col" className="px-4 py-3">
                Type
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3">
                Payment
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                Total
              </th>
              <th scope="col" className="px-4 py-3">
                Date
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {query.data.items.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3">
                  <Link
                    to={`/orders/${o.id}`}
                    className="text-brand-700 font-medium hover:underline"
                  >
                    {o.orderNumber}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <OrderTypeBadge type={o.type} />
                </td>
                <td className="px-4 py-3">
                  <OrderStatusBadge status={o.status} />
                </td>
                <td className="px-4 py-3">
                  <PaymentStatusBadge status={o.paymentStatus} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{money(o.total)}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {formatDateTime(o.createdAt, timeZone)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DataTablePagination
        meta={query.data.meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(l) => {
          setLimit(l);
          setPage(1);
        }}
      />
    </>
  );
}
