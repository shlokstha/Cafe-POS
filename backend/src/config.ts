import "dotenv/config";
import pino from "pino";
import { z } from "zod";
import type { Role } from "@prisma/client";

// ─── Environment ─────────────────────────────────────────────────────────────
const booleanString = z
  .enum(["true", "false", "1", "0"])
  .default("false")
  .transform((value) => value === "true" || value === "1");

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url({ message: "DATABASE_URL must be a valid connection URL" }),
  CORS_ORIGINS: z
    .string()
    .min(1, "CORS_ORIGINS must list at least one origin")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  SESSION_TTL_HOURS: z.coerce
    .number()
    .positive()
    .max(24 * 30)
    .default(12),
  COOKIE_SECURE: booleanString,
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(50).default(5),
});

const environmentValidation = environmentSchema.safeParse(process.env);

if (!environmentValidation.success) {
  console.error("❌ Invalid environment configuration:");
  for (const issue of environmentValidation.error.issues) {
    console.error(`   - ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = environmentValidation.data;
export const isProduction = env.NODE_ENV === "production";

// ─── Logger ──────────────────────────────────────────────────────────────────
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      'req.headers["x-csrf-token"]',
      "res.headers['set-cookie']",
      "*.password",
      "*.currentPassword",
      "*.newPassword",
      "*.passwordHash",
    ],
    censor: "[redacted]",
  },
  transport: isProduction
    ? undefined
    : { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:HH:MM:ss" } },
});

// ─── Permissions ─────────────────────────────────────────────────────────────
/**
 * Permission catalogue. Routes check permissions, never roles directly,
 * so the role → permission mapping can change in one place.
 */
export const PERMISSIONS = [
  "menu:read",
  "menu:write",
  "tables:read",
  "tables:write",
  "orders:read",
  "orders:create",
  "orders:cancel",
  "orders:discount",
  "payments:record",
  "payments:refund",
  "customers:read",
  "customers:write",
  "expenses:read",
  "expenses:write",
  "inventory:read",
  "inventory:write",
  "reports:read",
  "shifts:read_all",
  "staff:read",
  "staff:manage",
  "settings:write",
  "audit:read",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const CASHIER_PERMISSIONS: Permission[] = [
  "menu:read",
  "tables:read",
  "orders:read",
  "orders:create",
  "payments:record",
  "customers:read",
  "customers:write",
];

const MANAGER_PERMISSIONS: Permission[] = [
  ...CASHIER_PERMISSIONS,
  "menu:write",
  "tables:write",
  "orders:cancel",
  "orders:discount",
  "payments:refund",
  "expenses:read",
  "expenses:write",
  "inventory:read",
  "inventory:write",
  "reports:read",
  "shifts:read_all",
  "staff:read",
  "staff:manage",
  "audit:read",
];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  OWNER: new Set(PERMISSIONS),
  MANAGER: new Set(MANAGER_PERMISSIONS),
  CASHIER: new Set(CASHIER_PERMISSIONS),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

/** Roles a given role may create, edit, or deactivate. Prevents privilege escalation. */
export const MANAGEABLE_ROLES: Record<Role, readonly Role[]> = {
  OWNER: ["OWNER", "MANAGER", "CASHIER"],
  MANAGER: ["CASHIER"],
  CASHIER: [],
};
