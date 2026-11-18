import { Router } from "express";
import * as purchases from "../controllers/inventory-purchases.controller.js";
import { authorize } from "../middlewares/auth.js";
import { uuidParam } from "../lib/validation.js";
import { validate, validateId } from "../middlewares/validate.js";
import {
  createInventoryPurchaseSchema,
  inventoryPurchaseListQuerySchema,
  updateInventoryPurchaseSchema,
} from "../models/inventory-purchases.model.js";

export const inventoryPurchaseRoutes = Router();
inventoryPurchaseRoutes.get(
  "/",
  authorize("inventory:read"),
  validate({ query: inventoryPurchaseListQuerySchema }),
  purchases.listInventoryPurchases,
);
inventoryPurchaseRoutes.patch(
  "/:id",
  authorize("inventory:write"),
  validate({ params: uuidParam, body: updateInventoryPurchaseSchema }),
  purchases.updateInventoryPurchase,
);
inventoryPurchaseRoutes.delete("/:id", authorize("inventory:write"), validateId, purchases.deleteInventoryPurchase);
inventoryPurchaseRoutes.post(
  "/",
  authorize("inventory:write"),
  validate({ body: createInventoryPurchaseSchema }),
  purchases.createInventoryPurchase,
);
