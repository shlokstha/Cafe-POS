import { Router } from "express";
import * as customers from "../controllers/customers.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  createCustomerSchema,
  customerListQuerySchema,
  customerOrdersQuerySchema,
  customerSearchQuerySchema,
  updateCustomerSchema,
} from "../models/customers.model.js";

export const customerRoutes = Router();

const canRead = authorize("customers:read");
const canWrite = authorize("customers:write");

customerRoutes.get("/", canRead, validate({ query: customerListQuerySchema }), customers.list);
customerRoutes.get(
  "/search",
  canRead,
  validate({ query: customerSearchQuerySchema }),
  customers.search,
);
customerRoutes.get("/:id", canRead, validateId, customers.get);
customerRoutes.get(
  "/:id/orders",
  canRead,
  validate({ params: uuidParam, query: customerOrdersQuerySchema }),
  customers.orders,
);
customerRoutes.post("/", canWrite, validate({ body: createCustomerSchema }), customers.create);
customerRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateCustomerSchema }),
  customers.update,
);
