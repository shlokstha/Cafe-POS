import { Router } from "express";
import { authorize } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import * as auditLogs from "../controllers/audit-logs.controller.js";
import { auditLogQuerySchema } from "../models/audit-logs.model.js";

export const auditLogRoutes = Router();

auditLogRoutes.get(
  "/",
  authorize("audit:read"),
  validate({ query: auditLogQuerySchema }),
  auditLogs.listAuditLogs,
);
auditLogRoutes.get("/actions", authorize("audit:read"), auditLogs.listAuditActions);
