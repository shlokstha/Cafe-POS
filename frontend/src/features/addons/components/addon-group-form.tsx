import { Controller, useForm, type UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import { FormField } from "@/components/forms";
import {
  Card,
  CardBody,
  CardHeader,
  Input,
  SegmentedControl,
  Switch,
  Textarea,
} from "@/components/ui";
import { addonGroupSchema, type AddonGroupFormValues } from "../schemas/addon-schema";
import type { AddonGroup, SelectionType } from "../types/addon.types";
import { describeRule } from "../utils/rule-summary";
import { AddonItemsEditor } from "./addon-items-editor";

interface AddonGroupFormProps {
  id: string;
  group?: AddonGroup | null;
  onSubmit: (values: AddonGroupFormValues, form: UseFormReturn<AddonGroupFormValues>) => void;
}

export function AddonGroupForm({ id, group, onSubmit }: AddonGroupFormProps) {
  const form = useForm<AddonGroupFormValues>({
    resolver: zodResolver(addonGroupSchema),
    defaultValues: {
      name: group?.name ?? "",
      description: group?.description ?? "",
      selectionType: group?.selectionType ?? "MULTIPLE",
      isRequired: group?.isRequired ?? false,
      minSelections: group?.minSelections ?? 0,
      maxSelections: group?.maxSelections ?? null,
      isActive: group?.isActive ?? true,
      items: group?.items.map((addonItem) => ({ addonId: addonItem.addonId, isDefault: addonItem.isDefault })) ?? [],
    },
  });
  const { errors } = form.formState;
  const [selectionType, isRequired, minSelections, maxSelections] = form.watch([
    "selectionType",
    "isRequired",
    "minSelections",
    "maxSelections",
  ]);
  const isSingle = selectionType === "SINGLE";

  const handleSelectionTypeChange = (nextSelectionType: SelectionType) => {
    form.setValue("selectionType", nextSelectionType);
    if (nextSelectionType === "SINGLE") {
      form.setValue("maxSelections", 1);
      form.setValue("minSelections", isRequired ? 1 : 0);
      // A single-select group can only have one default.
      const items = form.getValues("items");
      let hasDefaultAddon = false;
      items.forEach((item, itemIndex) => {
        if (item.isDefault) {
          if (hasDefaultAddon) form.setValue(`items.${itemIndex}.isDefault`, false);
          hasDefaultAddon = true;
        }
      });
    }
  };

  const handleRequiredChange = (nextIsRequired: boolean) => {
    form.setValue("isRequired", nextIsRequired, { shouldValidate: form.formState.isSubmitted });
    const minimumSelections = form.getValues("minSelections");
    if (nextIsRequired && (!minimumSelections || minimumSelections < 1)) form.setValue("minSelections", 1);
    if (!nextIsRequired) form.setValue("minSelections", 0);
  };

  const selectionRuleSummary = describeRule({
    selectionType,
    isRequired,
    minSelections: Number.isFinite(minSelections) ? minSelections : 0,
    maxSelections: isSingle ? 1 : Number.isFinite(maxSelections ?? NaN) ? maxSelections : null,
  });

  return (
    <form
      id={id}
      onSubmit={form.handleSubmit((formValues) =>
        onSubmit({ ...formValues, maxSelections: formValues.selectionType === "SINGLE" ? 1 : formValues.maxSelections }, form),
      )}
      className="grid gap-6 lg:grid-cols-5"
      noValidate
    >
      <div className="space-y-6 lg:col-span-3">
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <Card>
          <CardHeader title="Details" />
          <CardBody className="space-y-4">
            <FormField
              label="Name"
              error={errors.name?.message}
              hint="Shown to staff on the POS, e.g. “Milk choice”"
              required
            >
              <Input autoFocus {...form.register("name")} />
            </FormField>
            <FormField label="Description" error={errors.description?.message}>
              <Textarea rows={2} {...form.register("description")} />
            </FormField>
            <Controller
              control={form.control}
              name="isActive"
              render={({ field }) => (
                <Switch
                  id="group-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  label="Active"
                  description="Inactive groups are hidden on the POS"
                />
              )}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            title="Add-ons in this group"
            description="Order here is the order staff see. Defaults are pre-selected."
          />
          <CardBody>
            <AddonItemsEditor
              control={form.control}
              setValue={form.setValue}
              singleDefault={isSingle}
              knownItems={group?.items}
              error={errors.items?.message ?? errors.items?.root?.message}
            />
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6 lg:col-span-2">
        <Card>
          <CardHeader title="Selection rules" />
          <CardBody className="space-y-4">
            <div className="space-y-1.5">
              <span className="text-sm font-medium text-stone-700">Selection type</span>
              <SegmentedControl<SelectionType>
                ariaLabel="Selection type"
                className="w-full"
                value={selectionType}
                onChange={handleSelectionTypeChange}
                options={[
                  { value: "SINGLE", label: "Single choice" },
                  { value: "MULTIPLE", label: "Multiple choice" },
                ]}
              />
            </div>
            <Switch
              id="group-required"
              checked={isRequired}
              onCheckedChange={handleRequiredChange}
              label="Required"
              description="Staff must pick before adding the item"
            />
            {errors.isRequired && (
              <p className="text-sm text-red-600">{errors.isRequired.message}</p>
            )}
            {!isSingle && (
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Minimum" error={errors.minSelections?.message}>
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    {...form.register("minSelections", { valueAsNumber: true })}
                  />
                </FormField>
                <FormField
                  label="Maximum"
                  error={errors.maxSelections?.message}
                  hint="Empty = no limit"
                >
                  <Input
                    type="number"
                    min={1}
                    max={50}
                    {...form.register("maxSelections", {
                      setValueAs: (inputValue: unknown) =>
                        inputValue === "" || inputValue === null || inputValue === undefined ? null : Number(inputValue),
                    })}
                  />
                </FormField>
              </div>
            )}
            {isSingle && errors.minSelections && (
              <p className="text-sm text-red-600">{errors.minSelections.message}</p>
            )}
            <div
              className="bg-brand-50 text-brand-800 flex gap-2 rounded-lg px-3 py-2.5 text-sm"
              aria-live="polite"
            >
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {selectionRuleSummary}
            </div>
          </CardBody>
        </Card>
      </div>
    </form>
  );
}
