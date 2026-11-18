import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import { useCreateExpense, useUpdateExpense } from "../hooks/use-expenses";
import type { Expense } from "../types/expense.types";
import { ExpenseForm } from "./expense-form";

export function ExpenseDialog({
  open: isExpenseDialogOpen,
  expense,
  onClose,
}: {
  open: boolean;
  expense: Expense | null;
  onClose: () => void;
}) {
  const createExpenseMutation = useCreateExpense();
  const updateExpenseMutation = useUpdateExpense();
  const isSavingExpense = createExpenseMutation.isPending || updateExpenseMutation.isPending;

  return (
    <Dialog
      open={isExpenseDialogOpen}
      onClose={onClose}
      title={expense ? "Edit expense" : "Record expense"}
      dismissible={!isSavingExpense}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingExpense}>
            Cancel
          </Button>
          <Button type="submit" form="expense-form" loading={isSavingExpense}>
            {expense ? "Save changes" : "Record expense"}
          </Button>
        </>
      }
    >
      <ExpenseForm
        key={expense?.id ?? `new-${isExpenseDialogOpen}`}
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
          if (expense) updateExpenseMutation.mutate({ id: expense.id, body }, options);
          else createExpenseMutation.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
