import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField } from "@/components/forms";
import { Input, Textarea } from "@/components/ui";
import { customerSchema, type CustomerFormValues } from "../schemas/customer-schema";
import type { Customer } from "../types/customer.types";

interface CustomerFormProps {
  id: string;
  customer?: Customer | null;
  defaultValues?: Partial<{ name: string; phone: string; address: string }>;
  onSubmit: (
    values: CustomerFormValues,
    form: ReturnType<typeof useForm<CustomerFormValues>>,
  ) => void;
}

export function CustomerForm({ id, customer, defaultValues, onSubmit }: CustomerFormProps) {
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: customer?.name ?? defaultValues?.name ?? "",
      phone: customer?.phone ?? defaultValues?.phone ?? "",
      email: customer?.email ?? "",
      address: customer?.address ?? defaultValues?.address ?? "",
      notes: customer?.notes ?? "",
    },
  });
  const { errors } = form.formState;

  return (
    <form
      id={id}
      onSubmit={form.handleSubmit((formValues) => onSubmit(formValues, form))}
      className="space-y-4"
      noValidate
    >
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.root.message}
        </p>
      )}
      <p className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-500">
        Only collect the details you need to serve and deliver orders.
      </p>
      <FormField label="Name" error={errors.name?.message} required>
        <Input autoFocus autoComplete="off" {...form.register("name")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="off" {...form.register("phone")} />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...form.register("email")} />
        </FormField>
      </div>
      <FormField label="Address" error={errors.address?.message} hint="Used for delivery orders">
        <Textarea rows={2} {...form.register("address")} />
      </FormField>
      <FormField label="Notes" error={errors.notes?.message}>
        <Textarea rows={2} {...form.register("notes")} />
      </FormField>
    </form>
  );
}
