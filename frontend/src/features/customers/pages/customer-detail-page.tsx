import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Pencil } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { Button, Card, CardBody, CardHeader } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { formatDate } from "@/lib/format";
import { CustomerDialog } from "../components/customer-dialog";
import { CustomerOrderHistory } from "../components/customer-order-history";
import { useCustomer } from "../hooks/use-customers";

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { money } = useFormatters();
  const customerQuery = useCustomer(id);
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);

  if (customerQuery.isLoading) return <PageLoader />;
  if (customerQuery.error || !customerQuery.data)
    return <ErrorState error={customerQuery.error} onRetry={() => void customerQuery.refetch()} />;
  const customer = customerQuery.data;

  const rows: [string, string][] = [
    ["Phone", customer.phone ?? "—"],
    ["Email", customer.email ?? "—"],
    ["Address", customer.address ?? "—"],
    ["Customer since", formatDate(customer.createdAt)],
    ["Orders", String(customer.orderCount)],
  ];

  return (
    <>
      <Link
        to="/customers"
        className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="size-4" />
        Customers
      </Link>
      <PageHeader
        title={customer.name}
        actions={
          can("customers:write") && (
            <Button variant="outline" onClick={() => setIsEditingCustomer(true)}>
              <Pencil className="size-4" />
              Edit
            </Button>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Profile" />
          <CardBody className="space-y-3 text-sm">
            <div className="bg-brand-50 rounded-lg px-3 py-2">
              <p className="text-brand-800 text-xs">Lifetime spend</p>
              <p className="text-brand-800 text-xl font-semibold tabular-nums">
                {money(customer.totalSpent)}
              </p>
            </div>
            <dl className="space-y-2">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-stone-500">{label}</dt>
                  <dd className="text-right font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
            {customer.notes && (
              <div>
                <p className="text-stone-500">Notes</p>
                <p className="mt-1 whitespace-pre-wrap">{customer.notes}</p>
              </div>
            )}
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Order history" />
          <CustomerOrderHistory customerId={customer.id} />
        </Card>
      </div>
      <CustomerDialog open={isEditingCustomer} customer={customer} onClose={() => setIsEditingCustomer(false)} />
    </>
  );
}
