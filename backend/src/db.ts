import type { Prisma } from "@prisma/client";
import { PrismaClient } from "@prisma/client";
import { isProduction } from "./config.js";

export const prisma = new PrismaClient({
  log: isProduction ? ["error"] : ["warn", "error"],
});

export type Tx = Prisma.TransactionClient;
/** Either the root client or a transaction client. */
export type Db = PrismaClient | Tx;
