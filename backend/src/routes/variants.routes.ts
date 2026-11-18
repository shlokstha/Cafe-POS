import { Router } from "express";
import * as variants from "../controllers/variants.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  createVariantSchema,
  updateVariantSchema,
  variantListQuerySchema,
} from "../models/variants.model.js";

export const variantRoutes = Router();

const canRead = authorize("menu:read");
const canWrite = authorize("menu:write");

variantRoutes.get("/", canRead, validate({ query: variantListQuerySchema }), variants.listVariants);
variantRoutes.post("/", canWrite, validate({ body: createVariantSchema }), variants.createVariant);
variantRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateVariantSchema }),
  variants.updateVariant,
);
variantRoutes.delete("/:id", canWrite, validateId, variants.archiveVariant);
