import { Prisma, type OrderType } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { Decimal, money, toMoneyString } from "../lib/money.js";
import { calculateProfitLoss } from "../lib/profit-loss.js";
import { sendSuccessResponse, validQuery } from "../lib/http.js";
import { zonedDay, zonedDayRange } from "../lib/time.js";
import type { ProductReportQuery, RangeQuery, SalesQuery } from "../models/reports.model.js";
import { getSettings } from "../models/settings.model.js";

/*
 * Metric definitions (all amounts in the business currency)
 * ─────────────────────────────────────────────────────────
 * Sales figures come from COMPLETED orders, dated by completion time.
 *   Gross sales      Σ order subtotals — item prices incl. add-ons, before discounts, tax, service, delivery
 *   Discounts        Σ order-level discounts
 *   Net sales        Gross sales − Discounts  (revenue before tax, service charge and delivery fees)
 *   Service charges  Σ service charges collected on orders
 *   Tax              Σ tax charged on orders
 *   Delivery fees    Σ delivery fees
 *   Total billed     Net sales + Service charges + Tax + Delivery fees
 *   Avg order value  Net sales ÷ number of completed orders
 * Money movement is dated by when it happened:
 *   Collections      Σ payments recorded in the period (any order status)
 *   Refunds          Σ refunds issued in the period
 *   Net collections  Collections − Refunds
 *   Expenses         Σ expenses whose expense date falls in the period
 *   Inventory costs  Σ purchase costs whose purchase date falls in the period
 * Product/category figures use item line totals (before order-level discounts).
 */

async function resolveReportRange(reportQuery: { from?: string; to?: string }) {
  const settings = await getSettings();
  const today = zonedDay(new Date(), settings.timezone);
  const from = reportQuery.from ?? reportQuery.to ?? today;
  const to = reportQuery.to ?? (reportQuery.from && reportQuery.from > today ? reportQuery.from : today);
  return { from, to, tz: settings.timezone, range: zonedDayRange(from, to, settings.timezone) };
}

const orderTypeSqlFilter = (orderType?: OrderType) =>
  orderType ? Prisma.sql`AND o."type" = ${orderType}::"OrderType"` : Prisma.empty;
const formatReportMoney = (amount: Prisma.Decimal | Decimal | number | null | undefined) =>
  toMoneyString(money(amount ?? 0));

// ─── Report queries ──────────────────────────────────────────────────────────

