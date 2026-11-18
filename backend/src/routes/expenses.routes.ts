import { Router } from "express";
import * as expenses from "../controllers/expenses.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  createExpenseSchema,
  expenseCategorySchema,
  expenseListQuerySchema,
  updateExpenseCategorySchema,
  updateExpenseSchema,
} from "../models/expenses.model.js";

export const expenseRoutes = Router();

const canRead = authorize("expenses:read");
const canWrite = authorize("expenses:write");

expenseRoutes.get("/categories", canRead, expenses.listExpenseCategories);
expenseRoutes.post(
  "/categories",
  canWrite,
  validate({ body: expenseCategorySchema }),
  expenses.createExpenseCategory,
);
expenseRoutes.patch(
  "/categories/:id",
  canWrite,
  validate({ params: uuidParam, body: updateExpenseCategorySchema }),
  expenses.updateExpenseCategory,
);

expenseRoutes.get("/", canRead, validate({ query: expenseListQuerySchema }), expenses.listExpenses);
expenseRoutes.post("/", canWrite, validate({ body: createExpenseSchema }), expenses.createExpense);
expenseRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateExpenseSchema }),
  expenses.updateExpense,
);
expenseRoutes.delete("/:id", canWrite, validateId, expenses.deleteExpense);
