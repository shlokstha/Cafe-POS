import { Router } from "express";
import * as shifts from "../controllers/shifts.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import { closeShiftSchema, openShiftSchema, shiftListQuerySchema } from "../models/shifts.model.js";

export const shiftRoutes = Router();

// Anyone who can take payments runs their own shift; seeing others' shifts is checked in the controller.
shiftRoutes.use(authorize("payments:record"));
shiftRoutes.get("/current", shifts.getCurrentShift);
shiftRoutes.get("/", validate({ query: shiftListQuerySchema }), shifts.listShifts);
shiftRoutes.get("/:id", validateId, shifts.getShiftSummary);
shiftRoutes.post("/open", validate({ body: openShiftSchema }), shifts.openShift);
shiftRoutes.post(
  "/:id/close",
  validate({ params: uuidParam, body: closeShiftSchema }),
  shifts.closeShift,
);
