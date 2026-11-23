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
  const productById = useMemo(
    () => new Map((catalog ?? []).map((product) => [product.id, product])),
    [catalog],
  );

  const updateItemMutation = useOrderMutation(
    (mutationInput: { id: string; itemId: string; customization: LineCustomization }) =>
      orderApi.updateItem(mutationInput.id, mutationInput.itemId, {
        variantId: mutationInput.customization.variantId,
        quantity: mutationInput.customization.quantity,
        notes: mutationInput.customization.notes,
        addons: mutationInput.customization.addons,
      }),
  );
  const removeItemMutation = useOrderMutation((mutationInput: { id: string; itemId: string }) =>
    orderApi.removeItem(mutationInput.id, mutationInput.itemId),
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
  const orderQuoteQuery = useOrderQuote(
    quotePayload && quotePayload.items.length ? quotePayload : null,
  );

  const runCartMutation = async (key: string, mutateCart: () => Promise<unknown>) => {
    setBusyKey(key);
    try {
      await mutateCart();
    } catch {
      // Errors are toasted by the mutation cache.
    } finally {
      setBusyKey(null);
    }
  };

  if (order) {
    const lines: CartLineView[] = order.items.map((orderItem) => ({
      key: orderItem.id,
      name: orderItem.productName,
      variantName: orderItem.variantName,
      addonNames: orderItem.addons.map((addon) => addon.addonName),
      notes: orderItem.notes,
      quantity: orderItem.quantity,
      kitchenQuantity: orderItem.kitchenQuantity ?? 0,
      lineTotal: orderItem.lineTotal,
    }));
    const totals: CartTotalsView = { ...order };
    const findOrderItem = (key: string) => order.items.find((orderItem) => orderItem.id === key)!;
    const setItemQuantity = (key: string, quantity: number) => {
      const orderItem = findOrderItem(key);
      if (quantity < (orderItem.kitchenQuantity ?? 0)) {
        toast.error(
          "These portions were already submitted to the kitchen. Coordinate changes manually.",
        );
        return;
      }
      if (quantity <= 0)
        return runCartMutation(key, () =>
          removeItemMutation.mutateAsync({ id: order.id, itemId: key }),
        );
      return runCartMutation(key, () =>
        updateItemMutation.mutateAsync({
          id: order.id,
          itemId: key,
          customization: { ...itemCustomization(orderItem), quantity },
        }),
      );
    };
    return {
      lines,
      totals,
      totalsLoading: false,
      totalsError: null,
      busyKey,
      increment: (key: string) => void setItemQuantity(key, findOrderItem(key).quantity + 1),
      decrement: (key: string) => void setItemQuantity(key, findOrderItem(key).quantity - 1),
      remove: (key: string) =>
        void runCartMutation(key, () =>
          removeItemMutation.mutateAsync({ id: order.id, itemId: key }),
        ),
      editTarget: (key: string): EditTarget | null => {
        const orderItem = findOrderItem(key);
        if (orderItem.kitchenQuantity > 0) {
          toast.info(
            "Add a separate item for different options or notes; submitted portions cannot be changed.",
          );
          return null;
        }
        const product = productById.get(orderItem.productId);
        if (!product) {
          toast.error(
            "This item is no longer on the menu for this order type and can't be edited.",
          );
          return null;
        }
        return { product, initial: itemCustomization(orderItem), key };
      },
      saveEdit: (key: string, customization: LineCustomization) =>
        runCartMutation(key, () =>
          updateItemMutation.mutateAsync({ id: order.id, itemId: key, customization }),
        ),
    };
  }

  const quoteItems = orderQuoteQuery.data?.items;
  const hasMatchingQuoteItems =
    quoteItems?.length === state.lines.length && !orderQuoteQuery.isPlaceholderData;
  const lines: CartLineView[] = state.lines.map((draftLine, lineIndex) => ({
    key: draftLine.key,
    name: draftLine.productName,
    variantName: draftLine.variantName,
    addonNames: draftLine.addonNames,
    notes: draftLine.notes,
    quantity: draftLine.quantity,
    lineTotal: hasMatchingQuoteItems ? (quoteItems?.[lineIndex]?.lineTotal ?? null) : null,
  }));
  const findDraftLine = (key: string) => state.lines.find((draftLine) => draftLine.key === key)!;

  return {
    lines,
    totals: orderQuoteQuery.data ?? null,
    totalsLoading: orderQuoteQuery.isFetching && !orderQuoteQuery.data,
    totalsError: orderQuoteQuery.error ? orderQuoteQuery.error.message : null,
    busyKey: null,
    increment: (key: string) =>
      dispatch({ type: "setQuantity", key, quantity: findDraftLine(key).quantity + 1 }),
    decrement: (key: string) =>
      dispatch({ type: "setQuantity", key, quantity: findDraftLine(key).quantity - 1 }),
    remove: (key: string) => dispatch({ type: "removeLine", key }),
    editTarget: (key: string): EditTarget | null => {
      const draftLine = findDraftLine(key);
      const product = productById.get(draftLine.productId);
      if (!product) return null;
      return {
        product,
        initial: {
          variantId: draftLine.variantId,
          quantity: draftLine.quantity,
          notes: draftLine.notes,
          addons: draftLine.addons,
        },
        key,
      };
    },
    saveEdit: async (key: string, customization: LineCustomization) => {
      const product = productById.get(findDraftLine(key).productId);
      if (!product) return;
      dispatch({
        type: "updateLine",
        key,
        line: { productId: product.id, ...customization, ...lineLabel(product, customization) },
      });
    },
  };
}
