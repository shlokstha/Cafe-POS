import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { applyServerErrors } from "@/components/forms";
import { Badge, Button } from "@/components/ui";
import { ProductForm } from "../components/product-form";
import { ProductVariantsCard } from "../components/product-variants-card";
import { useCreateProduct, useProduct, useUpdateProduct } from "../hooks/use-products";
import type { ProductFormValues } from "../schemas/product-schema";
import type { ProductPayload } from "../types/product.types";

function toPayload(v: ProductFormValues): ProductPayload {
  return {
    name: v.name,
    description: v.description || null,
    sku: v.sku || null,
    categoryId: v.categoryId,
    basePrice: v.basePrice,
    pricingMode: v.pricingMode,
    isTaxable: v.isTaxable,
    availableOrderTypes: v.availableOrderTypes,
    isAvailable: v.isAvailable,
    isActive: v.isActive,
    displayOrder: v.displayOrder,
    imageUrl: v.imageUrl,
    addonGroupIds: v.addonGroupIds,
  };
}

export default function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;
  const query = useProduct(id);
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const pending = create.isPending || update.isPending;

  if (!isNew && query.isLoading) return <PageLoader />;
  if (!isNew && query.error)
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const product = query.data ?? null;
  const archived = Boolean(product?.archivedAt);

  return (
    <>
      <Link
        to="/products"
        className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="size-4" />
        Products
      </Link>
      <PageHeader
        title={isNew ? "New product" : (product?.name ?? "Product")}
        description={
          archived ? (
            <Badge tone="neutral">Archived — restore it from the products list to edit</Badge>
          ) : undefined
        }
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/products")} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={pending} disabled={archived}>
              {isNew ? "Create product" : "Save changes"}
            </Button>
          </>
        }
      />
      <ProductForm
        key={product?.updatedAt ?? "new"}
        id="product-form"
        product={product}
        onSubmit={(values, form) => {
          const onError = (err: unknown) => {
            if (!applyServerErrors(err, form.setError))
              form.setError("root", { message: (err as Error).message });
          };
          if (id) {
            update.mutate({ id, body: toPayload(values) }, { onError });
          } else {
            const variants =
              values.pricingMode === "VARIANT_REQUIRED"
                ? values.variants.map((v, i) => ({
                    name: v.name,
                    price: v.price,
                    isDefault: i === values.defaultVariantIndex,
                  }))
                : [];
            create.mutate(
              { ...toPayload(values), variants },
              { onSuccess: (p) => navigate(`/products/${p.id}`, { replace: true }), onError },
            );
          }
        }}
      />
      {product && !archived && (
        <div className="mt-6 lg:w-2/3 lg:pr-4">
          <ProductVariantsCard productId={product.id} pricingMode={product.pricingMode} />
        </div>
      )}
    </>
  );
}
