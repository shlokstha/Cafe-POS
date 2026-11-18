import { z } from "zod";
import { moneyString } from "@/lib/schema";

export const refundSchema = z.object({
  amount: moneyString("Refund amount").refine((inputValue) => Number(inputValue) > 0, "Must be greater than zero"),
  method: z.enum(["CASH", "CARD", "QR", "WALLET", "OTHER"]),
  reason: z.string().trim().min(3, "Give a reason (min 3 characters)").max(300),
});
export type RefundFormValues = z.infer<typeof refundSchema>;

export const openShiftSchema = z.object({
  openingCash: moneyString("Opening cash"),
  notes: z.string().trim().max(500).optional(),
});
export type OpenShiftValues = z.infer<typeof openShiftSchema>;

export const closeShiftSchema = z.object({
  closingCash: moneyString("Counted cash"),
  notes: z.string().trim().max(500).optional(),
});
export type CloseShiftValues = z.infer<typeof closeShiftSchema>;
