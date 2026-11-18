import type { SelectionType } from "../types/addon.types";

interface AddonSelectionRule {
  selectionType: SelectionType;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
}

const getMaximumSelections = (selectionRule: AddonSelectionRule) => (selectionRule.selectionType === "SINGLE" ? 1 : selectionRule.maxSelections);

/** Compact label for tables, e.g. "Single · required" or "Min 1 · Max 3". */
export function shortRule(selectionRule: AddonSelectionRule) {
  if (selectionRule.selectionType === "SINGLE") return `Single · ${selectionRule.isRequired ? "required" : "optional"}`;
  const maximumSelections = getMaximumSelections(selectionRule);
  if (selectionRule.minSelections > 0 && maximumSelections !== null) return `Min ${selectionRule.minSelections} · Max ${maximumSelections}`;
  if (selectionRule.minSelections > 0) return `At least ${selectionRule.minSelections}`;
  if (maximumSelections !== null) return `Up to ${maximumSelections}`;
  return "Any number";
}

/** Plain-English sentence describing what the cashier must choose. */
export function describeRule(selectionRule: AddonSelectionRule) {
  const maximumSelections = getMaximumSelections(selectionRule);
  if (selectionRule.selectionType === "SINGLE") {
    return selectionRule.isRequired
      ? "Staff must choose exactly one option."
      : "Staff may choose at most one option, or none.";
  }
  if (selectionRule.minSelections > 0 && maximumSelections !== null) {
    return selectionRule.minSelections === maximumSelections
      ? `Staff must choose exactly ${maximumSelections} option${maximumSelections === 1 ? "" : "s"}.`
      : `Staff must choose between ${selectionRule.minSelections} and ${maximumSelections} options.`;
  }
  if (selectionRule.minSelections > 0)
    return `Staff must choose at least ${selectionRule.minSelections} option${selectionRule.minSelections === 1 ? "" : "s"}.`;
  if (maximumSelections !== null) return `Optional — staff may choose up to ${maximumSelections} option${maximumSelections === 1 ? "" : "s"}.`;
  return "Optional — staff may choose any number of options.";
}
