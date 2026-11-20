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

function toSettingsFormValues(settings: BusinessSettings): SettingsFormValues {
  return {
    businessName: settings.businessName,
    address: settings.address ?? "",
    phone: settings.phone ?? "",
    email: settings.email ?? "",
    taxRegistrationNumber: settings.taxRegistrationNumber ?? "",
    logoUrl: settings.logoUrl,
    currency: settings.currency,
    currencySymbol: settings.currencySymbol,
    timezone: settings.timezone,
    dateFormat: settings.dateFormat as SettingsFormValues["dateFormat"],
    timeFormat: settings.timeFormat as SettingsFormValues["timeFormat"],
    taxEnabled: settings.taxEnabled,
    taxName: settings.taxName,
    taxRate: settings.taxRate,
    taxOnServiceCharge: settings.taxOnServiceCharge,
    serviceChargeEnabled: settings.serviceChargeEnabled,
    serviceChargeRate: settings.serviceChargeRate,
    serviceChargeOrderTypes: settings.serviceChargeOrderTypes,
    defaultDeliveryFee: settings.defaultDeliveryFee,
    cashierMaxDiscountPercent: settings.cashierMaxDiscountPercent,
    receiptHeader: settings.receiptHeader ?? "",
    receiptFooter: settings.receiptFooter ?? "",
    receiptShowLogo: settings.receiptShowLogo,
    orderNumberPrefix: settings.orderNumberPrefix,
    enabledPaymentMethods: settings.enabledPaymentMethods,
  };
}

const NULLABLE_SETTINGS_TEXT_FIELDS = new Set([
  "address",
  "phone",
  "email",
  "taxRegistrationNumber",
  "receiptHeader",
  "receiptFooter",
]);

export default function SettingsPage() {
  const settingsQuery = useSettings();
  if (settingsQuery.isLoading) return <PageLoader />;
  if (settingsQuery.error || !settingsQuery.data)
    return <ErrorState error={settingsQuery.error} onRetry={() => void settingsQuery.refetch()} />;
  return <SettingsForm settings={settingsQuery.data} />;
}

function SettingsForm({ settings }: { settings: BusinessSettings }) {
  const updateSettingsMutation = useUpdateSettings();
  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toSettingsFormValues(settings),
  });
  const { isDirty, dirtyFields } = form.formState;

  const handleSettingsSubmit = form.handleSubmit((values) => {
    // Send only the fields that changed.
    const body: Record<string, unknown> = {};
    for (const key of Object.keys(dirtyFields) as (keyof SettingsFormValues)[]) {
      const value = values[key];
      body[key] =
        NULLABLE_SETTINGS_TEXT_FIELDS.has(key) && value === ""
          ? null
          : key === "currency"
            ? String(value).toUpperCase()
            : value;
    }
    if (!Object.keys(body).length) return;
    updateSettingsMutation.mutate(body as UpdateSettingsRequest, {
      onSuccess: (saved) => {
        toast.success("Settings saved");
        form.reset(toSettingsFormValues(saved));
      },
      onError: (err) => {
        if (applyServerErrors(err, form.setError)) toast.error("Some settings are invalid");
        else toast.error(err.message);
      },
    });
  });

  const saveButton = (
    <Button
      type="submit"
      form="settings-form"
      disabled={!isDirty}
      loading={updateSettingsMutation.isPending}
    >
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
                onClick={() => form.reset(toSettingsFormValues(settings))}
                disabled={updateSettingsMutation.isPending}
              >
                Discard
              </Button>
            )}
            {saveButton}
          </>
        }
      />
      <form id="settings-form" onSubmit={handleSettingsSubmit} className="space-y-6" noValidate>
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
