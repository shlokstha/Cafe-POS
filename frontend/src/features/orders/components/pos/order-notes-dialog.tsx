import { useEffect, useState } from "react";
import { Button, Dialog, Textarea } from "@/components/ui";

export function OrderNotesDialog({
  open,
  value,
  pending,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  pending?: boolean;
  onClose: () => void;
  onSave: (notes: string) => void;
}) {
  const [notes, setNotes] = useState(value);
  useEffect(() => {
    if (open) setNotes(value);
  }, [open, value]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Order notes"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={pending} onClick={() => onSave(notes.trim())}>
            Save
          </Button>
        </>
      }
    >
      <label htmlFor="order-notes" className="sr-only">
        Order notes
      </label>
      <Textarea
        id="order-notes"
        rows={3}
        maxLength={500}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="e.g. Allergies, serve together"
        autoFocus
      />
    </Dialog>
  );
}
