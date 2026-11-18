import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, MoneyInput, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Textarea } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useOpenShift } from "../hooks/use-payments";
import { openShiftSchema, type OpenShiftValues } from "../schemas/payment-schema";

export function OpenShiftDialog({ open: isOpenShiftDialogOpen, onClose }: { open: boolean; onClose: () => void }) {
  const { symbol } = useFormatters();
  const openShiftMutation = useOpenShift();
  const form = useForm<OpenShiftValues>({
    resolver: zodResolver(openShiftSchema),
    defaultValues: { openingCash: "0.00", notes: "" },
  });
  const { errors } = form.formState;

  const handleOpenShiftSubmit = form.handleSubmit((values) =>
    openShiftMutation.mutate(
      { openingCash: values.openingCash, notes: values.notes || null },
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
    ),
  );

  return (
    <Dialog
      open={isOpenShiftDialogOpen}
      onClose={onClose}
      title="Open shift"
      description="Count the cash in the drawer before you start."
      size="sm"
      dismissible={!openShiftMutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={openShiftMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="open-shift-form" loading={openShiftMutation.isPending}>
            Open shift
          </Button>
        </>
      }
    >
      <form id="open-shift-form" onSubmit={handleOpenShiftSubmit} className="space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField label="Opening cash" error={errors.openingCash?.message} required>
          <MoneyInput prefix={symbol} autoFocus {...form.register("openingCash")} />
        </FormField>
        <FormField label="Notes" error={errors.notes?.message}>
          <Textarea {...form.register("notes")} rows={2} />
        </FormField>
      </form>
    </Dialog>
  );
}
