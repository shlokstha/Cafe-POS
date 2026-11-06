import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useArchiveVariant } from "../hooks/use-variants";
import type { Variant } from "../types/variant.types";

export function ArchiveVariantDialog({
  variant,
  onClose,
}: {
  variant: Variant | null;
  onClose: () => void;
}) {
  const archive = useArchiveVariant();
  return (
    <ConfirmDialog
      open={Boolean(variant)}
      title="Archive variant?"
      description={
        <>
          “{variant?.name}” will no longer be offered on the POS. Past orders keep their recorded
          name and price. A product that requires a variant must keep at least one.
        </>
      }
      confirmLabel="Archive"
      loading={archive.isPending}
      onClose={onClose}
      onConfirm={() => variant && archive.mutate(variant.id, { onSettled: onClose })}
    />
  );
}
