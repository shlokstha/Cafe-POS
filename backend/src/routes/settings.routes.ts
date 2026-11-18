import { Router } from "express";
import { authorize } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import * as settings from "../controllers/settings.controller.js";
import { updateSettingsSchema } from "../models/settings.model.js";

export const settingRoutes = Router();

// Every signed-in user needs settings (currency, tax display, receipt layout).
settingRoutes.get("/", settings.getBusinessSettings);
settingRoutes.patch(
  "/",
  authorize("settings:write"),
  validate({ body: updateSettingsSchema }),
  settings.updateBusinessSettings,
);
