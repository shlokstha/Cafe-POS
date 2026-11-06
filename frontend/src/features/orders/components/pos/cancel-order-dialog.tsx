import { useState } from "react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { FormField } from "@/components/forms";
import { Textarea } from "@/components/ui";

interface Props {
  open: boolean;
  orderNumber: string;
  pending?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

/** Cancelling needs a manager-level permission and a reason; it is audit-logged. */
export function CancelOrderDialog({ open, orderNumber, pending, onClose, onConfirm }: Props) {
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const valid = reason.trim().length >= 3;
  return (
    <ConfirmDialog
      open={open}
      title={`Cancel order ${orderNumber}?`}
      description="The order will be closed and its table released. This cannot be undone. Orders with payments must be refunded first."
      confirmLabel="Cancel order"
      loading={pending}
      onClose={() => {
        setReason("");
        setTouched(false);
        onClose();
      }}
      onConfirm={() => {
        setTouched(true);
        if (valid) onConfirm(reason.trim());
      }}
    >
      <FormField
        label="Reason"
        required
        error={(touched || reason) && !valid ? "Give a reason (at least 3 characters)" : undefined}
      >
        <Textarea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          autoFocus
        />
      </FormField>
    </ConfirmDialog>
  );
}
