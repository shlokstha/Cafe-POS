import { Router } from "express";
import * as floors from "../controllers/floors.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { createFloorSchema, updateFloorSchema } from "../models/floors.model.js";
import { uuidParam } from "../lib/validation.js";

export const floorRoutes = Router();
floorRoutes.get("/", authorize("tables:read"), floors.listFloors);
floorRoutes.post("/", authorize("tables:write"), validate({ body: createFloorSchema }), floors.createFloor);
floorRoutes.patch("/:id", authorize("tables:write"), validate({ params: uuidParam, body: updateFloorSchema }), floors.updateFloor);
