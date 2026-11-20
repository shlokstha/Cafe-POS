import { Router } from "express";
import { authorize } from "../middlewares/auth.js";
import { validate, validateId } from "../middlewares/validate.js";
import { uuidParam } from "../lib/validation.js";
import { createPrinterSchema, updatePrinterSchema } from "../models/printers.model.js";
import * as printers from "../controllers/printers.controller.js";

export const printerRoutes = Router();
const manage = authorize("settings:write");
printerRoutes.get("/options", authorize("orders:read"), printers.printerOptions);
printerRoutes.get("/", manage, printers.listPrinters);
printerRoutes.post("/", manage, validate({ body: createPrinterSchema }), printers.createPrinter);
printerRoutes.patch(
  "/:id",
  manage,
  validate({ params: uuidParam, body: updatePrinterSchema }),
  printers.updatePrinter,
);
printerRoutes.delete("/:id", manage, validateId, printers.deletePrinter);
printerRoutes.post("/:id/test", manage, validateId, printers.testPrinterConnection);
printerRoutes.post("/:id/test-print", manage, validateId, printers.printTestReceipt);
