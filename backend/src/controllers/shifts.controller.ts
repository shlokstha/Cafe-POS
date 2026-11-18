import type { Prisma, Shift } from "@prisma/client";
import type { Request, Response } from "express";
import { hasPermission } from "../config.js";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
  sendCreatedResponse,
  sendPaginatedResponse,
  sendSuccessResponse,
  validBody,
  validParams,
  validQuery,
  type IdParams,
} from "../lib/http.js";
import { money } from "../lib/money.js";
import { paginate } from "../lib/validation.js";
import type { AuthUser } from "../types.js";
import {
  shiftInclude,
  summarizeShift,
  toShiftDto,
  type CloseShiftInput,
  type OpenShiftInput,
  type ShiftListQuery,
} from "../models/shifts.model.js";

/** Staff may see their own shifts; shifts:read_all sees everyone's. */
function assertCanViewShift(shift: Shift, user: AuthUser) {
  if (shift.userId !== user.id && !hasPermission(user.role, "shifts:read_all")) {
    throw ApiError.forbidden();
  }
}

export async function getCurrentShift(request: Request, response: Response) {
  const shift = await prisma.shift.findFirst({
    where: { userId: currentUser(request).id, status: "OPEN" },
  });
  sendSuccessResponse(response, shift ? await summarizeShift(shift.id) : null, "Current shift");
}

export async function listShifts(request: Request, response: Response) {
  const shiftQuery = validQuery<ShiftListQuery>(request);
  const user = currentUser(request);
  const canViewAllShifts = hasPermission(user.role, "shifts:read_all");
  const where: Prisma.ShiftWhereInput = {
    ...(canViewAllShifts ? (shiftQuery.userId ? { userId: shiftQuery.userId } : {}) : { userId: user.id }),
    ...(shiftQuery.status ? { status: shiftQuery.status } : {}),
    ...(shiftQuery.search ? { user: { name: { contains: shiftQuery.search, mode: "insensitive" } } } : {}),
  };
  const [matchingShifts, total] = await prisma.$transaction([
    prisma.shift.findMany({
      where,
      include: shiftInclude,
      orderBy: { [shiftQuery.sortBy]: shiftQuery.sortOrder },
      ...paginate(shiftQuery),
    }),
    prisma.shift.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingShifts.map(toShiftDto), total, shiftQuery, "Shifts retrieved");
}

export async function getShiftSummary(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const shift = await prisma.shift.findUnique({ where: { id } });
  if (!shift) throw ApiError.notFound("Shift");
  assertCanViewShift(shift, currentUser(request));
  sendSuccessResponse(response, await summarizeShift(id), "Shift summary");
}

export async function openShift(request: Request, response: Response) {
  const input = validBody<OpenShiftInput>(request);
  const userId = currentUser(request).id;
  const existing = await prisma.shift.findFirst({ where: { userId, status: "OPEN" } });
  if (existing) throw ApiError.conflict("You already have an open shift");
  const shift = await prisma.shift.create({
    data: { userId, openingCash: input.openingCash, notes: input.notes ?? null },
  });
  await audit(request, "shift.opened", "Shift", shift.id, { openingCash: input.openingCash });
  sendCreatedResponse(response, await summarizeShift(shift.id), "Shift opened");
}

/** Closes a shift: records counted cash and the variance against expected cash. */
export async function closeShift(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<CloseShiftInput>(request);
  const closedShiftSummary = await prisma.$transaction(async (transaction) => {
    const shift = await transaction.shift.findUnique({ where: { id } });
    if (!shift) throw ApiError.notFound("Shift");
    assertCanViewShift(shift, currentUser(request));
    if (shift.status === "CLOSED") throw ApiError.conflict("This shift is already closed");
    const expectedCash = money((await summarizeShift(id, transaction)).expectedCash);
    const countedCash = money(input.closingCash);
    const variance = countedCash.minus(expectedCash).toFixed(2);
    await transaction.shift.update({
      where: { id },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
        closingCash: countedCash.toFixed(2),
        expectedCash: expectedCash.toFixed(2),
        variance,
        notes: input.notes ?? shift.notes,
      },
    });
    const metadata = { expected: expectedCash.toFixed(2), counted: countedCash.toFixed(2), variance };
    await audit(request, "shift.closed", "Shift", id, metadata, transaction);
    return summarizeShift(id, transaction);
  });
  sendSuccessResponse(response, closedShiftSummary, "Shift closed");
}
