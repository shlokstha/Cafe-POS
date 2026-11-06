import { Router } from "express";
import * as products from "../controllers/products.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  catalogQuerySchema,
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from "../models/products.model.js";

export const productRoutes = Router();

const canRead = authorize("menu:read");
const canWrite = authorize("menu:write");

productRoutes.get("/", canRead, validate({ query: productListQuerySchema }), products.list);
productRoutes.get("/catalog", canRead, validate({ query: catalogQuerySchema }), products.catalog);
productRoutes.get("/:id", canRead, validateId, products.get);
productRoutes.post("/", canWrite, validate({ body: createProductSchema }), products.create);
productRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateProductSchema }),
  products.update,
);
productRoutes.delete("/:id", canWrite, validateId, products.archive);
productRoutes.post("/:id/restore", canWrite, validateId, products.restore);
