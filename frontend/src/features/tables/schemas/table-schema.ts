import { z } from "zod";
import { intField } from "@/lib/schema";

export const tableSchema = z.object({
  name: z.string().trim().min(1, "Table name or number is required").max(40),
  section: z.string().trim().max(60).optional(),
  capacity: intField(1, "Capacity"),
  sortOrder: intField(0, "Sort order"),
  isActive: z.boolean(),
});
export type TableFormValues = z.infer<typeof tableSchema>;
