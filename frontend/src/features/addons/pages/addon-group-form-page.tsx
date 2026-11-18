import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, PageLoader } from "@/components/feedback/states";
import { applyServerErrors } from "@/components/forms";
import { Button } from "@/components/ui";
import { AddonGroupForm } from "../components/addon-group-form";
import { useAddonGroup, useCreateAddonGroup, useUpdateAddonGroup } from "../hooks/use-addons";

export default function AddonGroupFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id;
  const addonGroupQuery = useAddonGroup(id);
  const createAddonGroupMutation = useCreateAddonGroup();
  const updateAddonGroupMutation = useUpdateAddonGroup();
  const isSavingAddonGroup = createAddonGroupMutation.isPending || updateAddonGroupMutation.isPending;

  if (!isNew && addonGroupQuery.isLoading) return <PageLoader />;
  if (!isNew && addonGroupQuery.error)
    return <ErrorState error={addonGroupQuery.error} onRetry={() => void addonGroupQuery.refetch()} />;

  const group = addonGroupQuery.data ?? null;

  return (
    <>
      <Link
        to="/addons"
        className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-900"
      >
        <ArrowLeft className="size-4" />
        Add-ons
      </Link>
      <PageHeader
        title={isNew ? "New add-on group" : `Edit “${group?.name ?? ""}”`}
        description={
          group
            ? `Used by ${group.productCount} product(s).`
            : "Create a reusable set of extras with selection rules."
        }
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/addons")} disabled={isSavingAddonGroup}>
              Cancel
            </Button>
            <Button type="submit" form="addon-group-form" loading={isSavingAddonGroup}>
              {isNew ? "Create group" : "Save changes"}
            </Button>
          </>
        }
      />
      <AddonGroupForm
        key={group?.id ?? "new"}
        id="addon-group-form"
        group={group}
        onSubmit={(values, form) => {
          const body = { ...values, description: values.description || null };
          const onError = (err: unknown) => {
            if (!applyServerErrors(err, form.setError))
              form.setError("root", { message: (err as Error).message });
          };
          if (id) updateAddonGroupMutation.mutate({ id, body }, { onSuccess: () => navigate("/addons"), onError });
          else createAddonGroupMutation.mutate(body, { onSuccess: () => navigate("/addons"), onError });
        }}
      />
    </>
  );
}
