import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowRight, LockKeyhole } from "lucide-react";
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
    <form
      onSubmit={handleChangePasswordSubmit}
      className="space-y-5"
      noValidate
      aria-label="Change password"
    >
      <FormField label="Current password" error={errors.currentPassword?.message} required>
        <Input
          type="password"
          autoComplete="current-password"
          placeholder="Enter your current password"
          {...form.register("currentPassword")}
        />
      </FormField>
      <FormField
        label="New password"
        error={errors.newPassword?.message}
        hint="At least 10 characters with letters and numbers"
        required
      >
        <Input
          type="password"
          autoComplete="new-password"
          placeholder="Create a new password"
          {...form.register("newPassword")}
        />
      </FormField>
      <FormField label="Confirm new password" error={errors.confirmPassword?.message} required>
        <Input
          type="password"
          autoComplete="new-password"
          placeholder="Enter your new password again"
          {...form.register("confirmPassword")}
        />
      </FormField>
      <Button
        type="submit"
        className="w-full justify-center"
        loading={changePasswordMutation.isPending}
      >
        <LockKeyhole className="size-4" aria-hidden />
        Update password
        <ArrowRight className="ml-auto size-4" aria-hidden />
      </Button>
    </form>
  );
}
