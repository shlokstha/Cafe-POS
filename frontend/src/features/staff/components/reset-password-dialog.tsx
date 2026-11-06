import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Input } from "@/components/ui";
import { useResetStaffPassword } from "../hooks/use-staff";
import { resetPasswordSchema, type ResetPasswordValues } from "../schemas/staff-schema";
import type { StaffMember } from "../types/staff.types";

export function ResetPasswordDialog({
  member,
  onClose,
}: {
  member: StaffMember | null;
  onClose: () => void;
}) {
  const reset = useResetStaffPassword();
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { temporaryPassword: "" },
  });
  const { errors } = form.formState;

  const close = () => {
    form.reset();
    onClose();
  };

  const submit = form.handleSubmit((values) => {
    if (!member) return;
    reset.mutate(
      { id: member.id, temporaryPassword: values.temporaryPassword },
      {
        onSuccess: close,
        onError: (err) => {
          if (!applyServerErrors(err, form.setError))
            form.setError("root", { message: err.message });
        },
      },
    );
  });

  return (
    <Dialog
      open={Boolean(member)}
      onClose={close}
      title="Reset password"
      description={
        member
          ? `Set a temporary password for ${member.name}. They will be signed out and must change it at next sign-in.`
          : undefined
      }
      size="sm"
      dismissible={!reset.isPending}
      footer={
        <>
          <Button variant="outline" onClick={close} disabled={reset.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="reset-password-form" loading={reset.isPending}>
            Set temporary password
          </Button>
        </>
      }
    >
      <form id="reset-password-form" onSubmit={submit} className="space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField
          label="Temporary password"
          error={errors.temporaryPassword?.message}
          hint="Min 10 characters with letters and numbers."
          required
        >
          <Input
            type="password"
            autoComplete="new-password"
            autoFocus
            {...form.register("temporaryPassword")}
          />
        </FormField>
      </form>
    </Dialog>
  );
}
