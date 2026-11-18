import type { Prisma, Role } from "@prisma/client";
import type { Request, Response } from "express";
import { MANAGEABLE_ROLES } from "../config.js";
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
function assertCanManageUser(actorRole: Role, targetRole: Role) {
  if (!MANAGEABLE_ROLES[actorRole].includes(targetRole)) {
    throw ApiError.forbidden(`Your role cannot manage ${targetRole.toLowerCase()} accounts`);
  }
}

async function assertNotLastOwner(userId: string) {
  const remainingOwnerCount = await prisma.user.count({
    where: { role: "OWNER", isActive: true, id: { not: userId } },
  });
  if (remainingOwnerCount === 0) throw ApiError.conflict("At least one active owner account is required");
}

async function assertUserEmailAvailable(email: string) {
  if (await prisma.user.findUnique({ where: { email } })) {
    throw ApiError.conflict("Email is already in use", [
      { field: "email", message: "Email is already in use" },
    ]);
  }
}

async function findUserOrThrow(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw ApiError.notFound("Staff member");
  return user;
}

export async function listUsers(request: Request, response: Response) {
  const userQuery = validQuery<UserListQuery>(request);
  const where: Prisma.UserWhereInput = {
    ...(userQuery.role ? { role: userQuery.role } : {}),
    ...(userQuery.isActive !== undefined ? { isActive: userQuery.isActive } : {}),
    ...(userQuery.search
      ? {
          OR: [
            { name: { contains: userQuery.search, mode: "insensitive" } },
            { email: { contains: userQuery.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [matchingUsers, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { [userQuery.sortBy]: userQuery.sortOrder },
      ...paginate(userQuery),
    }),
    prisma.user.count({ where }),
  ]);
  sendPaginatedResponse(response, matchingUsers.map(toUserDto), total, userQuery, "Staff retrieved successfully");
}

export async function listUserOptions(_request: Request, response: Response) {
  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, role: true, isActive: true },
  });
  sendSuccessResponse(response, users, "Staff options retrieved");
}

export async function getUser(request: Request, response: Response) {
  const user = await findUserOrThrow(validParams<IdParams>(request).id);
  sendSuccessResponse(response, toUserDto(user), "Staff member retrieved");
}

export async function createUser(request: Request, response: Response) {
  const input = validBody<CreateUserInput>(request);
  assertCanManageUser(currentUser(request).role, input.role);
  await assertUserEmailAvailable(input.email);

  const user = await prisma.$transaction(async (transaction) => {
    const created = await transaction.user.create({
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        passwordHash: await hashPassword(input.password),
        mustChangePassword: true,
      },
    });
    const metadata = { email: created.email, role: created.role };
    await audit(request, "staff.created", "User", created.id, metadata, transaction);
    return created;
  });
  sendCreatedResponse(response, toUserDto(user), "Staff member created");
}

export async function updateUser(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdateUserInput>(request);
  const actor = currentUser(request);
  const targetUser = await findUserOrThrow(id);
  const isSelf = targetUser.id === actor.id;

  // Privilege-escalation guards.
  if (!isSelf) assertCanManageUser(actor.role, targetUser.role);
  if (input.role && input.role !== targetUser.role) {
    if (isSelf) throw ApiError.forbidden("You cannot change your own role");
    assertCanManageUser(actor.role, input.role);
  }
  if (input.isActive === false && isSelf) {
    throw ApiError.forbidden("You cannot deactivate your own account");
  }
  if (
    targetUser.role === "OWNER" &&
    ((input.role && input.role !== "OWNER") || input.isActive === false)
  ) {
    await assertNotLastOwner(targetUser.id);
  }
  if (input.email && input.email !== targetUser.email) await assertUserEmailAvailable(input.email);

  const updatedUser = await prisma.$transaction(async (transaction) => {
    const user = await transaction.user.update({ where: { id }, data: input });
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of Object.keys(input) as (keyof UpdateUserInput)[]) {
      if (input[key] !== undefined && input[key] !== targetUser[key]) {
        changes[key] = { from: targetUser[key], to: input[key] };
      }
    }
    const action = changes.role
      ? "staff.role_changed"
      : changes.isActive
        ? input.isActive
          ? "staff.activated"
          : "staff.deactivated"
        : "staff.updated";
    await audit(request, action, "User", id, { changes } as Prisma.InputJsonValue, transaction);
    return user;
  });

  // Deactivation or a role change ends every session of that user.
  if (input.isActive === false || (input.role && input.role !== targetUser.role)) {
    await sessionService.revokeAllForUser(id);
  }
  sendSuccessResponse(response, toUserDto(updatedUser), "Staff member updated");
}

/** Admin-initiated reset: sets a temporary password the user must change at next sign-in. */
export async function resetUserPassword(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<ResetPasswordInput>(request);
  const actor = currentUser(request);
  const targetUser = await findUserOrThrow(id);
  if (targetUser.id === actor.id) throw ApiError.forbidden("Use change password for your own account");
  assertCanManageUser(actor.role, targetUser.role);
  await prisma.user.update({
    where: { id },
    data: { passwordHash: await hashPassword(input.temporaryPassword), mustChangePassword: true },
  });
  await sessionService.revokeAllForUser(id);
  await audit(request, "staff.password_reset", "User", id);
  sendSuccessResponse(response, null, "Temporary password set. The user must change it at next sign-in.");
}
