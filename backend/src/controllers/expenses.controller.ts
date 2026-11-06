import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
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
  expenseInclude as include,
  toExpenseDate,
  toExpenseDto,
  type CreateExpenseInput,
  type ExpenseCategoryInput,
  type ExpenseListQuery,
  type UpdateExpenseCategoryInput,
  type UpdateExpenseInput,
} from "../models/expenses.model.js";

async function assertCategory(id: string) {
  const category = await prisma.expenseCategory.findUnique({ where: { id } });
  if (!category) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "categoryId", message: "Category not found" },
    ]);
  }
}

async function findOrThrow(id: string) {
  const expense = await prisma.expense.findUnique({ where: { id } });
  if (!expense) throw ApiError.notFound("Expense");
  return expense;
}

export async function list(req: Request, res: Response) {
  const query = validQuery<ExpenseListQuery>(req);
  const where: Prisma.ExpenseWhereInput = {
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.paymentMethod ? { paymentMethod: query.paymentMethod } : {}),
    ...(query.from || query.to
      ? {
          expenseDate: {
            ...(query.from ? { gte: toExpenseDate(query.from) } : {}),
            ...(query.to ? { lte: toExpenseDate(query.to) } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { description: { contains: query.search, mode: "insensitive" } },
            { vendor: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total, sum] = await prisma.$transaction([
    prisma.expense.findMany({
      where,
      include,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { createdAt: "desc" }],
      ...paginate(query),
    }),
    prisma.expense.count({ where }),
    prisma.expense.aggregate({ where, _sum: { amount: true } }),
  ]);
  // The total of the filtered set is returned next to `meta`.
  sendPage(res, rows.map(toExpenseDto), total, query, "Expenses retrieved successfully", {
    totalAmount: toMoneyString(money(sum._sum.amount)),
  });
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateExpenseInput>(req);
  await assertCategory(input.categoryId);
  const expense = await prisma.expense.create({
    data: {
      ...input,
      expenseDate: toExpenseDate(input.expenseDate),
      createdById: currentUser(req).id,
    },
    include,
  });
  const metadata = { amount: input.amount, description: input.description };
  await audit(req, "expense.created", "Expense", expense.id, metadata);
  sendCreated(res, toExpenseDto(expense), "Expense recorded");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateExpenseInput>(req);
  const existing = await findOrThrow(id);
  if (input.categoryId) await assertCategory(input.categoryId);
  const expense = await prisma.expense.update({
    where: { id },
    data: {
      ...input,
      ...(input.expenseDate ? { expenseDate: toExpenseDate(input.expenseDate) } : {}),
    },
    include,
  });
  await audit(req, "expense.updated", "Expense", id, {
    fields: Object.keys(input),
    ...(input.amount ? { from: existing.amount.toFixed(2), to: input.amount } : {}),
  });
  sendSuccess(res, toExpenseDto(expense), "Expense updated");
}

export async function remove(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const existing = await findOrThrow(id);
  await prisma.expense.delete({ where: { id } });
  await audit(req, "expense.deleted", "Expense", id, {
    amount: existing.amount.toFixed(2),
    description: existing.description,
  });
  sendSuccess(res, null, "Expense deleted");
}

// ─── Expense categories ──────────────────────────────────────────────────────

export async function listCategories(_req: Request, res: Response) {
  const rows = await prisma.expenseCategory.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { expenses: true } } },
  });
  sendSuccess(
    res,
    rows.map(({ _count, ...c }) => ({ ...c, expenseCount: _count.expenses })),
    "Expense categories retrieved",
  );
}

export async function createCategory(req: Request, res: Response) {
  const category = await prisma.expenseCategory.create({
    data: validBody<ExpenseCategoryInput>(req),
  });
  sendCreated(res, category, "Expense category created");
}

export async function updateCategory(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateExpenseCategoryInput>(req);
  if (!(await prisma.expenseCategory.findUnique({ where: { id } }))) {
    throw ApiError.notFound("Expense category");
  }
  const category = await prisma.expenseCategory.update({ where: { id }, data: input });
  sendSuccess(res, category, "Expense category updated");
}
