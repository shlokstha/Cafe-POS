import { z } from "zod";
import { listQuerySchema } from "../lib/validation.js";

export const auditLogQuerySchema = listQuerySchema(
  ["createdAt", "action"],
  "createdAt",
  "desc",
).extend({
  action: z.string().max(60).optional(),
  entityType: z.string().max(40).optional(),
  actorId: z.uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export type AuditLogQuery = z.infer<typeof auditLogQuerySchema>;
