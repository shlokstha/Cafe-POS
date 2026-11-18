import { Router } from "express";
import * as addons from "../controllers/addons.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  addonGroupListQuerySchema,
  addonListQuerySchema,
  createAddonGroupSchema,
  createAddonSchema,
  updateAddonGroupSchema,
  updateAddonSchema,
} from "../models/addons.model.js";

const canRead = authorize("menu:read");
const canWrite = authorize("menu:write");

export const addonRoutes = Router();

addonRoutes.get("/", canRead, validate({ query: addonListQuerySchema }), addons.listAddons);
addonRoutes.get("/options", canRead, addons.listAddonOptions);
addonRoutes.post("/", canWrite, validate({ body: createAddonSchema }), addons.createAddon);
addonRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateAddonSchema }),
  addons.updateAddon,
);
addonRoutes.delete("/:id", canWrite, validateId, addons.archiveAddon);
addonRoutes.post("/:id/restore", canWrite, validateId, addons.restoreAddon);

export const addonGroupRoutes = Router();

addonGroupRoutes.get(
  "/",
  canRead,
  validate({ query: addonGroupListQuerySchema }),
  addons.listAddonGroups,
);
addonGroupRoutes.get("/options", canRead, addons.listAddonGroupOptions);
addonGroupRoutes.get("/:id", canRead, validateId, addons.getAddonGroup);
addonGroupRoutes.post(
  "/",
  canWrite,
  validate({ body: createAddonGroupSchema }),
  addons.createAddonGroup,
);
addonGroupRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateAddonGroupSchema }),
  addons.updateAddonGroup,
);
addonGroupRoutes.delete("/:id", canWrite, validateId, addons.archiveAddonGroup);
addonGroupRoutes.post("/:id/restore", canWrite, validateId, addons.restoreAddonGroup);
