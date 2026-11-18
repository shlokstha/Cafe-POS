import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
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
  expenseInclude as expenseRelations,
  toExpenseDate,
  toExpenseDto,
  type CreateExpenseInput,
  type ExpenseCategoryInput,
  type ExpenseListQuery,
  type UpdateExpenseCategoryInput,
  type UpdateExpenseInput,
} from "../models/expenses.model.js";

async function assertExpenseCategoryExists(id: string) {
  const category = await prisma.expenseCategory.findUnique({ where: { id } });
  if (!category) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "categoryId", message: "Category not found" },
    ]);
  }
}

async function findExpenseOrThrow(id: string) {
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense) throw ApiError.notFound("Expense");
  return expense;
}

export async function listExpenses(request: Request, response: Response) {
  const expenseQuery = validQuery<ExpenseListQuery>(request);
  const where: Prisma.ExpenseWhereInput = {
    ...(expenseQuery.categoryId ? { categoryId: expenseQuery.categoryId } : {}),
    ...(expenseQuery.paymentMethod ? { paymentMethod: expenseQuery.paymentMethod } : {}),
    ...(expenseQuery.from || expenseQuery.to
      ? {
          expenseDate: {
            ...(expenseQuery.from ? { gte: toExpenseDate(expenseQuery.from) } : {}),
            ...(expenseQuery.to ? { lte: toExpenseDate(expenseQuery.to) } : {}),
          },
        }
      : {}),
    ...(expenseQuery.search
      ? {
          OR: [
            { description: { contains: expenseQuery.search, mode: "insensitive" } },
            { vendor: { contains: expenseQuery.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [matchingExpenses, total, expenseAmountTotals] = await prisma.$transaction([
    prisma.expense.findMany({
      where,
      include: expenseRelations,
      orderBy: [{ [expenseQuery.sortBy]: expenseQuery.sortOrder }, { createdAt: "desc" }],
      ...paginate(expenseQuery),
    }),
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
  ]);
  // The total of the filtered set is returned next to `meta`.
  sendPaginatedResponse(response, matchingExpenses.map(toExpenseDto), total, expenseQuery, "Expenses retrieved successfully", {
    totalAmount: toMoneyString(money(expenseAmountTotals._sum.amount)),
  });
}

export async function createExpense(request: Request, response: Response) {
  const input = validBody<CreateExpenseInput>(request);
  await assertExpenseCategoryExists(input.categoryId);
  const expense = await prisma.expense.create({
    data: {
      ...input,
      expenseDate: toExpenseDate(input.expenseDate),
      createdById: currentUser(request).id,
    },
    include: expenseRelations,
  });
  const metadata = { amount: input.amount, description: input.description };
  await audit(request, "expense.created", "Expense", expense.id, metadata);
  sendCreatedResponse(response, toExpenseDto(expense), "Expense recorded");
}

export async function updateExpense(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateExpenseInput>(request);
  const existing = await findExpenseOrThrow(id);
  if (input.categoryId) await assertExpenseCategoryExists(input.categoryId);
  const expense = await prisma.expense.update({
    where: { id },
    data: {
      ...input,
      ...(input.expenseDate ? { expenseDate: toExpenseDate(input.expenseDate) } : {}),
    },
    include: expenseRelations,
  });
  await audit(request, "expense.updated", "Expense", id, {
    fields: Object.keys(input),
    ...(input.amount ? { from: existing.amount.toFixed(2), to: input.amount } : {}),
  });
  sendSuccessResponse(response, toExpenseDto(expense), "Expense updated");
}

export async function deleteExpense(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const existing = await findExpenseOrThrow(id);
  await prisma.expense.delete({ where: { id } });
  await audit(request, "expense.deleted", "Expense", id, {
    amount: existing.amount.toFixed(2),
    description: existing.description,
  });
  sendSuccessResponse(response, null, "Expense deleted");
}

// ─── Expense categories ──────────────────────────────────────────────────────

export async function listExpenseCategories(_request: Request, response: Response) {
  const expenseCategories = await prisma.expenseCategory.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { expenses: true } } },
  });
  sendSuccessResponse(
    response,
    expenseCategories.map(({ _count, ...expenseCategory }) => ({ ...expenseCategory, expenseCount: _count.expenses })),
    "Expense categories retrieved",
  );
}

export async function createExpenseCategory(request: Request, response: Response) {
  const category = await prisma.expenseCategory.create({
    data: validBody<ExpenseCategoryInput>(request),
  });
  sendCreatedResponse(response, category, "Expense category created");
}

export async function updateExpenseCategory(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateExpenseCategoryInput>(request);
  if (!(await prisma.expenseCategory.findUnique({ where: { id } }))) {
    throw ApiError.notFound("Expense category");
  }
  const category = await prisma.expenseCategory.update({ where: { id }, data: input });
  sendSuccessResponse(response, category, "Expense category updated");
}
