import { Router } from "express";
import * as auth from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.js";
import { loginLimiter, sensitiveLimiter } from "../middlewares/security.js";
import { validate } from "../middlewares/validate.js";
import { changePasswordSchema, loginSchema } from "../models/auth.model.js";

export const authRoutes = Router();

authRoutes.get("/branding", auth.getBranding);
authRoutes.post("/login", loginLimiter, validate({ body: loginSchema }), auth.login);
authRoutes.post("/logout", authenticate, auth.logout);
authRoutes.get("/me", authenticate, auth.getCurrentUser);
authRoutes.post(
  "/change-password",
  sensitiveLimiter,
  authenticate,
  validate({ body: changePasswordSchema }),
  auth.changePassword,
);
