import { Router } from "express";
import { prisma } from "../db.js";
import { authenticate } from "../middlewares/auth.js";
import { addonGroupRoutes, addonRoutes } from "./addons.routes.js";
import { auditLogRoutes } from "./audit-logs.routes.js";
import { authRoutes } from "./auth.routes.js";
import { categoryRoutes } from "./categories.routes.js";
import { customerRoutes } from "./customers.routes.js";
import { expenseRoutes } from "./expenses.routes.js";
import { floorRoutes } from "./floors.routes.js";
import { inventoryPurchaseRoutes } from "./inventory-purchases.routes.js";
import { orderRoutes } from "./orders.routes.js";
import { paymentRoutes } from "./payments.routes.js";
import { printerRoutes } from "./printers.routes.js";
import { productRoutes } from "./products.routes.js";
import { reportRoutes } from "./reports.routes.js";
import { settingRoutes } from "./settings.routes.js";
import { shiftRoutes } from "./shifts.routes.js";
import { tableRoutes } from "./tables.routes.js";
import { uploadRoutes } from "./uploads.routes.js";
import { userRoutes } from "./users.routes.js";
import { variantRoutes } from "./variants.routes.js";

export const apiRouter = Router();

apiRouter.get("/health", async (_request, response) => {
  let database = "up";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "down";
  }
  const isHealthy = database === "up";
  response.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    message: isHealthy ? "OK" : "Service unavailable",
    data: { status: isHealthy ? "ok" : "degraded", database, uptime: Math.round(process.uptime()) },
  });
});

apiRouter.use("/auth", authRoutes);

// Everything below requires an authenticated session.
const protectedRouter = Router();
protectedRouter.use(authenticate);
protectedRouter.use("/users", userRoutes);
protectedRouter.use("/categories", categoryRoutes);
protectedRouter.use("/products", productRoutes);
protectedRouter.use("/variants", variantRoutes);
protectedRouter.use("/addons", addonRoutes);
protectedRouter.use("/addon-groups", addonGroupRoutes);
protectedRouter.use("/tables", tableRoutes);
protectedRouter.use("/floors", floorRoutes);
protectedRouter.use("/orders", orderRoutes);
protectedRouter.use("/payments", paymentRoutes);
protectedRouter.use("/shifts", shiftRoutes);
protectedRouter.use("/customers", customerRoutes);
protectedRouter.use("/expenses", expenseRoutes);
protectedRouter.use("/inventory-purchases", inventoryPurchaseRoutes);
protectedRouter.use("/reports", reportRoutes);
protectedRouter.use("/settings", settingRoutes);
protectedRouter.use("/printers", printerRoutes);
protectedRouter.use("/audit-logs", auditLogRoutes);
protectedRouter.use("/uploads", uploadRoutes);

apiRouter.use(protectedRouter);
