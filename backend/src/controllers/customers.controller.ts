import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import {
  ApiError,
  sendCreatedResponse,
  sendPaginatedResponse,
  sendSuccessResponse,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { money, toMoneyString } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import {
  customerWithCount as customerRelations,
  toCustomerDto,
  type CreateCustomerInput,
  type CustomerListQuery,
  type CustomerOrdersQuery,
  type CustomerSearchQuery,
  type UpdateCustomerInput,
} from "../models/customers.model.js";

async function assertCustomerPhoneAvailable(phone: string | null | undefined, excludeId?: string) {
  if (!phone) return;
  const conflictingCustomer = await prisma.customer.findFirst({
    where: { phone, ...(excludeId ? { id: { not: excludeId } } : {}) },
  });
  if (conflictingCustomer) {
    throw ApiError.conflict("A customer with this phone number already exists", [
      { field: "phone", message: "Already registered" },
    ]);
  }
}

export async function listCustomers(request: Request, response: Response) {
  const customerQuery = validQuery<CustomerListQuery>(request);
  const where: Prisma.CustomerWhereInput = customerQuery.search
    ? {
        OR: [
          { name: { contains: customerQuery.search, mode: "insensitive" } },
          { phone: { contains: customerQuery.search } },
          { email: { contains: customerQuery.search, mode: "insensitive" } },
        ],
      }
    : {};
  const [matchingCustomers, total] = await prisma.$transaction([
    prisma.customer.findMany({
      where,
      include: customerRelations,
      orderBy: { [customerQuery.sortBy]: customerQuery.sortOrder },
      ...paginate(customerQuery),
    }),
    prisma.customer.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingCustomers.map(toCustomerDto), total, customerQuery, "Customers retrieved successfully");
}

/** Quick lookup for the POS customer picker. */
export async function searchCustomers(request: Request, response: Response) {
  const { q: searchTerm } = validQuery<CustomerSearchQuery>(request);
  const matchingCustomers = await prisma.customer.findMany({
    where: {
      OR: [
        { name: { contains: searchTerm, mode: "insensitive" } },
        { phone: { contains: searchTerm.replace(/[\s-]/g, "") } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    take: 10,
  });
  sendSuccessResponse(
    response,
    matchingCustomers.map((customer) => toCustomerDto(customer)),
    "Customers found",
  );
}

export async function getCustomer(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const customer = await prisma.customer.findUnique({ where: { id }, include: customerRelations });
  if (!customer) throw ApiError.notFound("Customer");
  const completedOrderTotals = await prisma.order.aggregate({
    where: { customerId: id, status: "COMPLETED" },
    _sum: { total: true, amountRefunded: true },
  });
  // Lifetime value: completed order totals minus refunds.
  const totalSpent = money(completedOrderTotals._sum.total).minus(money(completedOrderTotals._sum.amountRefunded));
  sendSuccessResponse(
    response,
    { ...toCustomerDto(customer), totalSpent: toMoneyString(totalSpent) },
    "Customer retrieved",
  );
}

export async function listCustomerOrders(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const customerQuery = validQuery<CustomerOrdersQuery>(request);
  const where = { customerId: id };
  const [customerOrders, total] = await prisma.$transaction([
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
      ...paginate(customerQuery),
    }),
    prisma.order.count({ where }),
  ]);
  const customerOrderDtos = customerOrders.map((customerOrder) => ({ ...customerOrder, total: toMoneyString(customerOrder.total) }));
  sendPaginatedResponse(response, customerOrderDtos, total, customerQuery, "Customer orders retrieved");
}

export async function createCustomer(request: Request, response: Response) {
  const input = validBody<CreateCustomerInput>(request);
  await assertCustomerPhoneAvailable(input.phone);
  const customer = await prisma.customer.create({ data: input, include: customerRelations });
  sendCreatedResponse(response, toCustomerDto(customer), "Customer created");
}

export async function updateCustomer(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateCustomerInput>(request);
  if (!(await prisma.customer.findUnique({ where: { id } }))) throw ApiError.notFound("Customer");
  await assertCustomerPhoneAvailable(input.phone, id);
  const customer = await prisma.customer.update({ where: { id }, data: input, include: customerRelations });
  sendSuccessResponse(response, toCustomerDto(customer), "Customer updated");
}
