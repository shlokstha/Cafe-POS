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
  const resetStaffPasswordMutation = useResetStaffPassword();
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { temporaryPassword: "" },
  });
  const { errors } = form.formState;

  const closeResetPasswordDialog = () => {
    form.reset();
    onClose();
  };

  const handleStaffPasswordSubmit = form.handleSubmit((values) => {
    if (!member) return;
    resetStaffPasswordMutation.mutate(
      { id: member.id, temporaryPassword: values.temporaryPassword },
      {
        onSuccess: closeResetPasswordDialog,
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
      onClose={closeResetPasswordDialog}
      title="Reset password"
      description={
        member
          ? `Set a new password for ${member.name}. They will be signed out and can sign in with this password.`
          : undefined
      }
      size="sm"
      dismissible={!resetStaffPasswordMutation.isPending}
      footer={
        <>
          <Button
            variant="outline"
            onClick={closeResetPasswordDialog}
            disabled={resetStaffPasswordMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="reset-password-form"
            loading={resetStaffPasswordMutation.isPending}
          >
            Set password
          </Button>
        </>
      }
    >
      <form
        id="reset-password-form"
        onSubmit={handleStaffPasswordSubmit}
        className="space-y-4"
        noValidate
      >
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField
          label="New password"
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
