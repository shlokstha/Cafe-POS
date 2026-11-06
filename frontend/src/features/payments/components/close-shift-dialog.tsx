import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, MoneyInput, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Textarea } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useCloseShift } from "../hooks/use-payments";
import { closeShiftSchema, type CloseShiftValues } from "../schemas/payment-schema";
import type { ShiftSummary } from "../types/payment.types";
import { ShiftSummaryView } from "./shift-summary-view";

export function CloseShiftDialog({
  summary,
  onClose,
}: {
  summary: ShiftSummary | null;
  onClose: () => void;
}) {
  const { symbol, money } = useFormatters();
  const closeShift = useCloseShift();
  const form = useForm<CloseShiftValues>({
    resolver: zodResolver(closeShiftSchema),
    defaultValues: { closingCash: "", notes: "" },
  });
  const { errors } = form.formState;
  const counted = form.watch("closingCash");
  const variance =
    summary && counted && /^\d+(\.\d{1,2})?$/.test(counted)
      ? Number(counted) - Number(summary.expectedCash)
      : null;

  const submit = form.handleSubmit((values) => {
    if (!summary) return;
    closeShift.mutate(
      { id: summary.shift.id, closingCash: values.closingCash, notes: values.notes || null },
      {
        onSuccess: () => {
          form.reset();
          onClose();
        },
        onError: (err) => {
          if (!applyServerErrors(err, form.setError))
            form.setError("root", { message: err.message });
        },
      },
    );
  });

  return (
    <Dialog
      open={Boolean(summary)}
      onClose={onClose}
      title="Close shift"
      description="Count the drawer and record the amount. Any difference is saved as variance."
      size="lg"
      dismissible={!closeShift.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={closeShift.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="close-shift-form"
            variant="secondary"
            loading={closeShift.isPending}
          >
            Close shift
          </Button>
        </>
      }
    >
      {summary && <ShiftSummaryView summary={summary} />}
      <form id="close-shift-form" onSubmit={submit} className="mt-5 space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField
          label="Counted cash in drawer"
          error={errors.closingCash?.message}
          hint={
            variance !== null
              ? `Variance: ${variance >= 0 ? "+" : ""}${money(variance)}`
              : undefined
          }
          required
        >
          <MoneyInput prefix={symbol} autoFocus {...form.register("closingCash")} />
        </FormField>
        <FormField label="Notes" error={errors.notes?.message}>
          <Textarea {...form.register("notes")} rows={2} />
        </FormField>
      </form>
    </Dialog>
  );
}
