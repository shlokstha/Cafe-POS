-- Unsent existing lines start at zero. For legacy full-order attempts, conservatively
-- reserve the current quantities: exact historical portions cannot be reconstructed.
-- This avoids replaying old food; additions since that send need manual coordination.
ALTER TABLE "OrderItem" ADD COLUMN "kitchenQuantity" INTEGER NOT NULL DEFAULT 0;
UPDATE "OrderItem" AS item SET "kitchenQuantity" = item."quantity"
WHERE EXISTS (
  SELECT 1 FROM "AuditLog" AS audit
  WHERE audit."entityType" = 'Order' AND audit."entityId" = item."orderId"::text
    AND audit."action" IN ('order.kitchen_ticket_sent', 'order.kitchen_ticket_unconfirmed')
);
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_kitchenQuantity_check"
  CHECK ("kitchenQuantity" >= 0 AND "kitchenQuantity" <= "quantity");

CREATE TYPE "KitchenTicketStatus" AS ENUM ('SENDING', 'SENT', 'UNCONFIRMED');
CREATE TABLE "KitchenTicket" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "status" "KitchenTicketStatus" NOT NULL DEFAULT 'SENDING',
  "printerId" UUID NOT NULL,
  "printerName" VARCHAR(120) NOT NULL,
  "itemCount" INTEGER NOT NULL,
  "renderedBytes" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KitchenTicket_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "KitchenTicket_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "KitchenTicket_itemCount_check" CHECK ("itemCount" > 0),
  CONSTRAINT "KitchenTicket_renderedBytes_check" CHECK (octet_length("renderedBytes") > 0)
);
CREATE INDEX "KitchenTicket_orderId_createdAt_idx" ON "KitchenTicket"("orderId", "createdAt");

-- Preserve the exact preparation instructions even after menu/order/printer changes.
-- SENDING after a crash remains uncertain and must never be dispatched again.
CREATE FUNCTION protect_kitchen_ticket_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Kitchen ticket history is immutable';
  END IF;
  IF (to_jsonb(NEW) - 'status') IS DISTINCT FROM (to_jsonb(OLD) - 'status') THEN
    RAISE EXCEPTION 'Kitchen ticket snapshot is immutable';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND
    NOT (OLD.status = 'SENDING' AND NEW.status IN ('SENT', 'UNCONFIRMED')) THEN
    RAISE EXCEPTION 'Kitchen ticket delivery cannot be retried or rewritten';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "KitchenTicket_immutable" BEFORE UPDATE OR DELETE ON "KitchenTicket"
  FOR EACH ROW EXECUTE FUNCTION protect_kitchen_ticket_snapshot();
