import { useState } from "react";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Select, Skeleton } from "@/components/ui";
import { useCategoryOptions } from "@/features/categories";
import { useFormatters } from "@/features/settings";
import { useProductReport } from "../hooks/use-reports";
import type { CategoryRow, ProductRow, ReportRange } from "../types/report.types";
import { HBarChart } from "./charts";
import { METRIC_DEFINITIONS } from "./metric-definitions";
import { SimpleTable, type SimpleColumn } from "./simple-table";

export function ProductsTab({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  const categories = useCategoryOptions();
  const [categoryId, setCategoryId] = useState("");
  const [limit, setLimit] = useState(25);
  const query = useProductReport({ ...range, categoryId: categoryId || undefined, limit });
  const products = query.data?.products ?? [];
  const cats = query.data?.categories ?? [];

  const productCols: SimpleColumn<ProductRow>[] = [
    { header: "#", cell: (r) => products.indexOf(r) + 1 },
    {
      header: "Product",
      cell: (r) => <span className="font-medium text-stone-900">{r.name}</span>,
    },
    { header: "Category", cell: (r) => r.category },
    { header: "Qty sold", align: "right", cell: (r) => r.quantity },
    { header: "Orders", align: "right", cell: (r) => r.orders },
    { header: "Item sales", align: "right", cell: (r) => money(r.sales) },
  ];
  const catCols: SimpleColumn<CategoryRow>[] = [
    { header: "Category", cell: (r) => r.name },
    { header: "Qty sold", align: "right", cell: (r) => r.quantity },
    { header: "Item sales", align: "right", cell: (r) => money(r.sales) },
  ];

  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-6">
      <p className="text-sm text-stone-500">{METRIC_DEFINITIONS.productSales}</p>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Sales by category"
            description="All categories, independent of the category filter."
          />
          <CardBody>
            <HBarChart
              isLoading={query.isLoading}
              data={cats.map((c) => ({ label: c.name, value: Number(c.sales) }))}
              ariaLabel="Item sales by category; values listed in the table below"
              valueLabel="Item sales"
              format={money}
            />
          </CardBody>
          {cats.length > 0 && (
            <SimpleTable
              caption="Sales by category"
              columns={catCols}
              rows={cats}
              rowKey={(r) => r.categoryId}
            />
          )}
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader
            title="Top products"
            action={
              <div className="flex gap-2">
                <Select
                  aria-label="Category filter"
                  className="h-9 w-44"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Number of products"
                  className="h-9 w-24"
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      Top {n}
                    </option>
                  ))}
                </Select>
              </div>
            }
          />
          {query.isLoading ? (
            <CardBody>
              <Skeleton className="h-60 w-full" />
            </CardBody>
          ) : products.length === 0 ? (
            <CardBody className="text-sm text-stone-500">No products sold in this period.</CardBody>
          ) : (
            <SimpleTable
              caption="Top products by item sales"
              columns={productCols}
              rows={products}
              rowKey={(r) => r.productId}
            />
          )}
        </Card>
      </div>
    </div>
  );
}
