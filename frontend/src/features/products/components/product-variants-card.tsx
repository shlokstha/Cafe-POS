import { useState } from "react";
import { Archive, Pencil, Plus, Star } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Badge, Button, Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import { ActiveBadge } from "@/components/common/status-badges";
import { useFormatters } from "@/features/settings";
import {
  ArchiveVariantDialog,
  VariantDialog,
  useSetDefaultVariant,
  useVariants,
  type Variant,
} from "@/features/variants";
import type { PricingMode } from "../types/product.types";

/** Live variant management for an existing product (changes save immediately). */
export function ProductVariantsCard({
  productId,
  pricingMode,
}: {
  productId: string;
  pricingMode: PricingMode;
}) {
  const { money } = useFormatters();
  const query = useVariants({
    page: 1,
    limit: 100,
    productId,
    sortBy: "displayOrder",
    sortOrder: "asc",
  });
  const setDefault = useSetDefaultVariant();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Variant | null>(null);
  const [archiving, setArchiving] = useState<Variant | null>(null);

  const variants = query.data?.items ?? [];

  return (
    <Card>
      <CardHeader
        title="Variants"
        description={
          pricingMode === "VARIANT_REQUIRED"
            ? "Staff must choose one of these; its price replaces the base price."
            : "This product uses its base price, so variants are not offered on the POS. Switch pricing to “Requires a variant” to use them."
        }
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            Add variant
          </Button>
        }
      />
      <CardBody className="p-0">
        {query.isLoading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : variants.length === 0 ? (
          <EmptyState
            title="No variants"
            description="Add sizes or options such as Small, Medium and Large."
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {variants.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    {v.name}
                    {v.isDefault && <Badge tone="brand">Default</Badge>}
                  </p>
                  <p className="text-sm text-stone-500 tabular-nums">{money(v.price)}</p>
                </div>
                <ActiveBadge active={v.isActive} />
                <div className="flex gap-1">
                  {!v.isDefault && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDefault.mutate(v.id)}
                      disabled={setDefault.isPending}
                    >
                      <Star className="size-4" />
                      Default
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${v.name}`}
                    onClick={() => {
                      setEditing(v);
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Archive ${v.name}`}
                    className="text-red-600"
                    onClick={() => setArchiving(v)}
                  >
                    <Archive className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
      <VariantDialog
        open={dialogOpen}
        variant={editing}
        productId={productId}
        onClose={() => setDialogOpen(false)}
      />
      <ArchiveVariantDialog variant={archiving} onClose={() => setArchiving(null)} />
    </Card>
  );
}
