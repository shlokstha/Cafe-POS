import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import { useCreateExpense, useUpdateExpense } from "../hooks/use-expenses";
import type { Expense } from "../types/expense.types";
import { ExpenseForm } from "./expense-form";

export function ExpenseDialog({
  open,
  expense,
  onClose,
}: {
  open: boolean;
  expense: Expense | null;
  onClose: () => void;
}) {
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const pending = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={expense ? "Edit expense" : "Record expense"}
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" loading={pending}>
            {expense ? "Save changes" : "Record expense"}
          </Button>
        </>
      }
    >
      <ExpenseForm
        key={expense?.id ?? `new-${open}`}
        id="expense-form"
        expense={expense}
        onSubmit={(values, form) => {
          const body = { ...values, vendor: values.vendor || null };
          const options = {
            onSuccess: onClose,
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (expense) update.mutate({ id: expense.id, body }, options);
          else create.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
