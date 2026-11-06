import { z } from "zod";
import { intField, moneyString } from "@/lib/schema";

export const addonSchema = z.object({
  name: z.string().trim().min(1, "Add-on name is required").max(80),
  price: moneyString("Price"),
  isActive: z.boolean(),
});
export type AddonFormValues = z.infer<typeof addonSchema>;

/** Mirrors the server's groupRuleIssues so mistakes are caught before submitting. */
export const addonGroupSchema = z
  .object({
    name: z.string().trim().min(1, "Group name is required").max(80),
    description: z.string().trim().max(300).optional(),
    selectionType: z.enum(["SINGLE", "MULTIPLE"]),
    isRequired: z.boolean(),
    minSelections: intField(0, "Minimum").max(50, "Maximum is 50"),
    maxSelections: z
      .number()
      .int("Whole numbers only")
      .min(1, "Must be at least 1")
      .max(50)
      .nullable(),
    isActive: z.boolean(),
    items: z
      .array(z.object({ addonId: z.string(), isDefault: z.boolean() }))
      .min(1, "Add at least one add-on"),
  })
  .superRefine((g, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const max = g.selectionType === "SINGLE" ? 1 : g.maxSelections;
    if (Number.isNaN(g.maxSelections)) issue("maxSelections", "Enter a number or leave empty");
    if (g.isRequired && g.minSelections < 1)
      issue("minSelections", "Required groups need a minimum of at least 1");
    if (!g.isRequired && g.minSelections > 0)
      issue("isRequired", "A minimum above 0 makes the group required");
    if (max !== null && g.minSelections > max)
      issue("minSelections", "Minimum cannot exceed maximum");
    if (new Set(g.items.map((i) => i.addonId)).size !== g.items.length) {
      issue("items", "Each add-on can appear only once");
    }
    const defaults = g.items.filter((i) => i.isDefault).length;
    if (max !== null && defaults > max)
      issue("items", "More defaults selected than the maximum allows");
    if (g.items.length > 0 && g.minSelections > g.items.length) {
      issue("minSelections", "Minimum exceeds the number of add-ons in the group");
    }
  });
export type AddonGroupFormValues = z.infer<typeof addonGroupSchema>;
