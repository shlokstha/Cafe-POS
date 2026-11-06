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

export function ExpenseCategoriesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const categories = useExpenseCategories();
  const create = useCreateExpenseCategory();
  const form = useForm<ExpenseCategoryFormValues>({
    resolver: zodResolver(expenseCategorySchema),
    defaultValues: { name: "" },
  });

  const submit = form.handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: () => form.reset(),
      onError: (err) => {
        if (!applyServerErrors(err, form.setError)) form.setError("name", { message: err.message });
      },
    }),
  );

  return (
    <Dialog open={open} onClose={onClose} title="Expense categories" size="md">
      <form onSubmit={submit} className="mb-4 flex items-start gap-2" noValidate>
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
        <Button type="submit" loading={create.isPending}>
          Add
        </Button>
      </form>
      {categories.isLoading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : !categories.data?.length ? (
        <EmptyState title="No categories yet" />
      ) : (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {categories.data.map((c) => (
            <CategoryRow key={c.id} category={c} />
          ))}
        </ul>
      )}
    </Dialog>
  );
}

function CategoryRow({ category }: { category: ExpenseCategory }) {
  const update = useUpdateExpenseCategory();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);

  const save = () => {
    if (!name.trim() || name.trim() === category.name) {
      setEditing(false);
      return;
    }
    update.mutate(
      { id: category.id, body: { name: name.trim() } },
      { onSuccess: () => setEditing(false) },
    );
  };

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      {editing ? (
        <>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-label="Category name"
            className="h-9"
            autoFocus
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
          />
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Save"
            onClick={save}
            loading={update.isPending}
          >
            {!update.isPending && <Check className="size-4" />}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Cancel"
            onClick={() => {
              setName(category.name);
              setEditing(false);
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
            onClick={() => setEditing(true)}
          >
            <Pencil className="size-4" />
          </Button>
          <Switch
            checked={category.isActive}
            disabled={update.isPending}
            onCheckedChange={(isActive) => update.mutate({ id: category.id, body: { isActive } })}
          />
        </>
      )}
    </li>
  );
}
