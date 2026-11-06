import { Router } from "express";
import * as orders from "../controllers/orders.controller.js";
import * as payments from "../controllers/payments.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  addItemsSchema,
  cancelOrderSchema,
  createOrderSchema,
  itemParamsSchema,
  mergeOrderSchema,
  moveItemsSchema,
  orderListQuerySchema,
  quoteOrderSchema,
  setDiscountSchema,
  transferTableSchema,
  updateItemSchema,
  updateOrderSchema,
} from "../models/orders.model.js";
import { recordPaymentSchema } from "../models/payments.model.js";

export const orderRoutes = Router();

const canRead = authorize("orders:read");
const canSell = authorize("orders:create");
/** Validates the `:id` param and a JSON body. */
const withBody = (body: Parameters<typeof validate>[0]["body"]) =>
  validate({ params: uuidParam, body });

// Reading
orderRoutes.get("/", canRead, validate({ query: orderListQuerySchema }), orders.list);
orderRoutes.get("/active", canRead, orders.active);
orderRoutes.get("/:id", canRead, validateId, orders.get);
orderRoutes.get("/:id/receipt", canRead, validateId, orders.receipt);
orderRoutes.post("/:id/receipt-prints", canRead, validateId, orders.recordPrint);

// Creating and editing
orderRoutes.post("/quote", canSell, validate({ body: quoteOrderSchema }), orders.quote);
orderRoutes.post("/", canSell, validate({ body: createOrderSchema }), orders.create);
orderRoutes.patch("/:id", canSell, withBody(updateOrderSchema), orders.update);
orderRoutes.post("/:id/items", canSell, withBody(addItemsSchema), orders.addItems);
orderRoutes.patch(
  "/:id/items/:itemId",
  canSell,
  validate({ params: itemParamsSchema, body: updateItemSchema }),
  orders.updateItem,
);
orderRoutes.delete(
  "/:id/items/:itemId",
  canSell,
  validate({ params: itemParamsSchema }),
  orders.removeItem,
);
// Cashiers may discount up to the configured limit; the controller checks larger discounts.
orderRoutes.put("/:id/discount", canSell, withBody(setDiscountSchema), orders.setDiscount);

// Status changes
orderRoutes.post("/:id/hold", canSell, validateId, orders.hold);
orderRoutes.post("/:id/resume", canSell, validateId, orders.resume);
orderRoutes.post("/:id/complete", canSell, validateId, orders.complete);
orderRoutes.post(
  "/:id/cancel",
  authorize("orders:cancel"),
  withBody(cancelOrderSchema),
  orders.cancel,
);

// Tables, merges and bill splits
orderRoutes.post(
  "/:id/transfer-table",
  canSell,
  withBody(transferTableSchema),
  orders.transferTable,
);
orderRoutes.post("/:id/merge", canSell, withBody(mergeOrderSchema), orders.merge);
orderRoutes.post("/:id/move-items", canSell, withBody(moveItemsSchema), orders.moveItems);

// Payments on an order
orderRoutes.get("/:id/payments", canRead, validateId, payments.listForOrder);
orderRoutes.post(
  "/:id/payments",
  authorize("payments:record"),
  withBody(recordPaymentSchema),
  payments.record,
);
