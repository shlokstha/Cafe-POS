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

function toProductPayload(formValues: ProductFormValues): ProductPayload {
  return {
    name: formValues.name,
    description: formValues.description || null,
    sku: formValues.sku || null,
    categoryId: formValues.categoryId,
    basePrice: formValues.basePrice,
    pricingMode: formValues.pricingMode,
    isTaxable: formValues.isTaxable,
    availableOrderTypes: formValues.availableOrderTypes,
    isAvailable: formValues.isAvailable,
    isActive: formValues.isActive,
    displayOrder: formValues.displayOrder,
    imageUrl: formValues.imageUrl,
    addonGroupIds: formValues.addonGroupIds,
  };
}

export default function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;
  const productQuery = useProduct(id);
  const createProductMutation = useCreateProduct();
  const updateProductMutation = useUpdateProduct();
  const isSavingProduct = createProductMutation.isPending || updateProductMutation.isPending;

  if (!isNew && productQuery.isLoading) return <PageLoader />;
  if (!isNew && productQuery.error)
    return <ErrorState error={productQuery.error} onRetry={() => void productQuery.refetch()} />;

  const product = productQuery.data ?? null;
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
            <Button variant="outline" onClick={() => navigate("/products")} disabled={isSavingProduct}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={isSavingProduct} disabled={archived}>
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
            updateProductMutation.mutate({ id, body: toProductPayload(values) }, { onError });
          } else {
            const variants =
              values.pricingMode === "VARIANT_REQUIRED"
                ? values.variants.map((variantValues, itemIndex) => ({
                    name: variantValues.name,
                    price: variantValues.price,
                    isDefault: itemIndex === values.defaultVariantIndex,
                  }))
                : [];
            createProductMutation.mutate(
              { ...toProductPayload(values), variants },
              { onSuccess: (product) => navigate(`/products/${product.id}`, { replace: true }), onError },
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
