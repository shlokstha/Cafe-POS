import { useState } from "react";
import { PageHeader } from "@/components/common/page-header";
import { SegmentedControl } from "@/components/ui";
import { AddonGroupsTable } from "../components/addon-groups-table";
import { AddonsTable } from "../components/addons-table";

type AddonTab = "groups" | "addons";

export default function AddonsPage() {
  const [tab, setTab] = useState<AddonTab>("groups");
  return (
    <>
      <PageHeader
        title="Add-ons"
        description="Reusable extras and the rules for choosing them. Attach groups to products from the product editor."
        actions={
          <SegmentedControl<AddonTab>
            ariaLabel="Add-on view"
            value={tab}
            onChange={setTab}
            options={[
              { value: "groups", label: "Add-on groups" },
              { value: "addons", label: "Add-ons" },
            ]}
          />
        }
      />
      {tab === "groups" ? <AddonGroupsTable /> : <AddonsTable />}
    </>
  );
}
