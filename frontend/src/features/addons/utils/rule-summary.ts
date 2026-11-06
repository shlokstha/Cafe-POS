import type { SelectionType } from "../types/addon.types";

interface Rule {
  selectionType: SelectionType;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
}

const max = (r: Rule) => (r.selectionType === "SINGLE" ? 1 : r.maxSelections);

/** Compact label for tables, e.g. "Single · required" or "Min 1 · Max 3". */
export function shortRule(r: Rule) {
  if (r.selectionType === "SINGLE") return `Single · ${r.isRequired ? "required" : "optional"}`;
  const m = max(r);
  if (r.minSelections > 0 && m !== null) return `Min ${r.minSelections} · Max ${m}`;
  if (r.minSelections > 0) return `At least ${r.minSelections}`;
  if (m !== null) return `Up to ${m}`;
  return "Any number";
}

/** Plain-English sentence describing what the cashier must choose. */
export function describeRule(r: Rule) {
  const m = max(r);
  if (r.selectionType === "SINGLE") {
    return r.isRequired
      ? "Staff must choose exactly one option."
      : "Staff may choose at most one option, or none.";
  }
  if (r.minSelections > 0 && m !== null) {
    return r.minSelections === m
      ? `Staff must choose exactly ${m} option${m === 1 ? "" : "s"}.`
      : `Staff must choose between ${r.minSelections} and ${m} options.`;
  }
  if (r.minSelections > 0)
    return `Staff must choose at least ${r.minSelections} option${r.minSelections === 1 ? "" : "s"}.`;
  if (m !== null) return `Optional — staff may choose up to ${m} option${m === 1 ? "" : "s"}.`;
  return "Optional — staff may choose any number of options.";
}
