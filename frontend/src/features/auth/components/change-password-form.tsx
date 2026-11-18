import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Input } from "@/components/ui";
import { useChangePassword } from "../hooks/use-auth";
import { changePasswordSchema, type ChangePasswordValues } from "../schemas/auth-schema";

export function ChangePasswordForm({ onSuccess }: { onSuccess?: () => void }) {
  const changePasswordMutation = useChangePassword();
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const { errors } = form.formState;

  const handleChangePasswordSubmit = form.handleSubmit(({ currentPassword, newPassword }) =>
    changePasswordMutation.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast.success("Password changed. Other devices have been signed out.");
          form.reset();
          onSuccess?.();
        },
        onError: (err) => {
          if (!applyServerErrors(err, form.setError)) toast.error(err.message);
        },
      },
    ),
  );

  return (
    <form onSubmit={handleChangePasswordSubmit} className="space-y-4" noValidate>
      <FormField label="Current password" error={errors.currentPassword?.message} required>
        <Input
          type="password"
          autoComplete="current-password"
          {...form.register("currentPassword")}
        />
      </FormField>
      <FormField
        label="New password"
        error={errors.newPassword?.message}
        hint="At least 10 characters with letters and numbers"
        required
      >
        <Input type="password" autoComplete="new-password" {...form.register("newPassword")} />
      </FormField>
      <FormField label="Confirm new password" error={errors.confirmPassword?.message} required>
        <Input type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
      </FormField>
      <Button type="submit" loading={changePasswordMutation.isPending}>
        Update password
      </Button>
    </form>
  );
}
