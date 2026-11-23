import { Router } from "express";
import * as orders from "../controllers/orders.controller.js";
import * as payments from "../controllers/payments.controller.js";
import { printKitchenOrderSchema, printOrderSchema } from "../models/printers.model.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  addItemsSchema,
  cancelOrderSchema,
  createOrderSchema,
  discountListQuerySchema,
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
const validateOrderIdAndBody = (body: Parameters<typeof validate>[0]["body"]) =>
  validate({ params: uuidParam, body });

// Reading
orderRoutes.get("/", canRead, validate({ query: orderListQuerySchema }), orders.listOrders);
orderRoutes.get("/active", canRead, orders.listActiveOrders);
orderRoutes.get(
  "/discounts",
  canRead,
  validate({ query: discountListQuerySchema }),
  orders.listDiscountOrders,
);
orderRoutes.get("/:id", canRead, validateId, orders.getOrder);
orderRoutes.get("/:id/receipt", canRead, validateId, orders.getOrderReceipt);
orderRoutes.post(
  "/:id/print",
  canRead,
  validate({ params: uuidParam, body: printOrderSchema }),
  orders.printOrderReceipt,
);
orderRoutes.post("/:id/receipt-prints", canRead, validateId, orders.recordOrderReceiptPrint);
orderRoutes.post(
  "/:id/kitchen-print",
  canSell,
  validate({ params: uuidParam, body: printKitchenOrderSchema }),
  orders.printKitchenOrder,
);

// Creating and editing
orderRoutes.post("/quote", canSell, validate({ body: quoteOrderSchema }), orders.quoteOrder);
orderRoutes.post("/", canSell, validate({ body: createOrderSchema }), orders.createOrder);
orderRoutes.patch("/:id", canSell, validateOrderIdAndBody(updateOrderSchema), orders.updateOrder);
orderRoutes.post(
  "/:id/items",
  canSell,
  validateOrderIdAndBody(addItemsSchema),
  orders.addOrderItems,
);
orderRoutes.patch(
  "/:id/items/:itemId",
  canSell,
  validate({ params: itemParamsSchema, body: updateItemSchema }),
  orders.updateOrderItem,
);
orderRoutes.delete(
  "/:id/items/:itemId",
  canSell,
  validate({ params: itemParamsSchema }),
  orders.removeOrderItem,
);
// Cashiers may discount up to the configured limit; the controller checks larger discounts.
orderRoutes.put(
  "/:id/discount",
  canSell,
  validateOrderIdAndBody(setDiscountSchema),
  orders.setOrderDiscount,
);

// Status changes
orderRoutes.post("/:id/hold", canSell, validateId, orders.holdOrder);
orderRoutes.post("/:id/resume", canSell, validateId, orders.resumeOrder);
orderRoutes.post("/:id/complete", canSell, validateId, orders.completeOrder);
orderRoutes.post(
  "/:id/cancel",
  authorize("orders:cancel"),
  validateOrderIdAndBody(cancelOrderSchema),
  orders.cancelOrder,
);

// Tables, merges and bill splits
orderRoutes.post(
  "/:id/transfer-table",
  canSell,
  validateOrderIdAndBody(transferTableSchema),
  orders.transferOrderTable,
);
orderRoutes.post(
  "/:id/merge",
  canSell,
  validateOrderIdAndBody(mergeOrderSchema),
  orders.mergeOrders,
);
orderRoutes.post(
  "/:id/move-items",
  canSell,
  validateOrderIdAndBody(moveItemsSchema),
  orders.moveOrderItems,
);

// Payments on an order
orderRoutes.get("/:id/payments", canRead, validateId, payments.listOrderPayments);
orderRoutes.post(
  "/:id/payments",
  authorize("payments:record"),
  validateOrderIdAndBody(recordPaymentSchema),
  payments.recordPayment,
);
