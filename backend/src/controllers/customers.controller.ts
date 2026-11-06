import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import {
  ApiError,
  sendCreated,
  sendPage,
  sendSuccess,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { money, toMoneyString } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import {
  customerWithCount as include,
  toCustomerDto,
  type CreateCustomerInput,
  type CustomerListQuery,
  type CustomerOrdersQuery,
  type CustomerSearchQuery,
  type UpdateCustomerInput,
} from "../models/customers.model.js";

async function assertPhoneFree(phone: string | null | undefined, excludeId?: string) {
  if (!phone) return;
  const clash = await prisma.customer.findFirst({
    where: { phone, ...(excludeId ? { id: { not: excludeId } } : {}) },
  });
  if (clash) {
    throw ApiError.conflict("A customer with this phone number already exists", [
      { field: "phone", message: "Already registered" },
    ]);
  }
}

export async function list(req: Request, res: Response) {
  const query = validQuery<CustomerListQuery>(req);
  const where: Prisma.CustomerWhereInput = query.search
    ? {
        OR: [
          { name: { contains: query.search, mode: "insensitive" } },
          { phone: { contains: query.search } },
          { email: { contains: query.search, mode: "insensitive" } },
        ],
      }
    : {};
  const [rows, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      include,
      orderBy: { [query.sortBy]: query.sortOrder },
      ...paginate(query),
    }),
    prisma.customer.count({ where }),
  ]);
  sendPage(res, rows.map(toCustomerDto), total, query, "Customers retrieved successfully");
}

/** Quick lookup for the POS customer picker. */
export async function search(req: Request, res: Response) {
  const { q } = validQuery<CustomerSearchQuery>(req);
  const rows = await prisma.customer.findMany({
    where: {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { phone: { contains: q.replace(/[\s-]/g, "") } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });
  sendSuccess(
    res,
    rows.map((c) => toCustomerDto(c)),
    "Customers found",
  );
}

export async function get(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const customer = await prisma.customer.findUnique({ where: { id }, include });
  if (!customer) throw ApiError.notFound("Customer");
  const spent = await prisma.order.aggregate({
    where: { customerId: id, status: "COMPLETED" },
    _sum: { total: true, amountRefunded: true },
  });
  // Lifetime value: completed order totals minus refunds.
  const totalSpent = money(spent._sum.total).minus(money(spent._sum.amountRefunded));
  sendSuccess(
    res,
    { ...toCustomerDto(customer), totalSpent: toMoneyString(totalSpent) },
    "Customer retrieved",
  );
}

export async function orders(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const query = validQuery<CustomerOrdersQuery>(req);
  const where = { customerId: id };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        type: true,
        status: true,
        paymentStatus: true,
        total: true,
        createdAt: true,
      },
      ...paginate(query),
    }),
    prisma.order.count({ where }),
  ]);
  const data = rows.map((o) => ({ ...o, total: toMoneyString(o.total) }));
  sendPage(res, data, total, query, "Customer orders retrieved");
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateCustomerInput>(req);
  await assertPhoneFree(input.phone);
  const customer = await prisma.customer.create({ data: input, include });
  sendCreated(res, toCustomerDto(customer), "Customer created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateCustomerInput>(req);
  if (!(await prisma.customer.findUnique({ where: { id } }))) throw ApiError.notFound("Customer");
  await assertPhoneFree(input.phone, id);
  const customer = await prisma.customer.update({ where: { id }, data: input, include });
  sendSuccess(res, toCustomerDto(customer), "Customer updated");
}
