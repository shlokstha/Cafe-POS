import { Router } from "express";
import * as tables from "../controllers/tables.controller.js";
import { authorize } from "../middlewares/auth.js";
import { validate } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import {
  createTableSchema,
  tableListQuerySchema,
  updateTableSchema,
} from "../models/tables.model.js";

export const tableRoutes = Router();

const canRead = authorize("tables:read");
const canWrite = authorize("tables:write");

tableRoutes.get("/", canRead, validate({ query: tableListQuerySchema }), tables.listTables);
tableRoutes.get("/floor", canRead, tables.getTableFloorView);
tableRoutes.get("/sections", canRead, tables.listTableSections);
tableRoutes.post("/", canWrite, validate({ body: createTableSchema }), tables.createTable);
tableRoutes.patch(
  "/:id",
  canWrite,
  validate({ params: uuidParam, body: updateTableSchema }),
  tables.updateTable,
);
