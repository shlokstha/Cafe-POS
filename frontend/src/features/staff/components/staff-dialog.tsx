import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Input, Select, Switch } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { ROLE_LABEL } from "@/lib/format";
import { useCreateStaff, useUpdateStaff } from "../hooks/use-staff";
import {
  createStaffSchema,
  editStaffSchema,
  type CreateStaffValues,
  type EditStaffValues,
} from "../schemas/staff-schema";
import type { StaffMember } from "../types/staff.types";
import { MANAGEABLE_ROLES } from "./staff-permissions";

interface StaffDialogProps {
  open: boolean;
  member: StaffMember | null;
  onClose: () => void;
}

export function StaffDialog({ open: isStaffDialogOpen, member, onClose }: StaffDialogProps) {
  const createStaffMutation = useCreateStaff();
  const updateStaffMutation = useUpdateStaff();
  const isSavingStaff = createStaffMutation.isPending || updateStaffMutation.isPending;
  return (
    <Dialog
      open={isStaffDialogOpen}
      onClose={onClose}
      title={member ? "Edit staff member" : "Add staff member"}
      dismissible={!isSavingStaff}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingStaff}>
            Cancel
          </Button>
          <Button type="submit" form="staff-form" loading={isSavingStaff}>
            {member ? "Save changes" : "Add staff member"}
          </Button>
        </>
      }
    >
      {member ? (
        <EditStaffForm key={member.id} member={member} onDone={onClose} />
      ) : (
        <CreateStaffForm key={`new-${isStaffDialogOpen}`} onDone={onClose} />
      )}
    </Dialog>
  );
}

function useAssignableRoles() {
  const { user } = useAuth();
  return user ? MANAGEABLE_ROLES[user.role] : [];
}

function CreateStaffForm({ onDone }: { onDone: () => void }) {
  const createStaffMutation = useCreateStaff();
  const roles = useAssignableRoles();
  const form = useForm<CreateStaffValues>({
    resolver: zodResolver(createStaffSchema),
    defaultValues: { name: "", email: "", role: "CASHIER", password: "" },
  });
  const { errors } = form.formState;

  const handleStaffSubmit = form.handleSubmit((values) =>
    createStaffMutation.mutate(values, {
      onSuccess: onDone,
      onError: (err) => {
        if (!applyServerErrors(err, form.setError)) form.setError("root", { message: err.message });
      },
    }),
  );

  return (
    <form id="staff-form" onSubmit={handleStaffSubmit} className="space-y-4" noValidate>
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.root.message}
        </p>
      )}
      <FormField label="Full name" error={errors.name?.message} required>
        <Input autoFocus {...form.register("name")} />
      </FormField>
      <FormField label="Email" error={errors.email?.message} required>
        <Input type="email" autoComplete="off" {...form.register("email")} />
      </FormField>
      <FormField label="Role" error={errors.role?.message} required>
        <Select {...form.register("role")}>
          {roles.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABEL[role]}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField
        label="Temporary password"
        error={errors.password?.message}
        hint="Share it privately. The user must choose a new password at first sign-in. Min 10 characters, letters and numbers."
        required
      >
        <Input type="password" autoComplete="new-password" {...form.register("password")} />
      </FormField>
    </form>
  );
}

function EditStaffForm({ member, onDone }: { member: StaffMember; onDone: () => void }) {
  const { user } = useAuth();
  const updateStaffMutation = useUpdateStaff();
  const roles = useAssignableRoles();
  const isSelf = user?.id === member.id;
  const form = useForm<EditStaffValues>({
    resolver: zodResolver(editStaffSchema),
    defaultValues: {
      name: member.name,
      email: member.email,
      role: member.role,
      isActive: member.isActive,
    },
  });
  const { errors, dirtyFields } = form.formState;
  const roleOptions = roles.includes(member.role) ? roles : [member.role, ...roles];

  const handleStaffSubmit = form.handleSubmit((values) => {
    const body = Object.fromEntries(
      (Object.keys(dirtyFields) as (keyof EditStaffValues)[]).map((fieldName) => [fieldName, values[fieldName]]),
    ) as Partial<EditStaffValues>;
    if (!Object.keys(body).length) return onDone();
    updateStaffMutation.mutate(
      { id: member.id, body },
      {
        onSuccess: onDone,
        onError: (err) => {
          if (!applyServerErrors(err, form.setError))
            form.setError("root", { message: err.message });
        },
      },
    );
  });

  return (
    <form id="staff-form" onSubmit={handleStaffSubmit} className="space-y-4" noValidate>
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.root.message}
        </p>
      )}
      <FormField label="Full name" error={errors.name?.message} required>
        <Input {...form.register("name")} />
      </FormField>
      <FormField label="Email" error={errors.email?.message} required>
        <Input type="email" autoComplete="off" {...form.register("email")} />
      </FormField>
      <FormField
        label="Role"
        error={errors.role?.message}
        hint={
          isSelf
            ? "You cannot change your own role."
            : "Changing the role signs the user out everywhere."
        }
        required
      >
        <Select disabled={isSelf} {...form.register("role")}>
          {roleOptions.map((role) => (
            <option key={role} value={role} disabled={!roles.includes(role)}>
              {ROLE_LABEL[role]}
            </option>
          ))}
        </Select>
      </FormField>
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch
            id="staff-active"
            checked={field.value}
            onCheckedChange={field.onChange}
            disabled={isSelf}
            label="Active"
            description={
              isSelf
                ? "You cannot deactivate your own account."
                : "Inactive accounts cannot sign in."
            }
          />
        )}
      />
    </form>
  );
}
