import { applyServerErrors } from "@/components/forms";
import { Button, Dialog } from "@/components/ui";
import { useCreateCategory, useUpdateCategory } from "../hooks/use-categories";
import type { Category } from "../types/category.types";
import { CategoryForm } from "./category-form";

interface CategoryDialogProps {
  open: boolean;
  category: Category | null;
  onClose: () => void;
}

export function CategoryDialog({ open, category, onClose }: CategoryDialogProps) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const pending = create.isPending || update.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={category ? "Edit category" : "New category"}
      dismissible={!pending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={pending}>
            {category ? "Save changes" : "Create category"}
          </Button>
        </>
      }
    >
      <CategoryForm
        key={category?.id ?? "new"}
        id="category-form"
        category={category}
        onSubmit={(values, form) => {
          const body = { ...values, description: values.description || null };
          const options = {
            onSuccess: onClose,
            onError: (err: unknown) => {
              if (!applyServerErrors(err, form.setError))
                form.setError("root", { message: (err as Error).message });
            },
          };
          if (category) update.mutate({ id: category.id, body }, options);
          else create.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
