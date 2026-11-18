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
  const variantsQuery = useVariants({
    page: 1,
    limit: 100,
    productId,
    sortBy: "displayOrder",
    sortOrder: "asc",
  });
  const setDefaultVariantMutation = useSetDefaultVariant();
  const [isVariantDialogOpen, setVariantDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [variantToArchive, setVariantToArchive] = useState<Variant | null>(null);

  const variants = variantsQuery.data?.items ?? [];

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
              setEditingVariant(null);
              setVariantDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            Add variant
          </Button>
        }
      />
      <CardBody className="p-0">
        {variantsQuery.isLoading ? (
          <div className="space-y-2 p-5">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : variantsQuery.error ? (
          <ErrorState error={variantsQuery.error} onRetry={() => void variantsQuery.refetch()} />
        ) : variants.length === 0 ? (
          <EmptyState
            title="No variants"
            description="Add sizes or options such as Small, Medium and Large."
          />
        ) : (
          <ul className="divide-y divide-stone-100">
            {variants.map((variant) => (
              <li key={variant.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    {variant.name}
                    {variant.isDefault && <Badge tone="brand">Default</Badge>}
                  </p>
                  <p className="text-sm text-stone-500 tabular-nums">{money(variant.price)}</p>
                </div>
                <ActiveBadge active={variant.isActive} />
                <div className="flex gap-1">
                  {!variant.isDefault && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDefaultVariantMutation.mutate(variant.id)}
                      disabled={setDefaultVariantMutation.isPending}
                    >
                      <Star className="size-4" />
                      Default
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit ${variant.name}`}
                    onClick={() => {
                      setEditingVariant(variant);
                      setVariantDialogOpen(true);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Archive ${variant.name}`}
                    className="text-red-600"
                    onClick={() => setVariantToArchive(variant)}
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
        open={isVariantDialogOpen}
        variant={editingVariant}
        productId={productId}
        onClose={() => setVariantDialogOpen(false)}
      />
      <ArchiveVariantDialog variant={variantToArchive} onClose={() => setVariantToArchive(null)} />
    </Card>
  );
}
