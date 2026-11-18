import type { Prisma } from "@prisma/client";
import type { Request } from "express";
import { logger } from "../config.js";
import { prisma, type DatabaseClient } from "../db.js";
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
export async function recordAudit(entry: AuditEntry, databaseClient: DatabaseClient = prisma) {
  try {
    await databaseClient.auditLog.create({
      data: {
        actorId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        metadata: entry.metadata,
        ipAddress: entry.ipAddress ?? null,
      },
    });
  } catch (auditError) {
    // Inside a transaction we must propagate so the whole change rolls back.
    if (databaseClient !== prisma) throw auditError;
    logger.error({ err: auditError, action: entry.action }, "Failed to write audit log");
  }
}

/** Audits an action by the signed-in user, e.g. `audit(req, "table.created", "RestaurantTable", table.id)`. */
export function audit(
  request: Request,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Prisma.InputJsonValue,
  databaseClient: DatabaseClient = prisma,
) {
  return recordAudit(
    {
      actorId: currentUser(request).id,
      action,
      entityType,
      entityId,
      metadata,
      ipAddress: request.ip ?? null,
    },
    databaseClient,
  );
}
