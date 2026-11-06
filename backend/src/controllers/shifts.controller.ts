import type { Prisma, Shift } from "@prisma/client";
import type { Request, Response } from "express";
import { hasPermission } from "../config.js";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  currentUser,
  sendCreated,
  sendPage,
  sendSuccess,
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
function assertCanSee(shift: Shift, user: AuthUser) {
  if (shift.userId !== user.id && !hasPermission(user.role, "shifts:read_all")) {
    throw ApiError.forbidden();
  }
}

export async function current(req: Request, res: Response) {
  const shift = await prisma.shift.findFirst({
    where: { userId: currentUser(req).id, status: "OPEN" },
  });
  sendSuccess(res, shift ? await summarizeShift(shift.id) : null, "Current shift");
}

export async function list(req: Request, res: Response) {
  const query = validQuery<ShiftListQuery>(req);
  const user = currentUser(req);
  const canSeeAll = hasPermission(user.role, "shifts:read_all");
  const where: Prisma.ShiftWhereInput = {
    ...(canSeeAll ? (query.userId ? { userId: query.userId } : {}) : { userId: user.id }),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search ? { user: { name: { contains: query.search, mode: "insensitive" } } } : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.shift.findMany({
      where,
      include: shiftInclude,
      orderBy: { [query.sortBy]: query.sortOrder },
      ...paginate(query),
    }),
    prisma.shift.count({ where }),
  ]);
  sendPage(res, rows.map(toShiftDto), total, query, "Shifts retrieved");
}

export async function summary(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const shift = await prisma.shift.findUnique({ where: { id } });
  if (!shift) throw ApiError.notFound("Shift");
  assertCanSee(shift, currentUser(req));
  sendSuccess(res, await summarizeShift(id), "Shift summary");
}

export async function open(req: Request, res: Response) {
  const input = validBody<OpenShiftInput>(req);
  const userId = currentUser(req).id;
  const existing = await prisma.shift.findFirst({ where: { userId, status: "OPEN" } });
  if (existing) throw ApiError.conflict("You already have an open shift");
  const shift = await prisma.shift.create({
    data: { userId, openingCash: input.openingCash, notes: input.notes ?? null },
  });
  await audit(req, "shift.opened", "Shift", shift.id, { openingCash: input.openingCash });
  sendCreated(res, await summarizeShift(shift.id), "Shift opened");
}

/** Closes a shift: records counted cash and the variance against expected cash. */
export async function close(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<CloseShiftInput>(req);
  const result = await prisma.$transaction(async (tx) => {
    const shift = await tx.shift.findUnique({ where: { id } });
    if (!shift) throw ApiError.notFound("Shift");
    assertCanSee(shift, currentUser(req));
    if (shift.status === "CLOSED") throw ApiError.conflict("This shift is already closed");
    const expected = money((await summarizeShift(id, tx)).expectedCash);
    const counted = money(input.closingCash);
    const variance = counted.minus(expected).toFixed(2);
    await tx.shift.update({
      where: { id },
      data: {
        status: "CLOSED",
        closedAt: new Date(),
        closingCash: counted.toFixed(2),
        expectedCash: expected.toFixed(2),
        variance,
        notes: input.notes ?? shift.notes,
      },
    });
    const metadata = { expected: expected.toFixed(2), counted: counted.toFixed(2), variance };
    await audit(req, "shift.closed", "Shift", id, metadata, tx);
    return summarizeShift(id, tx);
  });
  sendSuccess(res, result, "Shift closed");
}
