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

export function CategoryDialog({ open: isCategoryDialogOpen, category, onClose }: CategoryDialogProps) {
  const createCategoryMutation = useCreateCategory();
  const updateCategoryMutation = useUpdateCategory();
  const isSavingCategory = createCategoryMutation.isPending || updateCategoryMutation.isPending;

  return (
    <Dialog
      open={isCategoryDialogOpen}
      onClose={onClose}
      title={category ? "Edit category" : "New category"}
      dismissible={!isSavingCategory}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingCategory}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={isSavingCategory}>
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
          if (category) updateCategoryMutation.mutate({ id: category.id, body }, options);
          else createCategoryMutation.mutate(body, options);
        }}
      />
    </Dialog>
  );
}
