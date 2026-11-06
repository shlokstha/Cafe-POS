import type { Prisma, Role } from "@prisma/client";
import type { Request, Response } from "express";
import { MANAGEABLE_ROLES } from "../config.js";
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
import { hashPassword } from "../lib/password.js";
import { sessionService } from "../lib/session.js";
import { paginate } from "../lib/validation.js";
import {
  toUserDto,
  type CreateUserInput,
  type ResetPasswordInput,
  type UpdateUserInput,
  type UserListQuery,
} from "../models/users.model.js";

/** Blocks privilege escalation: a role may only manage the roles listed in MANAGEABLE_ROLES. */
function assertCanManage(actorRole: Role, targetRole: Role) {
  if (!MANAGEABLE_ROLES[actorRole].includes(targetRole)) {
    throw ApiError.forbidden(`Your role cannot manage ${targetRole.toLowerCase()} accounts`);
  }
}

async function assertNotLastOwner(userId: string) {
  const owners = await prisma.user.count({
    where: { role: "OWNER", isActive: true, id: { not: userId } },
  });
  if (owners === 0) throw ApiError.conflict("At least one active owner account is required");
}

async function assertEmailFree(email: string) {
  if (await prisma.user.findUnique({ where: { email } })) {
    throw ApiError.conflict("Email is already in use", [
      { field: "email", message: "Email is already in use" },
    ]);
  }
}

async function findOrThrow(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw ApiError.notFound("Staff member");
  return user;
}

export async function list(req: Request, res: Response) {
  const query = validQuery<UserListQuery>(req);
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: "insensitive" } },
            { email: { contains: query.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortOrder },
      ...paginate(query),
    }),
    prisma.user.count({ where }),
  ]);
  sendPage(res, rows.map(toUserDto), total, query, "Staff retrieved successfully");
}

export async function options(_req: Request, res: Response) {
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, role: true, isActive: true },
  });
  sendSuccess(res, users, "Staff options retrieved");
}

export async function get(req: Request, res: Response) {
  const user = await findOrThrow(validParams<IdParams>(req).id);
  sendSuccess(res, toUserDto(user), "Staff member retrieved");
}

export async function create(req: Request, res: Response) {
  const input = validBody<CreateUserInput>(req);
  assertCanManage(currentUser(req).role, input.role);
  await assertEmailFree(input.email);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        passwordHash: await hashPassword(input.password),
        mustChangePassword: true,
      },
    });
    const metadata = { email: created.email, role: created.role };
    await audit(req, "staff.created", "User", created.id, metadata, tx);
    return created;
  });
  sendCreated(res, toUserDto(user), "Staff member created");
}

export async function update(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<UpdateUserInput>(req);
  const actor = currentUser(req);
  const target = await findOrThrow(id);
  const isSelf = target.id === actor.id;

  // Privilege-escalation guards.
  if (!isSelf) assertCanManage(actor.role, target.role);
  if (input.role && input.role !== target.role) {
    if (isSelf) throw ApiError.forbidden("You cannot change your own role");
    assertCanManage(actor.role, input.role);
  }
  if (input.isActive === false && isSelf) {
    throw ApiError.forbidden("You cannot deactivate your own account");
  }
  if (
    target.role === "OWNER" &&
    ((input.role && input.role !== "OWNER") || input.isActive === false)
  ) {
    await assertNotLastOwner(target.id);
  }
  if (input.email && input.email !== target.email) await assertEmailFree(input.email);

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id }, data: input });
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of Object.keys(input) as (keyof UpdateUserInput)[]) {
      if (input[key] !== undefined && input[key] !== target[key]) {
        changes[key] = { from: target[key], to: input[key] };
      }
    }
    const action = changes.role
      ? "staff.role_changed"
      : changes.isActive
        ? input.isActive
          ? "staff.activated"
          : "staff.deactivated"
        : "staff.updated";
    await audit(req, action, "User", id, { changes } as Prisma.InputJsonValue, tx);
    return user;
  });

  // Deactivation or a role change ends every session of that user.
  if (input.isActive === false || (input.role && input.role !== target.role)) {
    await sessionService.revokeAllForUser(id);
  }
  sendSuccess(res, toUserDto(updated), "Staff member updated");
}

/** Admin-initiated reset: sets a temporary password the user must change at next sign-in. */
export async function resetPassword(req: Request, res: Response) {
  const { id } = validParams<IdParams>(req);
  const input = validBody<ResetPasswordInput>(req);
  const actor = currentUser(req);
  const target = await findOrThrow(id);
  if (target.id === actor.id) throw ApiError.forbidden("Use change password for your own account");
  assertCanManage(actor.role, target.role);
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(input.temporaryPassword), mustChangePassword: true },
  });
  await sessionService.revokeAllForUser(id);
  await audit(req, "staff.password_reset", "User", id);
  sendSuccess(res, null, "Temporary password set. The user must change it at next sign-in.");
}
