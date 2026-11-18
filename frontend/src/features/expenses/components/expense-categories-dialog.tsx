import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Pencil, X } from "lucide-react";
import { applyServerErrors } from "@/components/forms";
import { EmptyState } from "@/components/feedback/states";
import { Button, Dialog, Input, Spinner, Switch } from "@/components/ui";
import {
  useCreateExpenseCategory,
  useExpenseCategories,
  useUpdateExpenseCategory,
} from "../hooks/use-expenses";
import { expenseCategorySchema, type ExpenseCategoryFormValues } from "../schemas/expense-schema";
import type { ExpenseCategory } from "../types/expense.types";

export function ExpenseCategoriesDialog({ open: isExpenseCategoriesDialogOpen, onClose }: { open: boolean; onClose: () => void }) {
  const expenseCategoriesQuery = useExpenseCategories();
  const createExpenseCategoryMutation = useCreateExpenseCategory();
  const form = useForm<ExpenseCategoryFormValues>({
    resolver: zodResolver(expenseCategorySchema),
    defaultValues: { name: "" },
  });

  const handleExpenseCategorySubmit = form.handleSubmit((values) =>
    createExpenseCategoryMutation.mutate(values, {
      onSuccess: () => form.reset(),
      onError: (err) => {
        if (!applyServerErrors(err, form.setError)) form.setError("name", { message: err.message });
      },
    }),
  );

  return (
    <Dialog open={isExpenseCategoriesDialogOpen} onClose={onClose} title="Expense categories" size="md">
      <form onSubmit={handleExpenseCategorySubmit} className="mb-4 flex items-start gap-2" noValidate>
        <div className="flex-1">
          <Input
            placeholder="New category name"
            aria-label="New category name"
            aria-invalid={Boolean(form.formState.errors.name)}
            {...form.register("name")}
          />
          {form.formState.errors.name && (
            <p className="mt-1 text-sm text-red-600">{form.formState.errors.name.message}</p>
          )}
        </div>
        <Button type="submit" loading={createExpenseCategoryMutation.isPending}>
          Add
        </Button>
      </form>
      {expenseCategoriesQuery.isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : !expenseCategoriesQuery.data?.length ? (
        <EmptyState title="No categories yet" />
      ) : (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {expenseCategoriesQuery.data.map((expenseCategory) => (
            <CategoryRow key={expenseCategory.id} category={expenseCategory} />
          ))}
        </ul>
      )}
    </Dialog>
  );
}

function CategoryRow({ category }: { category: ExpenseCategory }) {
  const updateExpenseCategoryMutation = useUpdateExpenseCategory();
  const [isEditingExpenseCategory, setIsEditingExpenseCategory] = useState(false);
  const [name, setName] = useState(category.name);

  const saveExpenseCategoryName = () => {
    if (!name.trim() || name.trim() === category.name) {
      setIsEditingExpenseCategory(false);
      return;
    }
    updateExpenseCategoryMutation.mutate(
      { id: category.id, body: { name: name.trim() } },
      { onSuccess: () => setIsEditingExpenseCategory(false) },
    );
  };

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      {isEditingExpenseCategory ? (
        <>
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label="Category name"
            className="h-9"
            autoFocus
            onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), saveExpenseCategoryName())}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Save"
            onClick={saveExpenseCategoryName}
            loading={updateExpenseCategoryMutation.isPending}
          >
            {!updateExpenseCategoryMutation.isPending && <Check className="size-4" />}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Cancel"
            onClick={() => {
              setName(category.name);
              setIsEditingExpenseCategory(false);
            }}
          >
            <X className="size-4" />
          </Button>
        </>
      ) : (
        <>
          <div className="flex-1">
            <p className="text-sm font-medium">{category.name}</p>
            <p className="text-xs text-stone-500">{category.expenseCount} expense(s)</p>
          </div>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={`Rename ${category.name}`}
            onClick={() => setIsEditingExpenseCategory(true)}
          >
            <Pencil className="size-4" />
          </Button>
          <Switch
            checked={category.isActive}
            disabled={updateExpenseCategoryMutation.isPending}
            onCheckedChange={(isActive) => updateExpenseCategoryMutation.mutate({ id: category.id, body: { isActive } })}
          />
        </>
      )}
    </li>
  );
}
