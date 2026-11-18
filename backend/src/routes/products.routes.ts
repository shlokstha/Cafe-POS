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

productRoutes.get("/", canRead, validate({ query: productListQuerySchema }), products.listProducts);
productRoutes.get("/catalog", canRead, validate({ query: catalogQuerySchema }), products.getProductCatalog);
productRoutes.get("/:id", canRead, validateId, products.getProduct);
productRoutes.post("/", canWrite, validate({ body: createProductSchema }), products.createProduct);
productRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateProductSchema }),
  products.updateProduct,
);
productRoutes.delete("/:id", canWrite, validateId, products.archiveProduct);
productRoutes.post("/:id/restore", canWrite, validateId, products.restoreProduct);
