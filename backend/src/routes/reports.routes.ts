import { Router } from "express";
import { authorize } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import * as reports from "../controllers/reports.controller.js";
import {
  productReportQuerySchema,
  rangeQuerySchema,
  salesQuerySchema,
} from "../models/reports.model.js";

export const reportRoutes = Router();

reportRoutes.use(authorize("reports:read"));
reportRoutes.get("/profit-loss", validate({ query: rangeQuerySchema }), reports.getProfitLossReport);
reportRoutes.get("/dashboard", validate({ query: rangeQuerySchema }), reports.getDashboardReport);
reportRoutes.get("/sales", validate({ query: salesQuerySchema }), reports.getSalesReport);
reportRoutes.get("/products", validate({ query: productReportQuerySchema }), reports.getProductReport);
reportRoutes.get("/payments", validate({ query: rangeQuerySchema }), reports.getPaymentReport);
reportRoutes.get("/cashiers", validate({ query: rangeQuerySchema }), reports.getCashierReport);
