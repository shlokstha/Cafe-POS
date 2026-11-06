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
  const query = useCustomer(id);
  const [editing, setEditing] = useState(false);

  if (query.isLoading) return <PageLoader />;
  if (query.error || !query.data)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const c = query.data;

  const rows: [string, string][] = [
    ["Phone", c.phone ?? "—"],
    ["Email", c.email ?? "—"],
    ["Address", c.address ?? "—"],
    ["Customer since", formatDate(c.createdAt)],
    ["Orders", String(c.orderCount)],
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
        title={c.name}
        actions={
          can("customers:write") && (
            <Button variant="outline" onClick={() => setEditing(true)}>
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
                {money(c.totalSpent)}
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
            {c.notes && (
              <div>
                <p className="text-stone-500">Notes</p>
                <p className="mt-1 whitespace-pre-wrap">{c.notes}</p>
              </div>
            )}
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Order history" />
          <CustomerOrderHistory customerId={c.id} />
        </Card>
      </div>
      <CustomerDialog open={editing} customer={c} onClose={() => setEditing(false)} />
    </>
  );
}
