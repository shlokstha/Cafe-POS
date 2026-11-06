import { useMemo, useState } from "react";
import { toast } from "sonner";
import { orderApi } from "../api/order-api";
import type { CartLineView, CartTotalsView } from "../components/pos/cart-panel";
import type { CatalogProduct, OrderDetail } from "../types/order.types";
import { itemCustomization, lineLabel, toItemInput, type LineCustomization } from "../utils/cart";
import { useOrderMutation, useOrderQuote } from "./use-orders";
import type { PosDispatch, PosState } from "./use-pos-state";

export interface EditTarget {
  product: CatalogProduct;
  initial: LineCustomization;
  /** Draft line key or saved order item id. */
  key: string;
}

/**
 * Adapts the cart UI to either an unsaved draft (local lines + server quote)
 * or a saved order (server lines; every change is an API call).
 */
export function usePosCart(
  state: PosState,
  dispatch: PosDispatch,
  catalog: CatalogProduct[] | undefined,
  order: OrderDetail | undefined,
) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const productById = useMemo(() => new Map((catalog ?? []).map((p) => [p.id, p])), [catalog]);

  const updateItem = useOrderMutation((v: { id: string; itemId: string; c: LineCustomization }) =>
    orderApi.updateItem(v.id, v.itemId, {
      variantId: v.c.variantId,
      quantity: v.c.quantity,
      notes: v.c.notes,
      addons: v.c.addons,
    }),
  );
  const removeItem = useOrderMutation((v: { id: string; itemId: string }) =>
    orderApi.removeItem(v.id, v.itemId),
  );

  const quotePayload = order
    ? null
    : {
        type: state.orderType,
        items: state.lines.map(toItemInput),
        discount: state.discount,
        ...(state.orderType === "DELIVERY" && state.deliveryFee
          ? { deliveryFee: state.deliveryFee }
          : {}),
      };
  const quote = useOrderQuote(quotePayload && quotePayload.items.length ? quotePayload : null);

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusyKey(key);
    try {
      await fn();
    } catch {
      // Errors are toasted by the mutation cache.
    } finally {
      setBusyKey(null);
    }
  };

  if (order) {
    const lines: CartLineView[] = order.items.map((i) => ({
      key: i.id,
      name: i.productName,
      variantName: i.variantName,
      addonNames: i.addons.map((a) => a.addonName),
      notes: i.notes,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    }));
    const totals: CartTotalsView = { ...order };
    const item = (key: string) => order.items.find((i) => i.id === key)!;
    const setQty = (key: string, quantity: number) => {
      const it = item(key);
      if (quantity <= 0)
        return run(key, () => removeItem.mutateAsync({ id: order.id, itemId: key }));
      return run(key, () =>
        updateItem.mutateAsync({
          id: order.id,
          itemId: key,
          c: { ...itemCustomization(it), quantity },
        }),
      );
    };
    return {
      lines,
      totals,
      totalsLoading: false,
      totalsError: null,
      busyKey,
      increment: (key: string) => void setQty(key, item(key).quantity + 1),
      decrement: (key: string) => void setQty(key, item(key).quantity - 1),
      remove: (key: string) =>
        void run(key, () => removeItem.mutateAsync({ id: order.id, itemId: key })),
      editTarget: (key: string): EditTarget | null => {
        const it = item(key);
        const product = productById.get(it.productId);
        if (!product) {
          toast.error(
            "This item is no longer on the menu for this order type and can't be edited.",
          );
          return null;
        }
        return { product, initial: itemCustomization(it), key };
      },
      saveEdit: (key: string, c: LineCustomization) =>
        run(key, () => updateItem.mutateAsync({ id: order.id, itemId: key, c })),
    };
  }

  const quoteItems = quote.data?.items;
  const quoteMatches = quoteItems?.length === state.lines.length && !quote.isPlaceholderData;
  const lines: CartLineView[] = state.lines.map((l, i) => ({
    key: l.key,
    name: l.productName,
    variantName: l.variantName,
    addonNames: l.addonNames,
    notes: l.notes,
    quantity: l.quantity,
    lineTotal: quoteMatches ? (quoteItems?.[i]?.lineTotal ?? null) : null,
  }));
  const line = (key: string) => state.lines.find((l) => l.key === key)!;

  return {
    lines,
    totals: quote.data ?? null,
    totalsLoading: quote.isFetching && !quote.data,
    totalsError: quote.error ? quote.error.message : null,
    busyKey: null,
    increment: (key: string) =>
      dispatch({ type: "setQuantity", key, quantity: line(key).quantity + 1 }),
    decrement: (key: string) =>
      dispatch({ type: "setQuantity", key, quantity: line(key).quantity - 1 }),
    remove: (key: string) => dispatch({ type: "removeLine", key }),
    editTarget: (key: string): EditTarget | null => {
      const l = line(key);
      const product = productById.get(l.productId);
      if (!product) return null;
      return {
        product,
        initial: { variantId: l.variantId, quantity: l.quantity, notes: l.notes, addons: l.addons },
        key,
      };
    },
    saveEdit: async (key: string, c: LineCustomization) => {
      const product = productById.get(line(key).productId);
      if (!product) return;
      dispatch({
        type: "updateLine",
        key,
        line: { productId: product.id, ...c, ...lineLabel(product, c) },
      });
    },
  };
}
