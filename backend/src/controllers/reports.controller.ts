import { Prisma, type OrderType } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { Decimal, money, toMoneyString } from "../lib/money.js";
import { calculateProfitLoss } from "../lib/profit-loss.js";
import { sendSuccess, validQuery } from "../lib/http.js";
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

async function resolveRange(q: { from?: string; to?: string }) {
  const settings = await getSettings();
  const today = zonedDay(new Date(), settings.timezone);
  const from = q.from ?? q.to ?? today;
  const to = q.to ?? (q.from && q.from > today ? q.from : today);
  return { from, to, tz: settings.timezone, range: zonedDayRange(from, to, settings.timezone) };
}

const typeFilter = (t?: OrderType) =>
  t ? Prisma.sql`AND o."type" = ${t}::"OrderType"` : Prisma.empty;
const str = (v: Prisma.Decimal | Decimal | number | null | undefined) =>
  toMoneyString(money(v ?? 0));

// ─── Report queries ──────────────────────────────────────────────────────────

async function dashboardReport(q: RangeQuery) {
  const { from, to, range } = await resolveRange(q);
  const completed: Prisma.OrderWhereInput = {
    status: "COMPLETED",
    completedAt: range,
    ...(q.orderType ? { type: q.orderType } : {}),
  };

  const [sales, byType, payments, refunds, expenses, inventoryPurchases, cancelled, open] = await Promise.all([
    prisma.order.aggregate({
      where: completed,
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
      where: completed,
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

  const gross = money(sales._sum.subtotal);
  const discounts = money(sales._sum.discountAmount);
  const net = gross.minus(discounts);
  const collections = payments.reduce((s, p) => s.plus(money(p._sum.amount)), new Decimal(0));
  const refunded = money(refunds._sum.amount);

  const [topProducts, salesTrend, cashiers] = await Promise.all([
    productReport({ from, to, orderType: q.orderType, limit: 5 }).then((r) => r.products),
    salesReport({ from, to, orderType: q.orderType, groupBy: "day" }).then((r) => r.series),
    cashierReport({ from, to, orderType: q.orderType }),
  ]);

  return {
    range: { from, to },
    summary: {
      orders: sales._count,
      grossSales: str(gross),
      discounts: str(discounts),
      netSales: str(net),
      serviceCharges: str(sales._sum.serviceChargeAmount),
      tax: str(sales._sum.taxAmount),
      deliveryFees: str(sales._sum.deliveryFee),
      totalBilled: str(sales._sum.total),
      averageOrderValue: str(sales._count ? net.div(sales._count) : 0),
      collections: str(collections),
      refunds: str(refunded),
      refundCount: refunds._count,
      netCollections: str(collections.minus(refunded)),
      expenses: str(expenses._sum.amount),
      expenseCount: expenses._count,
      inventoryPurchases: str(inventoryPurchases._sum.totalCost),
      inventoryPurchaseCount: inventoryPurchases._count,
      cancelledOrders: cancelled,
      openOrders: open,
    },
    byOrderType: byType.map((t) => ({
      type: t.type,
      orders: t._count,
      netSales: str(money(t._sum.subtotal).minus(money(t._sum.discountAmount))),
      totalBilled: str(t._sum.total),
    })),
    byPaymentMethod: payments.map((p) => ({
      method: p.method,
      count: p._count,
      amount: str(p._sum.amount),
    })),
    topProducts,
    salesTrend,
    cashiers,
  };
}

async function salesReport(q: SalesQuery) {
  const { from, to, tz, range } = await resolveRange(q);
  const rows = await prisma.$queryRaw<
    {
      bucket: Date;
      orders: number;
      gross: Prisma.Decimal;
      discounts: Prisma.Decimal;
      tax: Prisma.Decimal;
      total: Prisma.Decimal;
    }[]
  >`
    SELECT date_trunc(${q.groupBy}, (o."completedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}) AS bucket,
           COUNT(*)::int                  AS orders,
           COALESCE(SUM(o."subtotal"), 0)       AS gross,
           COALESCE(SUM(o."discountAmount"), 0) AS discounts,
           COALESCE(SUM(o."taxAmount"), 0)      AS tax,
           COALESCE(SUM(o."total"), 0)          AS total
    FROM "Order" o
    WHERE o."status" = 'COMPLETED'
      AND o."completedAt" >= ${range.gte} AND o."completedAt" < ${range.lt}
      ${typeFilter(q.orderType)}
    GROUP BY 1
    ORDER BY 1`;
  return {
    range: { from, to },
    groupBy: q.groupBy,
    series: rows.map((r) => ({
      period: r.bucket.toISOString().slice(0, 10),
      orders: r.orders,
      grossSales: str(r.gross),
      discounts: str(r.discounts),
      netSales: str(money(r.gross).minus(money(r.discounts))),
      tax: str(r.tax),
      totalBilled: str(r.total),
    })),
  };
}

async function productReport(q: ProductReportQuery) {
  const { from, to, range } = await resolveRange(q);
  const categoryFilter = q.categoryId
    ? Prisma.sql`AND i."categoryId" = ${q.categoryId}::uuid`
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
        ${typeFilter(q.orderType)} ${categoryFilter}
      GROUP BY i."productId"
      ORDER BY sales DESC
      LIMIT ${q.limit}`,
    prisma.$queryRaw<
      { categoryId: string; name: string; quantity: number; sales: Prisma.Decimal }[]
    >`
      SELECT i."categoryId", MAX(i."categoryName") AS name,
             SUM(i."quantity")::int AS quantity, SUM(i."lineTotal") AS sales
      FROM "OrderItem" i JOIN "Order" o ON o.id = i."orderId"
      WHERE o."status" = 'COMPLETED' AND o."completedAt" >= ${range.gte} AND o."completedAt" < ${range.lt}
        ${typeFilter(q.orderType)}
      GROUP BY i."categoryId"
      ORDER BY sales DESC`,
  ]);
  return {
    range: { from, to },
    products: products.map((p) => ({ ...p, sales: str(p.sales) })),
    categories: categories.map((c) => ({ ...c, sales: str(c.sales) })),
  };
}

async function paymentReport(q: RangeQuery) {
  const { from, to, range } = await resolveRange(q);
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
  const methods = [...new Set([...payments.map((p) => p.method), ...refunds.map((r) => r.method)])];
  const rows = methods.map((method) => {
    const p = payments.find((x) => x.method === method);
    const r = refunds.find((x) => x.method === method);
    return {
      method,
      paymentCount: p?._count ?? 0,
      collected: str(p?._sum.amount),
      refundCount: r?._count ?? 0,
      refunded: str(r?._sum.amount),
      net: str(money(p?._sum.amount).minus(money(r?._sum.amount))),
    };
  });
  const total = (k: "collected" | "refunded" | "net") =>
    str(rows.reduce((s, r) => s.plus(r[k]), new Decimal(0)));
  return {
    range: { from, to },
    methods: rows,
    totals: { collected: total("collected"), refunded: total("refunded"), net: total("net") },
  };
}

/** Per-cashier: orders they created that completed, and payments they personally received. */
async function cashierReport(q: RangeQuery) {
  const { range } = await resolveRange(q);
  const [orders, payments, refunds, users] = await Promise.all([
    prisma.order.groupBy({
      by: ["createdById"],
      where: {
        status: "COMPLETED",
        completedAt: range,
        ...(q.orderType ? { type: q.orderType } : {}),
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
  const ids = new Set([
    ...orders.map((o) => o.createdById),
    ...payments.map((p) => p.receivedById),
    ...refunds.map((r) => r.issuedById),
  ]);
  return users
    .filter((u) => ids.has(u.id))
    .map((u) => {
      const o = orders.find((x) => x.createdById === u.id);
      const p = payments.find((x) => x.receivedById === u.id);
      const r = refunds.find((x) => x.issuedById === u.id);
      return {
        user: u,
        orders: o?._count ?? 0,
        netSales: str(money(o?._sum.subtotal).minus(money(o?._sum.discountAmount))),
        paymentsCount: p?._count ?? 0,
        collected: str(p?._sum.amount),
        refundsIssued: str(r?._sum.amount),
      };
    })
    .sort((a, b) => Number(b.netSales) - Number(a.netSales));
}

// ─── Handlers ────────────────────────────────────────────────────────────────

/** Whole-business purchase-based estimate; intentionally ignores orderType. */
export async function profitLoss(req: Request, res: Response) {
  const { from, to, range } = await resolveRange(validQuery<RangeQuery>(req));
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
  sendSuccess(
    res,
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

export async function dashboard(req: Request, res: Response) {
  sendSuccess(res, await dashboardReport(validQuery<RangeQuery>(req)), "Dashboard retrieved");
}

export async function sales(req: Request, res: Response) {
  sendSuccess(res, await salesReport(validQuery<SalesQuery>(req)), "Sales report retrieved");
}

export async function products(req: Request, res: Response) {
  sendSuccess(
    res,
    await productReport(validQuery<ProductReportQuery>(req)),
    "Product report retrieved",
  );
}

export async function payments(req: Request, res: Response) {
  sendSuccess(res, await paymentReport(validQuery<RangeQuery>(req)), "Payment report retrieved");
}

export async function cashiers(req: Request, res: Response) {
  sendSuccess(res, await cashierReport(validQuery<RangeQuery>(req)), "Cashier report retrieved");
}
