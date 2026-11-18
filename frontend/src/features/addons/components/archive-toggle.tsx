import { SegmentedControl } from "@/components/ui";

export function ArchiveToggle({
  archived,
  onChange,
}: {
  archived: boolean;
  onChange: (archived: boolean) => void;
}) {
  return (
    <SegmentedControl<"active" | "archived">
      ariaLabel="View"
      value={archived ? "archived" : "active"}
      onChange={(archiveView) => onChange(archiveView === "archived")}
      options={[
        { value: "active", label: "Current" },
        { value: "archived", label: "Archived" },
      ]}
    />
  );
}
