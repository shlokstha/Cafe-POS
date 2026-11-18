import { z } from "zod";

/** Decimal amount kept as a string (e.g. "12.50"); the server re-validates and does the math. */
export const moneyString = (label = "Amount") =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .regex(/^\d{1,10}(\.\d{1,2})?$/, `${label} must be a number with up to 2 decimals`);

export const optionalMoneyString = (label = "Amount") =>
  z
    .string()
    .trim()
    .regex(/^(\d{1,10}(\.\d{1,2})?)?$/, `${label} must be a number with up to 2 decimals`)
    .optional();

/** Use with register(name, { valueAsNumber: true }). */
export const intField = (minimumValue = 0, label = "Value") =>
  z
    .number({ error: `${label} must be a number` })
    .int("Whole numbers only")
    .min(minimumValue, `${label} must be at least ${minimumValue}`);
