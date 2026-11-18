import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUpload } from "@/components/common/image-upload";
import { FormField } from "@/components/forms";
import { Input, Switch, Textarea } from "@/components/ui";
import { categorySchema, type CategoryFormValues } from "../schemas/category-schema";
import type { Category } from "../types/category.types";

interface CategoryFormProps {
  id: string;
  category?: Category | null;
  onSubmit: (
    values: CategoryFormValues,
    form: ReturnType<typeof useForm<CategoryFormValues>>,
  ) => void;
}

export function CategoryForm({ id, category, onSubmit }: CategoryFormProps) {
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category?.name ?? "",
      description: category?.description ?? "",
      imageUrl: category?.imageUrl ?? null,
      displayOrder: category?.displayOrder ?? 0,
      isActive: category?.isActive ?? true,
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
      <FormField label="Name" error={errors.name?.message} required>
        <Input autoFocus {...form.register("name")} />
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        <Textarea {...form.register("description")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Display order"
          error={errors.displayOrder?.message}
          hint="Lower numbers appear first on the POS"
        >
          <Input
            type="number"
            min={0}
            {...form.register("displayOrder", { valueAsNumber: true })}
          />
        </FormField>
        <div className="pt-7">
          <Controller
            control={form.control}
            name="isActive"
            render={({ field }) => (
              <Switch
                id="category-active"
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Active"
                description="Show on the POS"
              />
            )}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium text-stone-700">Image</span>
        <Controller
          control={form.control}
          name="imageUrl"
          render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} />}
        />
      </div>
    </form>
  );
}
