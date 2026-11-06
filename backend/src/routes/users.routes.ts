import { Router } from "express";
import * as users from "../controllers/users.controller.js";
import { authorize } from "../middlewares/auth.js";
import { sensitiveLimiter } from "../middlewares/security.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  userListQuerySchema,
} from "../models/users.model.js";

export const userRoutes = Router();

const canRead = authorize("staff:read");
const canManage = [sensitiveLimiter, authorize("staff:manage")];

userRoutes.get("/", canRead, validate({ query: userListQuerySchema }), users.list);
userRoutes.get("/options", canRead, users.options);
userRoutes.get("/:id", canRead, validateId, users.get);
userRoutes.post("/", canManage, validate({ body: createUserSchema }), users.create);
userRoutes.patch(
  "/:id",
  canManage,
  validate({ params: uuidParam, body: updateUserSchema }),
  users.update,
);
userRoutes.post(
  "/:id/reset-password",
  canManage,
  validate({ params: uuidParam, body: resetPasswordSchema }),
  users.resetPassword,
);
