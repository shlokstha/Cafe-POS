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
  .superRefine((formValues, validationContext) => {
    const addGroupValidationIssue = (path: string, message: string) =>
      validationContext.addIssue({ code: "custom", path: [path], message });
    const maximumSelections = formValues.selectionType === "SINGLE" ? 1 : formValues.maxSelections;
    if (Number.isNaN(formValues.maxSelections)) addGroupValidationIssue("maxSelections", "Enter a number or leave empty");
    if (formValues.isRequired && formValues.minSelections < 1)
      addGroupValidationIssue("minSelections", "Required groups need a minimum of at least 1");
    if (!formValues.isRequired && formValues.minSelections > 0)
      addGroupValidationIssue("isRequired", "A minimum above 0 makes the group required");
    if (maximumSelections !== null && formValues.minSelections > maximumSelections)
      addGroupValidationIssue("minSelections", "Minimum cannot exceed maximum");
    if (new Set(formValues.items.map((addonItem) => addonItem.addonId)).size !== formValues.items.length) {
      addGroupValidationIssue("items", "Each add-on can appear only once");
    }
    const defaultAddonCount = formValues.items.filter((addonItem) => addonItem.isDefault).length;
    if (maximumSelections !== null && defaultAddonCount > maximumSelections)
      addGroupValidationIssue("items", "More defaults selected than the maximum allows");
    if (formValues.items.length > 0 && formValues.minSelections > formValues.items.length) {
      addGroupValidationIssue("minSelections", "Minimum exceeds the number of add-ons in the group");
    }
  });
export type AddonGroupFormValues = z.infer<typeof addonGroupSchema>;
