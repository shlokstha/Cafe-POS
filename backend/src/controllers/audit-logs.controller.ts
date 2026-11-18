import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { sendPaginatedResponse, sendSuccessResponse, validQuery } from "../lib/http.js";
import { paginate } from "../lib/validation.js";
import type { AuditLogQuery } from "../models/audit-logs.model.js";

export async function listAuditLogs(request: Request, response: Response) {
  const auditLogQuery = validQuery<AuditLogQuery>(request);
  const where: Prisma.AuditLogWhereInput = {
    ...(auditLogQuery.action ? { action: auditLogQuery.action } : {}),
    ...(auditLogQuery.entityType ? { entityType: auditLogQuery.entityType } : {}),
    ...(auditLogQuery.actorId ? { actorId: auditLogQuery.actorId } : {}),
    ...(auditLogQuery.search
      ? {
          OR: [
            { action: { contains: auditLogQuery.search, mode: "insensitive" } },
            { entityId: { contains: auditLogQuery.search, mode: "insensitive" } },
            { actor: { name: { contains: auditLogQuery.search, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(auditLogQuery.from || auditLogQuery.to
      ? {
          createdAt: {
            ...(auditLogQuery.from ? { gte: auditLogQuery.from } : {}),
            ...(auditLogQuery.to ? { lte: auditLogQuery.to } : {}),
          },
        }
      : {}),
  };
  const [matchingAuditLogs, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { [auditLogQuery.sortBy]: auditLogQuery.sortOrder },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        ipAddress: true,
        createdAt: true,
        actor: { select: { id: true, name: true, role: true } },
      },
      ...paginate(auditLogQuery),
    }),
    prisma.auditLog.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingAuditLogs, total, auditLogQuery, "Audit logs retrieved successfully");
}

export async function listAuditActions(_request: Request, response: Response) {
  const matchingAuditLogs = await prisma.auditLog.findMany({
    distinct: ["action"],
    select: { action: true },
    orderBy: { action: "asc" },
  });
  sendSuccessResponse(
    response,
    matchingAuditLogs.map((auditLog) => auditLog.action),
    "Audit actions retrieved",
  );
}
