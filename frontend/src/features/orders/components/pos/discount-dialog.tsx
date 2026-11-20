import { useEffect, useState } from "react";
import { FormField, MoneyInput } from "@/components/forms";
import { Button, Dialog, Input, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import type { DiscountInput, DiscountTypeValue } from "../../types/order.types";

interface DiscountDialogProps {
  open: boolean;
  value: DiscountInput | null;
  pending?: boolean;
  description?: string;
  onClose: () => void;
  onApply: (discount: DiscountInput | null) => void;
}

/** Order-level discount. Limits are enforced by the server; the hint mirrors them for cashiers. */
export function DiscountDialog({
  open,
  value,
  pending,
  description,
  onClose,
  onApply,
}: DiscountDialogProps) {
  const { symbol, settings } = useFormatters();
  const { can } = useAuth();
  const [discountType, setDiscountType] = useState<DiscountTypeValue>("PERCENTAGE");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setDiscountType(value?.type ?? "PERCENTAGE");
      setAmount(value?.value ?? "");
      setReason(value?.reason ?? "");
    }
  }, [open, value]);

  const isDiscountValid =
    /^\d{1,10}(\.\d{1,2})?$/.test(amount) &&
    Number(amount) > 0 &&
    (discountType === "FIXED" || Number(amount) <= 100);
  const cashierDiscountLimit = Number(settings?.cashierMaxDiscountPercent ?? 0);
  const discountPermissionHint = can("orders:discount")
    ? undefined
    : cashierDiscountLimit > 0
      ? `Your role can apply up to ${cashierDiscountLimit}% without a manager.`
      : "Discounts require a manager.";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Discount"
      description={description}
      size="sm"
      dismissible={!pending}
      footer={
        <>
          {value && (
            <Button
              variant="ghost"
              className="mr-auto text-red-600"
              onClick={() => onApply(null)}
              disabled={pending}
            >
              Remove
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button
            disabled={!isDiscountValid}
            loading={pending}
            onClick={() =>
              onApply({ type: discountType, value: amount, reason: reason.trim() || null })
            }
          >
            Apply
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SegmentedControl<DiscountTypeValue>
          ariaLabel="Discount type"
          value={discountType}
          onChange={setDiscountType}
          className="w-full"
          options={[
            { value: "PERCENTAGE", label: "Percent %" },
            { value: "FIXED", label: `Amount ${symbol}` },
          ]}
        />
        <FormField
          label={discountType === "PERCENTAGE" ? "Percentage" : "Amount"}
          hint={discountPermissionHint}
          required
        >
          <MoneyInput
            prefix={discountType === "PERCENTAGE" ? "%" : symbol}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            autoFocus
          />
        </FormField>
        <FormField label="Reason">
          <Input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
            placeholder="e.g. Loyalty, staff meal"
          />
        </FormField>
      </div>
    </Dialog>
  );
}
