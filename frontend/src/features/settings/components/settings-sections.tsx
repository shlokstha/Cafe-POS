import { Controller, type UseFormReturn } from "react-hook-form";
import { ImageUpload } from "@/components/common/image-upload";
import { FormField, MoneyInput } from "@/components/forms";
import {
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Input,
  Select,
  Switch,
  Textarea,
} from "@/components/ui";
import { ORDER_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { OrderType, PaymentMethod } from "@/types/api";
import { DATE_FORMATS, TIME_FORMATS, type SettingsFormValues } from "../schemas/settings-schema";

type SettingsSectionForm = UseFormReturn<SettingsFormValues>;

const COMMON_TIMEZONES = [
  "Asia/Kathmandu",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Bangkok",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "UTC",
];

/** Toggles a value in an array-valued field. */
function toggleSelectedValue<T>(selectedValues: T[], value: T, isEnabled: boolean) {
  return isEnabled ? [...new Set([...selectedValues, value])] : selectedValues.filter((selectedValue) => selectedValue !== value);
}

export function BusinessSection({ form }: { form: SettingsSectionForm }) {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader title="Business" description="Shown on receipts." />
      <CardBody className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Business name"
          error={errors.businessName?.message}
          required
          className="sm:col-span-2"
        >
          <Input {...form.register("businessName")} />
        </FormField>
        <FormField label="Address" error={errors.address?.message} className="sm:col-span-2">
          <Textarea rows={2} {...form.register("address")} />
        </FormField>
        <FormField label="Phone" error={errors.phone?.message}>
          <Input type="tel" {...form.register("phone")} />
        </FormField>
        <FormField label="Email" error={errors.email?.message}>
          <Input type="email" {...form.register("email")} />
        </FormField>
        <FormField
          label="Tax registration number"
          error={errors.taxRegistrationNumber?.message}
          hint="e.g. PAN/VAT number"
        >
          <Input {...form.register("taxRegistrationNumber")} />
        </FormField>
        <div className="space-y-1.5">
          <span className="text-sm font-medium text-stone-700">Logo</span>
          <Controller
            control={form.control}
            name="logoUrl"
            render={({ field }) => (
              <ImageUpload
                value={field.value}
                onChange={(logoUrl) => field.onChange(logoUrl)}
                label="Upload logo"
              />
            )}
          />
        </div>
      </CardBody>
    </Card>
  );
}

