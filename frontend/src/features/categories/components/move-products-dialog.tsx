import { useState } from "react";
import { FormField } from "@/components/forms";
import { Button, Dialog, Select } from "@/components/ui";
import { useCategoryOptions, useMoveProducts } from "../hooks/use-categories";
import type { Category } from "../types/category.types";

export function MoveProductsDialog({
  category,
  onClose,
}: {
  category: Category | null;
  onClose: () => void;
}) {
  const categoryOptionsQuery = useCategoryOptions();
  const moveProductsMutation = useMoveProducts();
  const [target, setTarget] = useState("");

  return (
    <Dialog
      open={Boolean(category)}
      onClose={onClose}
      title="Move products"
      description={
        category
          ? `Move all ${category.productCount} product(s) out of “${category.name}”.`
          : undefined
      }
      size="sm"
      dismissible={!moveProductsMutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={moveProductsMutation.isPending}>
            Cancel
          </Button>
          <Button
            disabled={!target}
            loading={moveProductsMutation.isPending}
            onClick={() =>
              category &&
              moveProductsMutation.mutate(
                { id: category.id, body: { targetCategoryId: target } },
                {
                  onSuccess: () => {
                    setTarget("");
                    onClose();
                  },
                },
              )
            }
          >
            Move products
          </Button>
        </>
      }
    >
      <FormField label="Target category" required>
        <Select value={target} onChange={(event) => setTarget(event.target.value)}>
          <option value="">Choose a category…</option>
          {categoryOptionsQuery.data
            ?.filter((categoryOption) => categoryOption.id !== category?.id)
            .map((categoryOption) => (
              <option key={categoryOption.id} value={categoryOption.id}>
                {categoryOption.name}
                {!categoryOption.isActive ? " (inactive)" : ""}
              </option>
            ))}
        </Select>
      </FormField>
    </Dialog>
  );
}
