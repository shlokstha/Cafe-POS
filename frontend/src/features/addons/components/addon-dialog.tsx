import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, MoneyInput, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Input, Switch } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useCreateAddon, useUpdateAddon } from "../hooks/use-addons";
import { addonSchema, type AddonFormValues } from "../schemas/addon-schema";
import type { Addon } from "../types/addon.types";

interface AddonDialogProps {
  open: boolean;
  addon: Addon | null;
  onClose: () => void;
}

export function AddonDialog({ open: isAddonDialogOpen, addon, onClose }: AddonDialogProps) {
  const createAddonMutation = useCreateAddon();
  const updateAddonMutation = useUpdateAddon();
  const isSavingAddon = createAddonMutation.isPending || updateAddonMutation.isPending;
  return (
    <Dialog
      open={isAddonDialogOpen}
      onClose={onClose}
      title={addon ? "Edit add-on" : "New add-on"}
      size="sm"
      dismissible={!isSavingAddon}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSavingAddon}>
            Cancel
          </Button>
          <Button type="submit" form="addon-form" loading={isSavingAddon}>
            {addon ? "Save changes" : "Create add-on"}
          </Button>
        </>
      }
    >
      <AddonForm
        key={addon?.id ?? "new"}
        addon={addon}
        onSubmit={(values, setError) => {
          const options = {
            onSuccess: onClose,
            onError: (err: unknown) => {
              if (!applyServerErrors(err, setError))
                setError("root", { message: (err as Error).message });
            },
          };
          if (addon) updateAddonMutation.mutate({ id: addon.id, body: values }, options);
          else createAddonMutation.mutate(values, options);
        }}
      />
    </Dialog>
  );
}

function AddonForm({
  addon,
  onSubmit,
}: {
  addon: Addon | null;
  onSubmit: (
    values: AddonFormValues,
    setError: ReturnType<typeof useForm<AddonFormValues>>["setError"],
  ) => void;
}) {
  const { symbol } = useFormatters();
  const form = useForm<AddonFormValues>({
    resolver: zodResolver(addonSchema),
    defaultValues: {
      name: addon?.name ?? "",
      price: addon?.price ?? "",
      isActive: addon?.isActive ?? true,
    },
  });
  const { errors } = form.formState;
  return (
    <form
      id="addon-form"
      onSubmit={form.handleSubmit((addonValues) => onSubmit(addonValues, form.setError))}
      className="space-y-4"
      noValidate
    >
      {errors.root && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.root.message}
        </p>
      )}
      <FormField
        label="Name"
        error={errors.name?.message}
        hint="e.g. Oat milk, Extra shot"
        required
      >
        <Input autoFocus {...form.register("name")} />
      </FormField>
      <FormField
        label="Extra price"
        error={errors.price?.message}
        hint="Use 0 for free choices"
        required
      >
        <MoneyInput prefix={symbol} {...form.register("price")} />
      </FormField>
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch
            id="addon-active"
            checked={field.value}
            onCheckedChange={field.onChange}
            label="Active"
            description="Offered on the POS"
          />
        )}
      />
    </form>
  );
}
