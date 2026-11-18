import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUpload } from "@/components/common/image-upload";
import { FormField, MoneyInput } from "@/components/forms";
import { Input, Select } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import { useExpenseCategories } from "../hooks/use-expenses";
import { expenseSchema, type ExpenseFormValues } from "../schemas/expense-schema";
import type { Expense } from "../types/expense.types";

interface ExpenseFormProps {
  id: string;
  expense?: Expense | null;
  onSubmit: (
    values: ExpenseFormValues,
    form: ReturnType<typeof useForm<ExpenseFormValues>>,
  ) => void;
}

export function ExpenseForm({ id, expense, onSubmit }: ExpenseFormProps) {
  const { symbol, today } = useFormatters();
  const expenseCategoriesQuery = useExpenseCategories();
  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      categoryId: expense?.category.id ?? "",
      description: expense?.description ?? "",
      amount: expense?.amount ?? "",
      expenseDate: expense?.expenseDate ?? today(),
      paymentMethod: expense?.paymentMethod ?? "CASH",
      vendor: expense?.vendor ?? "",
      receiptUrl: expense?.receiptUrl ?? null,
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
      <FormField label="Category" error={errors.categoryId?.message} required>
        <Select {...form.register("categoryId")}>
          <option value="">Choose a category…</option>
          {expenseCategoriesQuery.data
            ?.filter((expenseCategory) => expenseCategory.isActive || expenseCategory.id === expense?.category.id)
            .map((expenseCategory) => (
              <option key={expenseCategory.id} value={expenseCategory.id}>
                {expenseCategory.name}
              </option>
            ))}
        </Select>
      </FormField>
      <FormField label="Description" error={errors.description?.message} required>
        <Input {...form.register("description")} placeholder="e.g. Electricity bill — October" />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Amount" error={errors.amount?.message} required>
          <MoneyInput prefix={symbol} {...form.register("amount")} />
        </FormField>
        <FormField label="Date" error={errors.expenseDate?.message} required>
          <Input type="date" {...form.register("expenseDate")} />
        </FormField>
        <FormField label="Paid with" error={errors.paymentMethod?.message} required>
          <Select {...form.register("paymentMethod")}>
            {Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Vendor" error={errors.vendor?.message}>
          <Input {...form.register("vendor")} />
        </FormField>
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium text-stone-700">Receipt (image or PDF)</span>
        <Controller
          control={form.control}
          name="receiptUrl"
          render={({ field }) => (
            <ImageUpload
              kind="document"
              label="Attach receipt"
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </div>
    </form>
  );
}
