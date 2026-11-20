import { useReportFilters } from "../hooks/use-report-filters";
import { ReportPageLayout } from "../components/report-page-layout";
import { useState } from "react";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Select, Skeleton } from "@/components/ui";
import { useCategoryOptions } from "@/features/categories";
import { useFormatters } from "@/features/settings";
import { useProductReport } from "../hooks/use-reports";
import type { CategoryRow, ProductRow, ReportRange } from "../types/report.types";
import { HorizontalBarChart } from "../components/report-charts";
import { METRIC_DEFINITIONS } from "../components/metric-definitions";
import { ReportTable, type ReportTableColumn } from "../components/report-table";

function ProductsReport({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  const categoryOptionsQuery = useCategoryOptions();
  const [categoryId, setCategoryId] = useState("");
  const [limit, setLimit] = useState(25);
  const productReportQuery = useProductReport({
    ...range,
    categoryId: categoryId || undefined,
    limit,
  });
  const productRows = productReportQuery.data?.products ?? [];
  const categoryRows = productReportQuery.data?.categories ?? [];

  const productReportColumns: ReportTableColumn<ProductRow>[] = [
    { header: "#", cell: (productRow) => productRows.indexOf(productRow) + 1 },
    {
      header: "Product",
      cell: (productRow) => <span className="font-medium text-stone-900">{productRow.name}</span>,
    },
    { header: "Category", cell: (productRow) => productRow.category },
    { header: "Qty sold", align: "right", cell: (productRow) => productRow.quantity },
    { header: "Orders", align: "right", cell: (productRow) => productRow.orders },
    { header: "Item sales", align: "right", cell: (productRow) => money(productRow.sales) },
  ];
  const categoryReportColumns: ReportTableColumn<CategoryRow>[] = [
    { header: "Category", cell: (categoryRow) => categoryRow.name },
    { header: "Qty sold", align: "right", cell: (categoryRow) => categoryRow.quantity },
    { header: "Item sales", align: "right", cell: (categoryRow) => money(categoryRow.sales) },
  ];

  if (productReportQuery.error)
    return (
      <ErrorState
        error={productReportQuery.error}
        onRetry={() => void productReportQuery.refetch()}
      />
    );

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
            <HorizontalBarChart
              isLoading={productReportQuery.isLoading}
              data={categoryRows.map((categoryRow) => ({
                label: categoryRow.name,
                value: Number(categoryRow.sales),
              }))}
              ariaLabel="Item sales by category; values listed in the table below"
              valueLabel="Item sales"
              format={money}
            />
          </CardBody>
          {categoryRows.length > 0 && (
            <ReportTable
              caption="Sales by category"
              columns={categoryReportColumns}
              rows={categoryRows}
              rowKey={(categoryRow) => categoryRow.categoryId}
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
                  onChange={(event) => setCategoryId(event.target.value)}
                >
                  <option value="">All categories</option>
                  {categoryOptionsQuery.data?.map((categoryOption) => (
                    <option key={categoryOption.id} value={categoryOption.id}>
                      {categoryOption.name}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Number of products"
                  className="h-9 w-24"
                  value={limit}
                  onChange={(event) => setLimit(Number(event.target.value))}
                >
                  {[10, 25, 50, 100].map((productLimit) => (
                    <option key={productLimit} value={productLimit}>
                      Top {productLimit}
                    </option>
                  ))}
                </Select>
              </div>
            }
          />
          {productReportQuery.isLoading ? (
            <CardBody>
              <Skeleton className="h-60 w-full" />
            </CardBody>
          ) : productRows.length === 0 ? (
            <CardBody className="text-sm text-stone-500">No products sold in this period.</CardBody>
          ) : (
            <ReportTable
              caption="Top products by item sales"
              columns={productReportColumns}
              rows={productRows}
              rowKey={(productRow) => productRow.productId}
            />
          )}
        </Card>
      </div>
    </div>
  );
}

export default function ProductsReportPage() {
  const filters = useReportFilters();

  return (
    <ReportPageLayout
      title="Products Report"
      description="Product sales and best-selling menu items."
      filters={filters}
    >
      <ProductsReport range={filters.queryParams} />
    </ReportPageLayout>
  );
}
