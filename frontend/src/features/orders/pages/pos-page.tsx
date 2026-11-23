import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router";
import {
  Combine,
  FilePlus2,
  MoreHorizontal,
  NotebookPen,
  Pause,
  Percent,
  Play,
  Printer,
  Send,
  ShoppingBag,
  Split,
  Trash2,
  UserRound,
  UtensilsCrossed,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/common/status-badges";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Button, DropdownMenu } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useTableOccupancy, type RestaurantTable } from "@/features/tables";
import { cn } from "@/lib/cn";
import type { OrderType } from "@/types/api";
import { orderApi } from "../api/order-api";
import { ActiveOrdersDialog } from "../components/pos/active-orders-dialog";
import { CancelOrderDialog } from "../components/pos/cancel-order-dialog";
import { CartPanel } from "../components/pos/cart-panel";
import { CustomerPickerDialog } from "../components/pos/customer-picker-dialog";
import { DiscountDialog } from "../components/pos/discount-dialog";
import { MergeOrderDialog } from "../components/pos/merge-order-dialog";
import { MoveItemsDialog } from "../components/pos/move-items-dialog";
import { OrderNotesDialog } from "../components/pos/order-notes-dialog";
import {
  PaymentCompleteDialog,
  type CompletedPayment,
} from "../components/pos/payment-complete-dialog";
import { PaymentDialog } from "../components/pos/payment-dialog";
import { PosHeader } from "../components/pos/pos-header";
import { ProductCustomizeDialog } from "../components/pos/product-customize-dialog";
import { TableSeatingPanel } from "../components/pos/table-seating-panel";
import { ProductGrid } from "../components/pos/product-grid";
import { TablePickerDialog } from "../components/pos/table-picker-dialog";
import { ReceiptDialog } from "../components/receipt-dialog";
import { canSendKitchenOrder } from "../utils/kitchen-order";
import {
  useCatalog,
  useCreateOrder,
  useOrder,
  useOrderMutation,
  usePrintKitchenOrder,
} from "../hooks/use-orders";
import { usePosCart, type EditTarget } from "../hooks/use-pos-cart";
import { usePosState } from "../hooks/use-pos-state";
import type { CatalogProduct, DiscountInput, OrderDetail } from "../types/order.types";
import {
  defaultCustomization,
  lineLabel,
  needsCustomization,
  toItemInput,
  type LineCustomization,
} from "../utils/cart";

type PosDialogName =
  | "table"
  | "transfer"
  | "customer"
  | "discount"
  | "notes"
  | "payment"
  | "active"
  | "held"
  | "clear"
  | "cancel"
  | "merge"
  | "move"
  | null;

/**
 * Touch-first order-taking screen. A new order is a local draft priced by the server
 * (quote endpoint); once saved, the server order is the only source of truth.
 */
export default function PosPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTableId = (location.state as { tableId?: string } | null)?.tableId ?? null;
  const [state, dispatch] = usePosState(
    initialTableId ? { orderType: "DINE_IN", tableId: initialTableId } : undefined,
  );
  const { can } = useAuth();
  const { money, settings } = useFormatters();

  const orderQuery = useOrder(state.activeOrderId);
  const order = state.activeOrderId ? orderQuery.data : undefined;
  const orderType: OrderType = order?.type ?? state.orderType;
  const catalogQuery = useCatalog(orderType);
  const tableOccupancyQuery = useTableOccupancy();
  const cart = usePosCart(state, dispatch, catalogQuery.data, order);

  const [dialog, setDialog] = useState<PosDialogName>(null);
  const [customizing, setCustomizing] = useState<{
    product: CatalogProduct;
    edit?: EditTarget;
  } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [completedPayment, setCompletedPayment] = useState<CompletedPayment | null>(null);
  // Dine-in starts on the table map; picking a table switches to the menu.
  const [view, setView] = useState<"tables" | "menu">(
    initialTableId || searchParams.get("order") ? "menu" : "tables",
  );

  const createOrderMutation = useCreateOrder();
  const savingDraft = useRef(false);
  const sendingKitchen = useRef(false);
  const kitchenPrintMutation = usePrintKitchenOrder();
  const sendToKitchen = async (savedOrder: OrderDetail) => {
    if (sendingKitchen.current || kitchenPrintMutation.isPending || !can("orders:create")) return;
    sendingKitchen.current = true;
    try {
      const result = await kitchenPrintMutation.mutateAsync({ orderId: savedOrder.id });
      if (result.sent) toast.success("Kitchen order sent. Check the printer for physical output.");
      else if (result.reason === "UNCONFIRMED")
        toast.warning(
          "Kitchen delivery is unconfirmed. Check the printer and kitchen; these quantities will not be sent again automatically.",
        );
      else if (result.reason === "NO_NEW_ITEMS") toast.info("No new items to send to the kitchen.");
    } catch {
      toast.warning(
        `Order ${savedOrder.orderNumber} saved. Kitchen delivery is unconfirmed. Check the printer and kitchen before sending again.`,
      );
    } finally {
      sendingKitchen.current = false;
    }
  };
  const isSavingDraft = createOrderMutation.isPending || kitchenPrintMutation.isPending;
  const addItemsMutation = useOrderMutation(
    (mutationInput: { id: string; customization: LineCustomization; productId: string }) =>
      orderApi.addItems(mutationInput.id, [
        { productId: mutationInput.productId, ...mutationInput.customization },
      ]),
  );
  const updateOrderMutation = useOrderMutation(
    (mutationInput: { id: string; body: Parameters<typeof orderApi.update>[1] }) =>
      orderApi.update(mutationInput.id, mutationInput.body),
  );
  const setDiscountMutation = useOrderMutation(
    (mutationInput: { id: string; discount: DiscountInput | null }) =>
      orderApi.setDiscount(mutationInput.id, mutationInput.discount),
  );
  const holdOrderMutation = useOrderMutation((id: string) => orderApi.hold(id));
  const resumeOrderMutation = useOrderMutation((id: string) => orderApi.resume(id));
  const completeOrderMutation = useOrderMutation((id: string) => orderApi.complete(id));
  const cancelOrderMutation = useOrderMutation((mutationInput: { id: string; reason: string }) =>
    orderApi.cancel(mutationInput.id, mutationInput.reason),
  );
  const transferTableMutation = useOrderMutation((mutationInput: { id: string; tableId: string }) =>
    orderApi.transferTable(mutationInput.id, mutationInput.tableId),
  );
  const mergeOrderMutation = useOrderMutation((mutationInput: { id: string; sourceId: string }) =>
    orderApi.merge(mutationInput.id, mutationInput.sourceId),
  );
  const moveItemsMutation = useOrderMutation(
    (mutationInput: {
      id: string;
      targetId: string;
      items: { itemId: string; quantity: number }[];
    }) => orderApi.moveItems(mutationInput.id, mutationInput.targetId, mutationInput.items),
  );

  // Deep link: /pos?order=<id> opens an existing order.
  useEffect(() => {
    const linkedOrderId = searchParams.get("order");
    if (linkedOrderId && linkedOrderId !== state.activeOrderId) openOrder(linkedOrderId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openOrder = (id: string) => {
    dispatch({ type: "openOrder", orderId: id, orderType: state.orderType });
    setSearchParams({ order: id }, { replace: true });
  };

  const startNewOrder = () => {
    dispatch({ type: "reset" });
    setView("tables");
    setSearchParams({}, { replace: true });
    setDialog(null);
  };

  const selectTable = (table: RestaurantTable) => {
    if (table.activeOrder) {
      openOrder(table.activeOrder.id);
    } else {
      // A free table always starts (or continues) an unsaved dine-in order.
      if (order) {
        dispatch({ type: "reset" });
        setSearchParams({}, { replace: true });
      }
      dispatch({ type: "setTable", tableId: table.id });
    }
    setView("menu");
  };

  /** A fully paid order leaves the POS: clear the cart, return to tables, confirm with change due. */
  const finishPaidOrder = (paidOrder: OrderDetail, change: string | null) => {
    startNewOrder();
    setCompletedPayment({
      orderId: paidOrder.id,
      orderNumber: paidOrder.orderNumber,
      total: paidOrder.total,
      change,
    });
  };

  const isActive = !order || order.status === "OPEN" || order.status === "HELD";
  const hasPayments = Number(order?.amountPaid ?? 0) > 0;
  const isCartLocked = Boolean(order && (!isActive || hasPayments));
  const selectedTable = order
    ? order.table
    : tableOccupancyQuery.data?.find((table) => table.id === state.tableId);
  const customerLabel = order
    ? (order.customerName ?? order.customer?.name)
    : state.customer?.name || state.customer?.phone;

  // ─── Adding / editing items ────────────────────────────────────────────────

  const addToOrder = (product: CatalogProduct, customization: LineCustomization) => {
    if (order) {
      addItemsMutation.mutate(
        { id: order.id, productId: product.id, customization },
        { onSuccess: () => setCustomizing(null) },
      );
    } else {
      dispatch({
        type: "addLine",
        line: { productId: product.id, ...customization, ...lineLabel(product, customization) },
      });
      setCustomizing(null);
    }
  };

  const pickProduct = (product: CatalogProduct) => {
    if (isCartLocked) return toast.error("This order is locked. Start a new order to add items.");
    if (needsCustomization(product)) setCustomizing({ product });
    else addToOrder(product, defaultCustomization(product));
  };

  const editLine = (key: string) => {
    const editTarget = cart.editTarget(key);
    if (editTarget) setCustomizing({ product: editTarget.product, edit: editTarget });
  };

  // ─── Saving a draft ────────────────────────────────────────────────────────

  /** Checks what the order type needs before creating it; opens the missing step if anything is absent. */
  const validateDraftForSave = () => {
    if (!state.lines.length) return false;
    if (state.orderType === "DINE_IN" && !state.tableId) {
      setDialog("table");
      toast.info("Choose a table for this dine-in order");
      return false;
    }
    if (
      state.orderType === "DELIVERY" &&
      (!state.customer?.address || (!state.customer.phone && !state.customer.id))
    ) {
      setDialog("customer");
      toast.info("Add the delivery contact and address");
      return false;
    }
    return true;
  };

  const saveDraft = async (mode: "place" | "hold" | "pay") => {
    if (savingDraft.current || isSavingDraft || !validateDraftForSave()) return;
    if (!navigator.onLine) {
      toast.error("You are offline. Reconnect before saving an order.");
      return;
    }
    savingDraft.current = true;
    const draftCustomer = state.customer;
    try {
      const createdOrder = await createOrderMutation.mutateAsync({
        type: state.orderType,
        items: state.lines.map(toItemInput),
        tableId: state.orderType === "DINE_IN" ? state.tableId : null,
        guestCount: state.guestCount,
        customerId: draftCustomer?.id ?? null,
        customerName: draftCustomer?.name || null,
        customerPhone: draftCustomer?.phone || null,
        deliveryAddress: state.orderType === "DELIVERY" ? draftCustomer?.address || null : null,
        ...(state.orderType === "DELIVERY" && state.deliveryFee
          ? { deliveryFee: state.deliveryFee }
          : {}),
        notes: state.notes || null,
        discount: state.discount,
        hold: mode === "hold",
      });
      if (mode === "pay") {
        openOrder(createdOrder.id);
        setDialog("payment");
      } else {
        toast.success(`Order ${createdOrder.orderNumber} ${mode === "hold" ? "held" : "placed"}`);
        if (mode === "place") {
          openOrder(createdOrder.id);
          setView("menu");
          await sendToKitchen(createdOrder);
        } else startNewOrder();
      }
    } catch {
      // Mutation handlers report failures. A print failure never retries order creation.
    } finally {
      savingDraft.current = false;
    }
  };

  const startOrderPayment = (orderToPay: OrderDetail) => {
    if (Number(orderToPay.balanceDue) <= 0 && orderToPay.status !== "COMPLETED")
      completeOrderMutation.mutate(orderToPay.id, {
        onSuccess: (completedOrder) => finishPaidOrder(completedOrder, null),
      });
    else setDialog("payment");
  };

  // ─── Render ────────────────────────────────────────────────────────────────

  const cartHeader = (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-brand-800 text-lg font-semibold">
            {order ? order.orderNumber : "New order"}
          </h2>
          {order && (
            <div className="mt-0.5 flex gap-1.5">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
          )}
        </div>
        {state.activeOrderId ? (
          <Button variant="ghost" size="sm" onClick={startNewOrder}>
            <FilePlus2 className="size-4" />
            New
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="text-stone-500 hover:text-red-700"
            disabled={!state.lines.length || isSavingDraft}
            onClick={() => setDialog("clear")}
          >
            <Trash2 className="size-4" />
            Clear cart
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {orderType === "DINE_IN" && (
          <ContextChip
            icon={<UtensilsCrossed className="size-4" />}
            label={
              selectedTable
                ? `Table ${selectedTable.name} · ${selectedTable.section ?? "Unassigned floor"}`
                : "Choose table"
            }
            warn={!selectedTable}
            disabled={Boolean(order && !isActive)}
            onClick={() => setDialog(order ? "transfer" : "table")}
          />
        )}
        <ContextChip
          icon={<UserRound className="size-4" />}
          label={customerLabel || (orderType === "DELIVERY" ? "Delivery details" : "Customer")}
          warn={orderType === "DELIVERY" && !customerLabel}
          disabled={Boolean(order && !isActive)}
          onClick={() => setDialog("customer")}
        />
        <ContextChip
          icon={<NotebookPen className="size-4" />}
          label={(order ? order.notes : state.notes) ? "Notes ✓" : "Notes"}
          disabled={Boolean(order && !isActive)}
          onClick={() => setDialog("notes")}
        />
      </div>
    </div>
  );

  const discountValue: DiscountInput | null = order
    ? order.discountType && order.discountValue
      ? { type: order.discountType, value: order.discountValue, reason: order.discountReason }
      : null
    : state.discount;

  const discountSlot =
    cart.lines.length > 0 && !isCartLocked ? (
      <button
        type="button"
        onClick={() => setDialog("discount")}
        className="hover:text-brand-700 mb-2 flex min-h-9 w-full items-center gap-2 rounded-xl border border-dashed border-stone-200 px-3 py-1.5 text-xs text-stone-500 hover:bg-white"
      >
        <Percent className="size-4" />
        {discountValue
          ? `Discount: ${discountValue.type === "PERCENTAGE" ? `${Number(discountValue.value)}%` : money(discountValue.value)}${discountValue.reason ? ` · ${discountValue.reason}` : ""}`
          : "Add discount"}
      </button>
    ) : null;

  const actions = order ? (
    <SavedOrderActions
      order={order}
      isActive={isActive}
      hasPayments={hasPayments}
      canCancel={can("orders:cancel")}
      canUseKitchen={can("orders:create")}
      canSendKitchen={can("orders:create") && canSendKitchenOrder(order)}
      onKitchen={() => void sendToKitchen(order)}
      busy={
        orderQuery.isFetching ||
        isSavingDraft ||
        Boolean(cart.busyKey) ||
        addItemsMutation.isPending ||
        updateOrderMutation.isPending ||
        holdOrderMutation.isPending ||
        resumeOrderMutation.isPending ||
        completeOrderMutation.isPending
      }
      onPay={() => startOrderPayment(order)}
      onHold={() =>
        holdOrderMutation.mutate(order.id, {
          onSuccess: () => {
            toast.success(`Order ${order.orderNumber} held`);
            startNewOrder();
          },
        })
      }
      onResume={() => resumeOrderMutation.mutate(order.id)}
      onPrint={() => setReceiptId(order.id)}
      onCancel={() => setDialog("cancel")}
      onMerge={() => setDialog("merge")}
      onMove={() => setDialog("move")}
      onNew={startNewOrder}
    />
  ) : (
    <div className="grid grid-cols-[1fr_1fr_1.6fr] items-center gap-2">
      <Button
        variant="outline"
        size="md"
        className="px-2"
        disabled={!state.lines.length || isSavingDraft}
        onClick={() => saveDraft("hold")}
      >
        <Pause className="size-4" />
        Hold
      </Button>
      <Button
        variant="outline"
        className="px-2"
        size="md"
        disabled={!state.lines.length || isSavingDraft}
        onClick={() => saveDraft("place")}
        title="Save order and send new kitchen items if an active printer is configured"
      >
        <Send className="size-4" />
        Kitchen print
      </Button>
      <Button
        size="lg"
        variant="primary"
        className="shadow-brand-800/15 px-3 shadow-md"
        disabled={!state.lines.length}
        loading={isSavingDraft}
        onClick={() => saveDraft("pay")}
      >
        <Wallet className="size-4" />
        Pay now
      </Button>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col bg-stone-50">
      <PosHeader
        orderType={orderType}
        orderTypeLocked={Boolean(order)}
        onOrderTypeChange={(selectedOrderType) =>
          dispatch({ type: "setOrderType", orderType: selectedOrderType })
        }
        onShowActive={() => setDialog("active")}
        onShowHeld={() => setDialog("held")}
      />

      <div className="flex min-h-0 flex-1 gap-3 lg:p-3">
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:rounded-[22px] lg:border lg:border-stone-200">
          {orderType === "DINE_IN" && (
            <div
              role="tablist"
              aria-label="POS view"
              className="flex shrink-0 gap-2 border-b border-stone-200 bg-white px-4 py-2"
            >
              {(["tables", "menu"] as const).map((viewOption) => (
                <button
                  key={viewOption}
                  type="button"
                  role="tab"
                  aria-selected={view === viewOption}
                  onClick={() => setView(viewOption)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
                    view === viewOption
                      ? "bg-brand-800 text-white"
                      : "text-stone-500 hover:bg-stone-50 hover:text-stone-800",
                  )}
                >
                  {viewOption === "tables" ? (
                    <UtensilsCrossed className="size-4" aria-hidden />
                  ) : (
                    <ShoppingBag className="size-4" aria-hidden />
                  )}
                  {viewOption === "tables" ? "Tables" : "Menu"}
                </button>
              ))}
            </div>
          )}
          {orderType === "DINE_IN" && view === "tables" ? (
            <TableSeatingPanel
              selectedId={order?.table?.id ?? state.tableId}
              onSelect={selectTable}
            />
          ) : (
            <ProductGrid
              orderType={orderType}
              onPick={pickProduct}
              disabled={isCartLocked || isSavingDraft || addItemsMutation.isPending}
            />
          )}
        </div>

        <aside
          className={cn(
            "flex min-h-0 w-full shrink-0 flex-col bg-white lg:static lg:flex lg:w-[380px] lg:overflow-hidden lg:rounded-[22px] lg:border lg:border-stone-200 lg:shadow-sm xl:w-[410px]",
            isMobileCartOpen ? "fixed inset-0 top-[env(safe-area-inset-top)] z-30 flex" : "hidden",
          )}
        >
          <div className="flex justify-end border-b border-stone-100 px-2 py-1 lg:hidden">
            <Button variant="ghost" size="sm" onClick={() => setIsMobileCartOpen(false)}>
              Back to menu
            </Button>
          </div>
          {orderQuery.isLoading && state.activeOrderId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-stone-500">
              Loading order…
            </div>
          ) : (
            <CartPanel
              header={cartHeader}
              lines={cart.lines}
              totals={cart.totals}
              totalsLoading={cart.totalsLoading}
              totalsError={cart.totalsError}
              locked={isCartLocked || kitchenPrintMutation.isPending}
              busyKey={cart.busyKey}
              taxName={settings?.taxName}
              onIncrement={cart.increment}
              onDecrement={cart.decrement}
              onRemove={cart.remove}
              onEdit={editLine}
              discountSlot={discountSlot}
              actions={actions}
            />
          )}
        </aside>
      </div>

      {/* Mobile cart toggle */}
      {!isMobileCartOpen && (
        <div className="border-t border-stone-200 bg-white p-3 lg:hidden">
          <Button size="lg" className="w-full" onClick={() => setIsMobileCartOpen(true)}>
            View order ·{" "}
            {cart.lines.reduce((totalQuantity, cartLine) => totalQuantity + cartLine.quantity, 0)}{" "}
            item(s)
            {cart.totals ? ` · ${money(cart.totals.total)}` : ""}
          </Button>
        </div>
      )}

      <ProductCustomizeDialog
        product={customizing?.product ?? null}
        initial={customizing?.edit?.initial}
        confirmLabel={customizing?.edit ? "Update item" : "Add to order"}
        pending={addItemsMutation.isPending}
        onClose={() => setCustomizing(null)}
        onConfirm={(customization) => {
          if (!customizing) return;
          if (customizing.edit) {
            void cart.saveEdit(customizing.edit.key, customization);
            setCustomizing(null);
          } else {
            addToOrder(customizing.product, customization);
          }
        }}
      />

      <TablePickerDialog
        open={dialog === "table"}
        selectedId={state.tableId}
        guestCount={state.guestCount}
        onClose={() => setDialog(null)}
        onSelectFree={(table, guests) =>
          dispatch({ type: "setTable", tableId: table.id, guestCount: guests })
        }
        onOpenOrder={openOrder}
      />
      <TablePickerDialog
        open={dialog === "transfer"}
        title="Move order to another table"
        selectedId={order?.table?.id ?? null}
        guestCount={order?.guestCount ?? null}
        freeOnly
        onClose={() => setDialog(null)}
        onSelectFree={(table) =>
          order &&
          transferTableMutation.mutate(
            { id: order.id, tableId: table.id },
            { onSuccess: () => toast.success(`Moved to table ${table.name}`) },
          )
        }
      />
      <CustomerPickerDialog
        open={dialog === "customer"}
        orderType={orderType}
        value={
          order
            ? {
                id: order.customer?.id ?? null,
                name: order.customerName ?? order.customer?.name ?? "",
                phone: order.customerPhone ?? order.customer?.phone ?? "",
                address: order.deliveryAddress ?? "",
              }
            : state.customer
        }
        deliveryFee={order ? order.deliveryFee : state.deliveryFee}
        onClose={() => setDialog(null)}
        onSave={(customer, deliveryFee) => {
          if (!order) {
            dispatch({ type: "setCustomer", customer });
            dispatch({ type: "setDeliveryFee", fee: deliveryFee });
            return;
          }
          updateOrderMutation.mutate({
            id: order.id,
            body: {
              customerId: customer?.id ?? null,
              customerName: customer?.name || null,
              customerPhone: customer?.phone || null,
              ...(order.type === "DELIVERY" ? { deliveryAddress: customer?.address || null } : {}),
              ...(order.type === "DELIVERY" && deliveryFee && !hasPayments
                ? { deliveryFee: deliveryFee }
                : {}),
            },
          });
        }}
      />
      <OrderNotesDialog
        open={dialog === "notes"}
        value={(order ? order.notes : state.notes) ?? ""}
        pending={updateOrderMutation.isPending}
        onClose={() => setDialog(null)}
        onSave={(notes) => {
          if (order)
            updateOrderMutation.mutate(
              { id: order.id, body: { notes: notes || null } },
              { onSuccess: () => setDialog(null) },
            );
          else {
            dispatch({ type: "setNotes", notes });
            setDialog(null);
          }
        }}
      />
      <DiscountDialog
        open={dialog === "discount"}
        value={discountValue}
        pending={setDiscountMutation.isPending}
        onClose={() => setDialog(null)}
        onApply={(discount) => {
          if (order)
            setDiscountMutation.mutate(
              { id: order.id, discount },
              { onSuccess: () => setDialog(null) },
            );
          else {
            dispatch({ type: "setDiscount", discount });
            setDialog(null);
          }
        }}
      />
      <PaymentDialog
        order={order ?? null}
        open={dialog === "payment"}
        onClose={() => setDialog(null)}
        onCompleted={finishPaidOrder}
      />
      <PaymentCompleteDialog
        result={completedPayment}
        onClose={() => setCompletedPayment(null)}
        onPrint={(id) => {
          setCompletedPayment(null);
          setReceiptId(id);
        }}
      />
      <ActiveOrdersDialog
        key={dialog === "held" ? "held" : "active"}
        open={dialog === "active" || dialog === "held"}
        initialStatus={dialog === "held" ? "HELD" : "all"}
        currentId={state.activeOrderId}
        onClose={() => setDialog(null)}
        onOpen={openOrder}
      />
      <ConfirmDialog
        open={dialog === "clear"}
        title="Clear cart?"
        description="Remove all items and reset this unsaved draft, including its table, customer, notes and discount? Saved and held orders will not be changed."
        confirmLabel="Clear cart"
        onClose={() => setDialog(null)}
        onConfirm={() => {
          if (state.activeOrderId || isSavingDraft) return;
          dispatch({ type: "reset", keepType: true });
          setDialog(null);
          toast.success("Cart cleared");
        }}
      />
      {order && (
        <>
          <CancelOrderDialog
            open={dialog === "cancel"}
            orderNumber={order.orderNumber}
            pending={cancelOrderMutation.isPending}
            onClose={() => setDialog(null)}
            onConfirm={(reason) =>
              cancelOrderMutation.mutate(
                { id: order.id, reason },
                {
                  onSuccess: () => {
                    toast.success(`Order ${order.orderNumber} cancelled`);
                    startNewOrder();
                  },
                },
              )
            }
          />
          <MergeOrderDialog
            open={dialog === "merge"}
            order={order}
            pending={mergeOrderMutation.isPending}
            onClose={() => setDialog(null)}
            onMerge={(sourceId) =>
              mergeOrderMutation.mutate(
                { id: order.id, sourceId },
                {
                  onSuccess: () => {
                    toast.success("Orders merged");
                    setDialog(null);
                  },
                },
              )
            }
          />
          <MoveItemsDialog
            open={dialog === "move"}
            order={order}
            pending={moveItemsMutation.isPending}
            onClose={() => setDialog(null)}
            onMove={(targetId, items) =>
              moveItemsMutation.mutate(
                { id: order.id, targetId, items },
                {
                  onSuccess: () => {
                    toast.success("Items moved");
                    setDialog(null);
                  },
                },
              )
            }
          />
        </>
      )}
      <ReceiptDialog orderId={receiptId} onClose={() => setReceiptId(null)} />
    </div>
  );
}

function ContextChip({
  icon,
  label,
  warn,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  warn?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={cn(
        "inline-flex h-9 max-w-full items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium disabled:opacity-60",
        warn
          ? "border-amber-300 bg-amber-50 text-amber-800"
          : "border-transparent bg-stone-50 text-stone-600 hover:border-stone-200 hover:bg-white",
      )}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

interface SavedOrderActionsProps {
  order: OrderDetail;
  isActive: boolean;
  hasPayments: boolean;
  canCancel: boolean;
  canUseKitchen: boolean;
  canSendKitchen: boolean;
  onKitchen: () => void;
  busy: boolean;
  onPay: () => void;
  onHold: () => void;
  onResume: () => void;
  onPrint: () => void;
  onCancel: () => void;
  onMerge: () => void;
  onMove: () => void;
  onNew: () => void;
}

function SavedOrderActions({
  order,
  isActive,
  hasPayments,
  canCancel,
  canUseKitchen,
  canSendKitchen,
  onKitchen,
  busy,
  onPay,
  onHold,
  onResume,
  onPrint,
  onCancel,
  onMerge,
  onMove,
  onNew,
}: SavedOrderActionsProps) {
  const { money } = useFormatters();
  if (!isActive) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {canUseKitchen && order.status === "COMPLETED" && (
          <Button
            variant="outline"
            className="col-span-2"
            onClick={onKitchen}
            disabled={busy || !canSendKitchen}
          >
            <Send className="size-4" />
            Kitchen print
          </Button>
        )}
        <Button variant="outline" size="lg" onClick={onPrint}>
          <Printer className="size-4" />
          Receipt
        </Button>
        <Button size="lg" onClick={onNew}>
          <FilePlus2 className="size-4" />
          New order
        </Button>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-2">
      {canUseKitchen && (
        <Button
          variant="outline"
          className="col-span-3"
          onClick={onKitchen}
          disabled={busy || !canSendKitchen}
          title={canSendKitchen ? "Send only new items to the kitchen" : "No new items to send"}
        >
          <Send className="size-4" />
          Kitchen print
        </Button>
      )}
      {order.status === "HELD" ? (
        <Button variant="outline" size="md" className="px-2.5" onClick={onResume} disabled={busy}>
          <Play className="size-4" />
          Resume
        </Button>
      ) : (
        <Button variant="outline" size="md" className="px-2.5" onClick={onHold} disabled={busy}>
          <Pause className="size-4" />
          Hold
        </Button>
      )}
      <DropdownMenu
        align="start"
        items={[
          { label: "Print bill", icon: <Printer className="size-4" />, onSelect: onPrint },
          {
            label: "Merge another order",
            icon: <Combine className="size-4" />,
            onSelect: onMerge,
            disabled: hasPayments || order.items.some((item) => item.kitchenQuantity > 0),
          },
          {
            label: "Move items / split bill",
            icon: <Split className="size-4" />,
            onSelect: onMove,
            disabled: hasPayments || order.items.some((item) => item.kitchenQuantity > 0),
          },
          {
            label: "Cancel order",
            icon: <XCircle className="size-4" />,
            onSelect: onCancel,
            danger: true,
            hidden: !canCancel,
            disabled: hasPayments,
          },
        ]}
        trigger={(props) => (
          <Button {...props} variant="outline" size="icon" aria-label="More order actions">
            <MoreHorizontal className="size-5" />
          </Button>
        )}
      />
      <Button
        size="lg"
        variant="primary"
        className="shadow-brand-800/15 min-w-0 px-3 shadow-md"
        title={Number(order.balanceDue) > 0 ? `Pay ${money(order.balanceDue)}` : "Complete order"}
        onClick={onPay}
        disabled={busy}
      >
        <Wallet className="size-4" />
        {Number(order.balanceDue) > 0 ? "Pay now" : "Complete"}
      </Button>
    </div>
  );
}
