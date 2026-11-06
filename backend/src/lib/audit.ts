import type { Prisma } from "@prisma/client";
import type { Request } from "express";
import { logger } from "../config.js";
import { prisma, type Db } from "../db.js";
import { currentUser } from "./http.js";

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  /** Safe context only — never passwords, tokens, or full card data. */
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

/** Records an audit entry. Pass a transaction client to make the log atomic with the change. */
export async function recordAudit(entry: AuditEntry, db: Db = prisma) {
  try {
    await db.auditLog.create({
      data: {
        actorId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        metadata: entry.metadata,
        ipAddress: entry.ipAddress ?? null,
      },
    });
  } catch (err) {
    // Inside a transaction we must propagate so the whole change rolls back.
    if (db !== prisma) throw err;
    logger.error({ err, action: entry.action }, "Failed to write audit log");
  }
}

/** Audits an action by the signed-in user, e.g. `audit(req, "table.created", "RestaurantTable", table.id)`. */
export function audit(
  req: Request,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Prisma.InputJsonValue,
  db: Db = prisma,
) {
  return recordAudit(
    {
      actorId: currentUser(req).id,
      action,
      entityType,
      entityId,
      metadata,
      ipAddress: req.ip ?? null,
    },
    db,
  );
}
