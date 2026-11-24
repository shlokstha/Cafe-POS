-- Rename in place so saved preparation snapshots and delivery statuses survive.
BEGIN;
ALTER TYPE "KitchenTicketStatus" RENAME TO "KitchenOrderStatus";
ALTER TABLE "KitchenTicket" RENAME TO "KitchenOrder";
ALTER TABLE "KitchenOrder" RENAME CONSTRAINT "KitchenTicket_pkey" TO "KitchenOrder_pkey";
ALTER TABLE "KitchenOrder" RENAME CONSTRAINT "KitchenTicket_orderId_fkey" TO "KitchenOrder_orderId_fkey";
ALTER TABLE "KitchenOrder" RENAME CONSTRAINT "KitchenTicket_itemCount_check" TO "KitchenOrder_itemCount_check";
ALTER TABLE "KitchenOrder" RENAME CONSTRAINT "KitchenTicket_renderedBytes_check" TO "KitchenOrder_renderedBytes_check";
ALTER INDEX "KitchenTicket_orderId_createdAt_idx" RENAME TO "KitchenOrder_orderId_createdAt_idx";
ALTER FUNCTION protect_kitchen_ticket_snapshot() RENAME TO protect_kitchen_order_snapshot;
CREATE OR REPLACE FUNCTION protect_kitchen_order_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Kitchen order history is immutable';
  END IF;
  IF (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
    RAISE EXCEPTION 'Kitchen order snapshot is immutable';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND
    NOT (OLD.status = 'SENDING' AND NEW.status IN ('SENT', 'UNCONFIRMED')) THEN
    RAISE EXCEPTION 'Kitchen order delivery cannot be retried or rewritten';
  END IF;
  RETURN NEW;
END;
$$;
ALTER TRIGGER "KitchenTicket_immutable" ON "KitchenOrder" RENAME TO "KitchenOrder_immutable";
COMMIT;
