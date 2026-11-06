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
  const options = useCategoryOptions();
  const move = useMoveProducts();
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
      dismissible={!move.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={move.isPending}>
            Cancel
          </Button>
          <Button
            disabled={!target}
            loading={move.isPending}
            onClick={() =>
              category &&
              move.mutate(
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
        <Select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">Choose a category…</option>
          {options.data
            ?.filter((c) => c.id !== category?.id)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {!c.isActive ? " (inactive)" : ""}
              </option>
            ))}
        </Select>
      </FormField>
    </Dialog>
  );
}
