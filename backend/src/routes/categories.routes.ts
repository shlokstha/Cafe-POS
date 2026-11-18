import { Router } from "express";
import * as categories from "../controllers/categories.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  categoryListQuerySchema,
  createCategorySchema,
  moveProductsSchema,
  updateCategorySchema,
} from "../models/categories.model.js";

export const categoryRoutes = Router();

const canRead = authorize("menu:read");
const canWrite = authorize("menu:write");

categoryRoutes.get("/", canRead, validate({ query: categoryListQuerySchema }), categories.listCategories);
categoryRoutes.get("/options", canRead, categories.listCategoryOptions);
categoryRoutes.get("/:id", canRead, validateId, categories.getCategory);
categoryRoutes.post("/", canWrite, validate({ body: createCategorySchema }), categories.createCategory);
categoryRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateCategorySchema }),
  categories.updateCategory,
);
categoryRoutes.delete("/:id", canWrite, validateId, categories.archiveCategory);
categoryRoutes.post("/:id/restore", canWrite, validateId, categories.restoreCategory);
categoryRoutes.post(
  "/:id/move-products",
  canWrite,
  validate({ params: uuidParam, body: moveProductsSchema }),
  categories.moveProducts,
);
