import { Router } from "express";
import * as payments from "../controllers/payments.controller.js";
import { authorize } from "../middlewares/auth.js";
import { sensitiveLimiter } from "../middlewares/security.js";
import { validate } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import { paymentListQuerySchema, refundListQuerySchema, refundSchema } from "../models/payments.model.js";

// Recording a payment lives on the order: POST /orders/:id/payments (see orders.routes.ts).
export const paymentRoutes = Router();

paymentRoutes.get(
  "/refunds",
  authorize("reports:read"),
  validate({ query: refundListQuerySchema }),
  payments.listRefunds,
);

paymentRoutes.get(
  "/",
  authorize("reports:read"),
  validate({ query: paymentListQuerySchema }),
  payments.listPayments,
);
paymentRoutes.post(
  "/:id/refunds",
  sensitiveLimiter,
  authorize("payments:refund"),
  validate({ params: uuidParam, body: refundSchema }),
  payments.refundPayment,
);
