import { useState } from "react";
import { Pencil, Plus, Printer as PrinterIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { Badge, Button, Card, CardBody } from "@/components/ui";
import { PrinterDialog } from "../components/printer-dialog";
import { useDeletePrinter, usePrinters, usePrintTestReceipt, useTestPrinter } from "../hooks/use-printers";
import type { Printer } from "../types/printer.types";

export default function PrintersPage() {
  const printers = usePrinters();
  const test = useTestPrinter();
  const testPrint = usePrintTestReceipt();
  const deletePrinter = useDeletePrinter();
  const [editing, setEditing] = useState<Printer | null | undefined>(undefined);
  const [printerToDelete, setPrinterToDelete] = useState<Printer | null>(null);
  const busy = test.isPending || testPrint.isPending || deletePrinter.isPending;

  return (
    <>
      <PageHeader
        title="Printers"
        description="Manage network receipt printers. Test print sends a small receipt; Test connection checks network access only."
        actions={
          <Button onClick={() => setEditing(null)} disabled={busy}>
            <Plus className="size-4" />
            Add printer
          </Button>
        }
      />
      <Card>
        <CardBody>
          {printers.isLoading ? (
            <PageLoader />
          ) : printers.error ? (
            <ErrorState error={printers.error} onRetry={() => void printers.refetch()} />
          ) : !printers.data?.length ? (
            <EmptyState
              title="No printers configured"
              description="Add a network printer to send receipts directly. Browser printing remains available."
              icon={<PrinterIcon className="size-6" />}
            />
          ) : (
            <ul aria-label="Configured printers" className="space-y-3">
              {printers.data.map((printer) => (
                <li
                  key={printer.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PrinterIcon className="size-4" />
                      <span className="font-medium break-words">{printer.name}</span>
                      <Badge>{printer.isActive ? "Configured" : "Inactive"}</Badge>
                      {printer.isDefault && <Badge>Default</Badge>}
                    </div>
                    <p className="text-sm text-stone-500">
                      {printer.ipAddress}:{printer.port} · {printer.printerType} · {printer.paperWidth} mm
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      aria-label={`Edit ${printer.name}`}
                      onClick={() => setEditing(printer)}
                    >
                      <Pencil className="size-4" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      loading={test.isPending && test.variables === printer.id}
                      onClick={() =>
                        test.mutate(printer.id, {
                          onSuccess: ({ connected }) =>
                            connected
                              ? toast.success("Connection established — no paper printed")
                              : toast.error("Could not connect to printer"),
                        })
                      }
                    >
                      Test connection
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy || !printer.isActive}
                      loading={testPrint.isPending && testPrint.variables === printer.id}
                      aria-label={`Test print ${printer.name}`}
                      onClick={() =>
                        testPrint.mutate(printer.id, {
                          onSuccess: () => toast.success("Test receipt sent — check the printer for paper output"),
                        })
                      }
                    >
                      <PrinterIcon className="size-4" />
                      Test print
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:bg-red-50"
                      disabled={busy}
                      aria-label={`Delete ${printer.name}`}
                      onClick={() => setPrinterToDelete(printer)}
                    >
                      <Trash2 className="size-4" />
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      {editing !== undefined && (
        <PrinterDialog
          key={editing?.id ?? "new"}
          printer={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      <ConfirmDialog
        open={Boolean(printerToDelete)}
        title="Delete printer"
        description={
          <>
            Remove “{printerToDelete?.name}” from the printer list and receipt printer chooser?
            {printerToDelete?.isDefault && " Set another default printer before printing again."}
          </>
        }
        confirmLabel="Delete printer"
        loading={deletePrinter.isPending}
        onClose={() => {
          if (!deletePrinter.isPending) setPrinterToDelete(null);
        }}
        onConfirm={() => {
          if (!printerToDelete || deletePrinter.isPending) return;
          deletePrinter.mutate(printerToDelete.id, {
            onSuccess: () => {
              toast.success("Printer deleted");
              setPrinterToDelete(null);
            },
            onError: (error) => toast.error(error.message),
          });
        }}
      />
    </>
  );
}
