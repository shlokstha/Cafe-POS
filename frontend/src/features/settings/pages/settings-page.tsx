import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/page-header";
import { applyServerErrors } from "@/components/forms";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { Button } from "@/components/ui";
import {
  BusinessSection,
  OrdersPaymentsSection,
  ReceiptSection,
  RegionalSection,
  TaxSection,
} from "../components/settings-sections";
import { useSettings, useUpdateSettings } from "../hooks/use-settings";
import { settingsSchema, type SettingsFormValues } from "../schemas/settings-schema";
import type { BusinessSettings, UpdateSettingsRequest } from "../types/settings.types";

function toFormValues(s: BusinessSettings): SettingsFormValues {
  return {
    businessName: s.businessName,
    address: s.address ?? "",
    phone: s.phone ?? "",
    email: s.email ?? "",
    taxRegistrationNumber: s.taxRegistrationNumber ?? "",
    logoUrl: s.logoUrl,
    currency: s.currency,
    currencySymbol: s.currencySymbol,
    timezone: s.timezone,
    dateFormat: s.dateFormat as SettingsFormValues["dateFormat"],
    timeFormat: s.timeFormat as SettingsFormValues["timeFormat"],
    taxEnabled: s.taxEnabled,
    taxName: s.taxName,
    taxRate: s.taxRate,
    taxOnServiceCharge: s.taxOnServiceCharge,
    serviceChargeEnabled: s.serviceChargeEnabled,
    serviceChargeRate: s.serviceChargeRate,
    serviceChargeOrderTypes: s.serviceChargeOrderTypes,
    defaultDeliveryFee: s.defaultDeliveryFee,
    cashierMaxDiscountPercent: s.cashierMaxDiscountPercent,
    receiptHeader: s.receiptHeader ?? "",
    receiptFooter: s.receiptFooter ?? "",
    receiptShowLogo: s.receiptShowLogo,
    orderNumberPrefix: s.orderNumberPrefix,
    enabledPaymentMethods: s.enabledPaymentMethods,
  };
}

const NULLABLE_TEXT = new Set([
  "address",
  "phone",
  "email",
  "taxRegistrationNumber",
  "receiptHeader",
  "receiptFooter",
]);

export default function SettingsPage() {
  const settings = useSettings();
  if (settings.isLoading) return <PageLoader />;
  if (settings.error || !settings.data)
    return <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />;
  return <SettingsForm settings={settings.data} />;
}

function SettingsForm({ settings }: { settings: BusinessSettings }) {
  const update = useUpdateSettings();
  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toFormValues(settings),
  });
  const { isDirty, dirtyFields } = form.formState;

  const submit = form.handleSubmit((values) => {
    // Send only the fields that changed.
    const body: Record<string, unknown> = {};
    for (const key of Object.keys(dirtyFields) as (keyof SettingsFormValues)[]) {
      const value = values[key];
      body[key] =
        NULLABLE_TEXT.has(key) && value === ""
          ? null
          : key === "currency"
            ? String(value).toUpperCase()
            : value;
    }
    if (!Object.keys(body).length) return;
    update.mutate(body as UpdateSettingsRequest, {
      onSuccess: (saved) => {
        toast.success("Settings saved");
        form.reset(toFormValues(saved));
      },
      onError: (err) => {
        if (applyServerErrors(err, form.setError)) toast.error("Some settings are invalid");
        else toast.error(err.message);
      },
    });
  });

  const saveButton = (
    <Button type="submit" form="settings-form" disabled={!isDirty} loading={update.isPending}>
      <Save className="size-4" />
      Save changes
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Settings"
        description="Business details, tax, receipts and payment configuration."
        actions={
          <>
            {isDirty && (
              <Button
                variant="ghost"
                onClick={() => form.reset(toFormValues(settings))}
                disabled={update.isPending}
              >
                Discard
              </Button>
            )}
            {saveButton}
          </>
        }
      />
      <form id="settings-form" onSubmit={submit} className="space-y-6" noValidate>
        <BusinessSection form={form} />
        <RegionalSection form={form} />
        <TaxSection form={form} />
        <OrdersPaymentsSection
          form={form}
          symbol={form.watch("currencySymbol") || settings.currencySymbol}
        />
        <ReceiptSection form={form} />
        <div className="flex justify-end">{saveButton}</div>
      </form>
    </>
  );
}