export function RegionalSection({ form }: { form: SettingsSectionForm }) {
  const { errors } = form.formState;
  const currentTimeZone = form.getValues("timezone");
  const timeZoneOptions = COMMON_TIMEZONES.includes(currentTimeZone)
    ? COMMON_TIMEZONES
    : [currentTimeZone, ...COMMON_TIMEZONES];
  return (
    <Card>
      <CardHeader
        title="Regional"
        description="Currency and the time zone that defines a business day for reports."
      />
      <CardBody className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Currency code"
          error={errors.currency?.message}
          hint="ISO code, e.g. NPR"
          required
        >
          <Input maxLength={3} className="uppercase" {...form.register("currency")} />
        </FormField>
        <FormField label="Currency symbol" error={errors.currencySymbol?.message} required>
          <Input {...form.register("currencySymbol")} />
        </FormField>
        <FormField label="Time zone" error={errors.timezone?.message} required>
          <Select {...form.register("timezone")}>
            {timeZoneOptions.map((timeZone) => (
              <option key={timeZone} value={timeZone}>
                {timeZone}
              </option>
            ))}
          </Select>
        </FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Date format" error={errors.dateFormat?.message}>
            <Select {...form.register("dateFormat")}>
              {DATE_FORMATS.map((dateFormat) => (
                <option key={dateFormat} value={dateFormat}>
                  {dateFormat}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField label="Time format" error={errors.timeFormat?.message}>
            <Select {...form.register("timeFormat")}>
              {TIME_FORMATS.map((timeFormat) => (
                <option key={timeFormat} value={timeFormat}>
                  {timeFormat}
                </option>
              ))}
            </Select>
          </FormField>
        </div>
      </CardBody>
    </Card>
  );
}

export function TaxSection({ form }: { form: SettingsSectionForm }) {
  const { errors } = form.formState;
  const taxEnabled = form.watch("taxEnabled");
  const serviceEnabled = form.watch("serviceChargeEnabled");
  return (
    <Card>
      <CardHeader
        title="Tax & service charge"
        description="Prices are tax-exclusive; tax is added at checkout."
      />
      <CardBody className="space-y-5">
        <div
          role="note"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          Tax rates are business configuration, not legal advice — verify local legal requirements
          before production use. Rates are captured on each order when it is created, so changes
          affect new orders only.
        </div>
        <div className="space-y-4">
          <Controller
            control={form.control}
            name="taxEnabled"
            render={({ field }) => (
              <Switch
                id="tax-enabled"
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Charge tax"
              />
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Tax name" error={errors.taxName?.message}>
              <Input disabled={!taxEnabled} {...form.register("taxName")} />
            </FormField>
            <FormField label="Tax rate (%)" error={errors.taxRate?.message}>
              <Input inputMode="decimal" disabled={!taxEnabled} {...form.register("taxRate")} />
            </FormField>
          </div>
          <Controller
            control={form.control}
            name="taxOnServiceCharge"
            render={({ field }) => (
              <Checkbox
                checked={field.value}
                disabled={!taxEnabled}
                onChange={(event) => field.onChange(event.target.checked)}
                label="Apply tax to the service charge"
              />
            )}
          />
        </div>
        <hr className="border-stone-100" />
        <div className="space-y-4">
          <Controller
            control={form.control}
            name="serviceChargeEnabled"
            render={({ field }) => (
              <Switch
                id="service-enabled"
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Charge service charge"
              />
            )}
          />
          <FormField
            label="Service charge (%)"
            error={errors.serviceChargeRate?.message}
            className="sm:max-w-xs"
          >
            <Input
              inputMode="decimal"
              disabled={!serviceEnabled}
              {...form.register("serviceChargeRate")}
            />
          </FormField>
          <fieldset disabled={!serviceEnabled}>
            <legend className="mb-2 text-sm font-medium text-stone-700">Applies to</legend>
            <Controller
              control={form.control}
              name="serviceChargeOrderTypes"
              render={({ field }) => (
                <div className="flex flex-wrap gap-4">
                  {(Object.keys(ORDER_TYPE_LABEL) as OrderType[]).map((orderType) => (
                    <Checkbox
                      key={orderType}
                      label={ORDER_TYPE_LABEL[orderType]}
                      disabled={!serviceEnabled}
                      checked={field.value.includes(orderType)}
                      onChange={(event) => field.onChange(toggleSelectedValue(field.value, orderType, event.target.checked))}
                    />
                  ))}
                </div>
              )}
            />
          </fieldset>
        </div>
      </CardBody>
    </Card>
  );
}

export function OrdersPaymentsSection({ form, symbol }: { form: SettingsSectionForm; symbol: string }) {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader title="Orders & payments" />
      <CardBody className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField
            label="Order number prefix"
            error={errors.orderNumberPrefix?.message}
            hint="e.g. ORD → ORD-261026-0001"
          >
            <Input
              className="uppercase"
              {...form.register("orderNumberPrefix", {
                setValueAs: (orderNumberPrefix: string) => orderNumberPrefix.toUpperCase(),
              })}
            />
          </FormField>
          <FormField label="Default delivery fee" error={errors.defaultDeliveryFee?.message}>
            <MoneyInput prefix={symbol} {...form.register("defaultDeliveryFee")} />
          </FormField>
          <FormField
            label="Cashier discount limit (%)"
            error={errors.cashierMaxDiscountPercent?.message}
            hint="Larger discounts need a manager. 0 = cashiers cannot discount."
          >
            <Input inputMode="decimal" {...form.register("cashierMaxDiscountPercent")} />
          </FormField>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-700">
            Accepted payment methods
          </legend>
          <Controller
            control={form.control}
            name="enabledPaymentMethods"
            render={({ field }) => (
              <div className="flex flex-wrap gap-4">
                {(Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[]).map((paymentMethod) => (
                  <Checkbox
                    key={paymentMethod}
                    label={PAYMENT_METHOD_LABEL[paymentMethod]}
                    checked={field.value.includes(paymentMethod)}
                    onChange={(event) => field.onChange(toggleSelectedValue(field.value, paymentMethod, event.target.checked))}
                  />
                ))}
              </div>
            )}
          />
          {errors.enabledPaymentMethods && (
            <p className="mt-1 text-sm text-red-600">{errors.enabledPaymentMethods.message}</p>
          )}
          <p className="mt-2 text-xs text-stone-500">
            Card, QR and wallet payments are recorded by staff; the POS does not verify them with a
            payment provider.
          </p>
        </fieldset>
      </CardBody>
    </Card>
  );
}

export function ReceiptSection({ form }: { form: SettingsSectionForm }) {
  const { errors } = form.formState;
  return (
    <Card>
      <CardHeader title="Receipt" />
      <CardBody className="space-y-4">
        <FormField label="Header text" error={errors.receiptHeader?.message}>
          <Textarea rows={2} {...form.register("receiptHeader")} />
        </FormField>
        <FormField label="Footer text" error={errors.receiptFooter?.message}>
          <Textarea rows={2} {...form.register("receiptFooter")} />
        </FormField>
        <Controller
          control={form.control}
          name="receiptShowLogo"
          render={({ field }) => (
            <Switch
              id="receipt-logo"
              checked={field.value}
              onCheckedChange={field.onChange}
              label="Print logo on receipts"
            />
          )}
        />
      </CardBody>
    </Card>
  );
}