async function dashboardReport(reportQuery: RangeQuery) {
  const { from, to, range } = await resolveReportRange(reportQuery);
  const completedOrderFilter: Prisma.OrderWhereInput = {
    status: "COMPLETED",
    completedAt: range,
    ...(reportQuery.orderType ? { type: reportQuery.orderType } : {}),
  };

  const [sales, salesByOrderType, payments, refunds, expenses, inventoryPurchases, cancelledOrderCount, openOrderCount] = await Promise.all([
    prisma.order.aggregate({
      where: completedOrderFilter,
      _count: true,
      _sum: {
        subtotal: true,
        discountAmount: true,
        serviceChargeAmount: true,
        taxAmount: true,
        deliveryFee: true,
        total: true,
      },
    }),
    prisma.order.groupBy({
      by: ["type"],
      where: completedOrderFilter,
      _count: true,
      _sum: { subtotal: true, discountAmount: true, total: true },
    }),
    prisma.payment.groupBy({
      by: ["method"],
      where: { createdAt: range },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.refund.aggregate({
      where: { createdAt: range },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: {
        expenseDate: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) },
      },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.inventoryPurchase.aggregate({
      where: {
        purchaseDate: { gte: new Date(`${from}T00:00:00Z`), lte: new Date(`${to}T00:00:00Z`) },
      },
      _count: true,
      _sum: { totalCost: true },
    }),
    prisma.order.count({ where: { status: "CANCELLED", cancelledAt: range } }),
    prisma.order.count({ where: { status: { in: ["OPEN", "HELD"] } } }),
  ]);

  const grossSales = money(sales._sum.subtotal);
  const discounts = money(sales._sum.discountAmount);
  const netSales = grossSales.minus(discounts);
  const collections = payments.reduce((collectedAmount, paymentTotals) => collectedAmount.plus(money(paymentTotals._sum.amount)), new Decimal(0));
  const refunded = money(refunds._sum.amount);

  const [topProducts, salesTrend, cashiers] = await Promise.all([
    productReport({ from, to, orderType: reportQuery.orderType, limit: 5 }).then((productReportResult) => productReportResult.products),
    salesReport({ from, to, orderType: reportQuery.orderType, groupBy: "day" }).then((salesReportResult) => salesReportResult.series),
    cashierReport({ from, to, orderType: reportQuery.orderType }),
  ]);

  return {
    range: { from, to },
    summary: {
      orders: sales._count,
      grossSales: formatReportMoney(grossSales),
      discounts: formatReportMoney(discounts),
      netSales: formatReportMoney(netSales),
      serviceCharges: formatReportMoney(sales._sum.serviceChargeAmount),
      tax: formatReportMoney(sales._sum.taxAmount),
      deliveryFees: formatReportMoney(sales._sum.deliveryFee),
      totalBilled: formatReportMoney(sales._sum.total),
      averageOrderValue: formatReportMoney(sales._count ? netSales.div(sales._count) : 0),
      collections: formatReportMoney(collections),
      refunds: formatReportMoney(refunded),
      refundCount: refunds._count,
      netCollections: formatReportMoney(collections.minus(refunded)),
      expenses: formatReportMoney(expenses._sum.amount),
      expenseCount: expenses._count,
      inventoryPurchases: formatReportMoney(inventoryPurchases._sum.totalCost),
      inventoryPurchaseCount: inventoryPurchases._count,
      cancelledOrders: cancelledOrderCount,
      openOrders: openOrderCount,
    },
    byOrderType: salesByOrderType.map((orderTypeTotals) => ({
      type: orderTypeTotals.type,
      orders: orderTypeTotals._count,
      netSales: formatReportMoney(money(orderTypeTotals._sum.subtotal).minus(money(orderTypeTotals._sum.discountAmount))),
      totalBilled: formatReportMoney(orderTypeTotals._sum.total),
    })),
    byPaymentMethod: payments.map((paymentTotals) => ({
      method: paymentTotals.method,
      count: paymentTotals._count,
      amount: formatReportMoney(paymentTotals._sum.amount),
    })),
    topProducts,
    salesTrend,
    cashiers,
  };
}

async function salesReport(reportQuery: SalesQuery) {
  const { from, to, tz: timezone, range } = await resolveReportRange(reportQuery);
  const salesBuckets = await prisma.$queryRaw<
    {
      bucket: Date;
      orders: number;
      gross: Prisma.Decimal;
      discounts: Prisma.Decimal;
      tax: Prisma.Decimal;
      total: Prisma.Decimal;
    }[]
  >`
    SELECT date_trunc(${reportQuery.groupBy}, (o."completedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timezone}) AS bucket,
           COUNT(*)::int                  AS orders,
           COALESCE(SUM(o."subtotal"), 0)       AS gross,
           COALESCE(SUM(o."discountAmount"), 0) AS discounts,
           COALESCE(SUM(o."taxAmount"), 0)      AS tax,
           COALESCE(SUM(o."total"), 0)          AS total
    FROM "Order" o
    WHERE o."status" = 'COMPLETED'
      AND o."completedAt" >= ${range.gte} AND o."completedAt" < ${range.lt}
      ${orderTypeSqlFilter(reportQuery.orderType)}
    GROUP BY 1
    ORDER BY 1`;
  return {
    range: { from, to },
    groupBy: reportQuery.groupBy,
    series: salesBuckets.map((salesBucket) => ({
      period: salesBucket.bucket.toISOString().slice(0, 10),
      orders: salesBucket.orders,
      grossSales: formatReportMoney(salesBucket.gross),
      discounts: formatReportMoney(salesBucket.discounts),
      netSales: formatReportMoney(money(salesBucket.gross).minus(money(salesBucket.discounts))),
      tax: formatReportMoney(salesBucket.tax),
      totalBilled: formatReportMoney(salesBucket.total),
    })),
  };
}

async function productReport(reportQuery: ProductReportQuery) {
  const { from, to, range } = await resolveReportRange(reportQuery);
  const categoryFilter = reportQuery.categoryId
    ? Prisma.sql`AND i."categoryId" = ${reportQuery.categoryId}::uuid`
    : Prisma.empty;
  const [products, categories] = await Promise.all([
    prisma.$queryRaw<
      {
        productId: string;
        name: string;
        category: string;
        quantity: number;
        sales: Prisma.Decimal;
        orders: number;
      }[]
    >`
      SELECT i."productId", MAX(i."productName") AS name, MAX(i."categoryName") AS category,
             SUM(i."quantity")::int AS quantity, SUM(i."lineTotal") AS sales,
             COUNT(DISTINCT i."orderId")::int AS orders
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o."status" = 'COMPLETED' AND o."completedAt" >= ${range.gte} AND o."completedAt" < ${range.lt}
        ${orderTypeSqlFilter(reportQuery.orderType)} ${categoryFilter}
      GROUP BY i."productId"
      ORDER BY sales DESC
      LIMIT ${reportQuery.limit}`,
    prisma.$queryRaw<
      { categoryId: string; name: string; quantity: number; sales: Prisma.Decimal }[]
    >`
      SELECT i."categoryId", MAX(i."categoryName") AS name,
             SUM(i."quantity")::int AS quantity, SUM(i."lineTotal") AS sales
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o."status" = 'COMPLETED' AND o."completedAt" >= ${range.gte} AND o."completedAt" < ${range.lt}
        ${orderTypeSqlFilter(reportQuery.orderType)}
      GROUP BY i."categoryId"
      ORDER BY sales DESC`,
  ]);
  return {
    range: { from, to },
    products: products.map((productSales) => ({ ...productSales, sales: formatReportMoney(productSales.sales) })),
    categories: categories.map((categorySales) => ({ ...categorySales, sales: formatReportMoney(categorySales.sales) })),
  };
}

async function paymentReport(reportQuery: RangeQuery) {
  const { from, to, range } = await resolveReportRange(reportQuery);
  const [payments, refunds] = await Promise.all([
    prisma.payment.groupBy({
      by: ["method"],
      where: { createdAt: range },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.refund.groupBy({
      by: ["method"],
      where: { createdAt: range },
      _count: true,
      _sum: { amount: true },
    }),
  ]);
  const methods = [...new Set([...payments.map((paymentTotals) => paymentTotals.method), ...refunds.map((refundTotals) => refundTotals.method)])];
  const paymentMethodSummaries = methods.map((method) => {
    const paymentTotals = payments.find((paymentTotals) => paymentTotals.method === method);
    const refundTotals = refunds.find((refundTotals) => refundTotals.method === method);
    return {
      method,
      paymentCount: paymentTotals?._count ?? 0,
      collected: formatReportMoney(paymentTotals?._sum.amount),
      refundCount: refundTotals?._count ?? 0,
      refunded: formatReportMoney(refundTotals?._sum.amount),
      net: formatReportMoney(money(paymentTotals?._sum.amount).minus(money(refundTotals?._sum.amount))),
    };
  });
  const sumPaymentMetric = (metric: "collected" | "refunded" | "net") =>
    formatReportMoney(paymentMethodSummaries.reduce((accumulatedAmount, methodSummary) => accumulatedAmount.plus(methodSummary[metric]), new Decimal(0)));
  return {
    range: { from, to },
    methods: paymentMethodSummaries,
    totals: { collected: sumPaymentMetric("collected"), refunded: sumPaymentMetric("refunded"), net: sumPaymentMetric("net") },
  };
}

/** Per-cashier: orders they created that completed, and payments they personally received. */
async function cashierReport(reportQuery: RangeQuery) {
  const { range } = await resolveReportRange(reportQuery);
  const [orders, payments, refunds, users] = await Promise.all([
    prisma.order.groupBy({
      by: ["createdById"],
      where: {
        status: "COMPLETED",
        completedAt: range,
        ...(reportQuery.orderType ? { type: reportQuery.orderType } : {}),
      },
      _count: true,
      _sum: { subtotal: true, discountAmount: true },
    }),
    prisma.payment.groupBy({
      by: ["receivedById"],
      where: { createdAt: range },
      _count: true,
      _sum: { amount: true },
    }),
    prisma.refund.groupBy({
      by: ["issuedById"],
      where: { createdAt: range },
      _sum: { amount: true },
    }),
    prisma.user.findMany({ select: { id: true, name: true, role: true } }),
  ]);
  const activeCashierIds = new Set([
    ...orders.map((orderTotals) => orderTotals.createdById),
    ...payments.map((paymentTotals) => paymentTotals.receivedById),
    ...refunds.map((refundTotals) => refundTotals.issuedById),
  ]);
  return users
    .filter((cashier) => activeCashierIds.has(cashier.id))
    .map((cashier) => {
      const cashierOrderTotals = orders.find((orderTotals) => orderTotals.createdById === cashier.id);
      const cashierPaymentTotals = payments.find((paymentTotals) => paymentTotals.receivedById === cashier.id);
      const cashierRefundTotals = refunds.find((refundTotals) => refundTotals.issuedById === cashier.id);
      return {
        user: cashier,
        orders: cashierOrderTotals?._count ?? 0,
        netSales: formatReportMoney(money(cashierOrderTotals?._sum.subtotal).minus(money(cashierOrderTotals?._sum.discountAmount))),
        paymentsCount: cashierPaymentTotals?._count ?? 0,
        collected: formatReportMoney(cashierPaymentTotals?._sum.amount),
        refundsIssued: formatReportMoney(cashierRefundTotals?._sum.amount),
      };
    })
    .sort((firstCashier, secondCashier) => Number(secondCashier.netSales) - Number(firstCashier.netSales));
}

// ─── Handlers ────────────────────────────────────────────────────────────────

/** Whole-business purchase-based estimate; intentionally ignores orderType. */
export async function getProfitLossReport(request: Request, response: Response) {
  const { from, to, range } = await resolveReportRange(validQuery<RangeQuery>(request));
  const calendarRange = {
    gte: new Date(`${from}T00:00:00.000Z`),
    lte: new Date(`${to}T00:00:00.000Z`),
  };
  const [sales, refunds, purchases, expenses] = await prisma.$transaction(
    [
      prisma.order.aggregate({
        where: { status: "COMPLETED", completedAt: range },
        _sum: {
          subtotal: true,
          discountAmount: true,
          serviceChargeAmount: true,
          deliveryFee: true,
        },
      }),
      prisma.refund.aggregate({ where: { createdAt: range }, _sum: { amount: true } }),
      prisma.inventoryPurchase.aggregate({
        where: { purchaseDate: calendarRange },
        _count: true,
        _sum: { totalCost: true },
      }),
      prisma.expense.aggregate({
        where: { expenseDate: calendarRange },
        _count: true,
        _sum: { amount: true },
      }),
    ],
    { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
  );
  sendSuccessResponse(
    response,
    {
      range: { from, to },
      ...calculateProfitLoss({
        grossSales: sales._sum.subtotal,
        discounts: sales._sum.discountAmount,
        serviceCharges: sales._sum.serviceChargeAmount,
        deliveryFees: sales._sum.deliveryFee,
        refunds: refunds._sum.amount,
        inventoryPurchases: purchases._sum.totalCost,
        operatingExpenses: expenses._sum.amount,
        purchaseCount: purchases._count,
        expenseCount: expenses._count,
      }),
    },
    "Purchase-based profit/loss estimate retrieved (not COGS; full recorded refunds deducted)",
  );
}

export async function getDashboardReport(request: Request, response: Response) {
  sendSuccessResponse(response, await dashboardReport(validQuery<RangeQuery>(request)), "Dashboard retrieved");
}

export async function getSalesReport(request: Request, response: Response) {
  sendSuccessResponse(response, await salesReport(validQuery<SalesQuery>(request)), "Sales report retrieved");
}

export async function getProductReport(request: Request, response: Response) {
  sendSuccessResponse(
    response,
    await productReport(validQuery<ProductReportQuery>(request)),
    "Product report retrieved",
  );
}

export async function getPaymentReport(request: Request, response: Response) {
  sendSuccessResponse(response, await paymentReport(validQuery<RangeQuery>(request)), "Payment report retrieved");
}

export async function getCashierReport(request: Request, response: Response) {
  sendSuccessResponse(response, await cashierReport(validQuery<RangeQuery>(request)), "Cashier report retrieved");
}
