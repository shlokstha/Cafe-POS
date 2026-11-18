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
  const customerOrdersQuery = useCustomerOrders(customerId, { page, limit });

  if (customerOrdersQuery.isLoading) {
    return (
      <div className="space-y-2 p-5">
        {Array.from({ length: 4 }, (_, itemIndex) => (
          <Skeleton key={itemIndex} className="h-8 w-full" />
        ))}
      </div>
    );
  }
  if (customerOrdersQuery.error) return <ErrorState error={customerOrdersQuery.error} onRetry={() => void customerOrdersQuery.refetch()} />;
  if (!customerOrdersQuery.data?.items.length) return <EmptyState title="No orders yet" />;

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
            {customerOrdersQuery.data.items.map((customerOrder) => (
              <tr key={customerOrder.id}>
                <td className="px-4 py-3">
                  <Link
                    to={`/orders/${customerOrder.id}`}
                    className="text-brand-700 font-medium hover:underline"
                  >
                    {customerOrder.orderNumber}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <OrderTypeBadge type={customerOrder.type} />
                </td>
                <td className="px-4 py-3">
                  <OrderStatusBadge status={customerOrder.status} />
                </td>
                <td className="px-4 py-3">
                  <PaymentStatusBadge status={customerOrder.paymentStatus} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{money(customerOrder.total)}</td>
                <td className="px-4 py-3 whitespace-nowrap">
                  {formatDateTime(customerOrder.createdAt, timeZone)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DataTablePagination
        meta={customerOrdersQuery.data.meta}
        page={page}
        limit={limit}
        onPageChange={setPage}
        onLimitChange={(pageLimit) => {
          setLimit(pageLimit);
          setPage(1);
        }}
      />
    </>
  );
}
