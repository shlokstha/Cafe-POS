import { useState } from "react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { FormField } from "@/components/forms";
import { Textarea } from "@/components/ui";

interface CancelOrderDialogProps {
  open: boolean;
  orderNumber: string;
  pending?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

/** Cancelling needs a manager-level permission and a reason; it is audit-logged. */
export function CancelOrderDialog({ open, orderNumber, pending, onClose, onConfirm }: CancelOrderDialogProps) {
  const [reason, setReason] = useState("");
  const [isReasonTouched, setIsReasonTouched] = useState(false);
  const isReasonValid = reason.trim().length >= 3;
  return (
    <ConfirmDialog
      open={open}
      title={`Cancel order ${orderNumber}?`}
      description="The order will be closed and its table released. This cannot be undone. Orders with payments must be refunded first."
      confirmLabel="Cancel order"
      loading={pending}
      onClose={() => {
        setReason("");
        setIsReasonTouched(false);
        onClose();
      }}
      onConfirm={() => {
        setIsReasonTouched(true);
        if (isReasonValid) onConfirm(reason.trim());
      }}
    >
      <FormField
        label="Reason"
        required
        error={(isReasonTouched || reason) && !isReasonValid ? "Give a reason (at least 3 characters)" : undefined}
      >
        <Textarea
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={300}
          autoFocus
        />
      </FormField>
    </ConfirmDialog>
  );
}
