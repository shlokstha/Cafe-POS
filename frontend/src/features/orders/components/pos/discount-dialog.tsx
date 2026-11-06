import { useEffect, useState } from "react";
import { FormField, MoneyInput } from "@/components/forms";
import { Button, Dialog, Input, SegmentedControl } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import type { DiscountInput, DiscountTypeValue } from "../../types/order.types";

interface Props {
  open: boolean;
  value: DiscountInput | null;
  pending?: boolean;
  onClose: () => void;
  onApply: (discount: DiscountInput | null) => void;
}

/** Order-level discount. Limits are enforced by the server; the hint mirrors them for cashiers. */
export function DiscountDialog({ open, value, pending, onClose, onApply }: Props) {
  const { symbol, settings } = useFormatters();
  const { can } = useAuth();
  const [type, setType] = useState<DiscountTypeValue>("PERCENTAGE");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (open) {
      setType(value?.type ?? "PERCENTAGE");
      setAmount(value?.value ?? "");
      setReason(value?.reason ?? "");
    }
  }, [open, value]);

  const valid =
    /^\d{1,10}(\.\d{1,2})?$/.test(amount) &&
    Number(amount) > 0 &&
    (type === "FIXED" || Number(amount) <= 100);
  const limit = Number(settings?.cashierMaxDiscountPercent ?? 0);
  const hint = can("orders:discount")
    ? undefined
    : limit > 0
      ? `Your role can apply up to ${limit}% without a manager.`
      : "Discounts require a manager.";

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Discount"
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
            disabled={!valid}
            loading={pending}
            onClick={() => onApply({ type, value: amount, reason: reason.trim() || null })}
          >
            Apply
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SegmentedControl<DiscountTypeValue>
          ariaLabel="Discount type"
          value={type}
          onChange={setType}
          className="w-full"
          options={[
            { value: "PERCENTAGE", label: "Percent %" },
            { value: "FIXED", label: `Amount ${symbol}` },
          ]}
        />
        <FormField label={type === "PERCENTAGE" ? "Percentage" : "Amount"} hint={hint} required>
          <MoneyInput
            prefix={type === "PERCENTAGE" ? "%" : symbol}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </FormField>
        <FormField label="Reason">
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            placeholder="e.g. Loyalty, staff meal"
          />
        </FormField>
      </div>
    </Dialog>
  );
}
