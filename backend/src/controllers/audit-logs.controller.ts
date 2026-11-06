import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { sendPage, sendSuccess, validQuery } from "../lib/http.js";
import { paginate } from "../lib/validation.js";
import type { AuditLogQuery } from "../models/audit-logs.model.js";

export async function list(req: Request, res: Response) {
  const query = validQuery<AuditLogQuery>(req);
  const where: Prisma.AuditLogWhereInput = {
    ...(query.action ? { action: query.action } : {}),
    ...(query.entityType ? { entityType: query.entityType } : {}),
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(query.search
      ? {
          OR: [
            { action: { contains: query.search, mode: "insensitive" } },
            { entityId: { contains: query.search, mode: "insensitive" } },
            { actor: { name: { contains: query.search, mode: "insensitive" } } },
          ],
        }
      : {}),
    ...(query.from || query.to
      ? {
          createdAt: {
            ...(query.from ? { gte: query.from } : {}),
            ...(query.to ? { lte: query.to } : {}),
          },
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder },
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
      ...paginate(query),
    }),
    prisma.auditLog.count({ where }),
  ]);
  sendPage(res, rows, total, query, "Audit logs retrieved successfully");
}

export async function actions(_req: Request, res: Response) {
  const rows = await prisma.auditLog.findMany({
    distinct: ["action"],
    select: { action: true },
    orderBy: { action: "asc" },
  });
  sendSuccess(
    res,
    rows.map((r) => r.action),
    "Audit actions retrieved",
  );
}
