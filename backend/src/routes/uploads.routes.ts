import { Router } from "express";
import * as uploads from "../controllers/uploads.controller.js";
import { authorize } from "../middlewares/auth.js";

export const uploadRoutes = Router();

uploadRoutes.post("/", authorize("menu:read"), uploads.uploadSingle, uploads.uploadFile);
