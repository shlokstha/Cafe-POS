-- Final printer schema for a fresh database.
BEGIN;

CREATE TYPE "PrinterType" AS ENUM ('EPSON', 'STAR');
CREATE TABLE "Printer" (
  "id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "ipAddress" VARCHAR(15) NOT NULL,
  "port" INTEGER NOT NULL DEFAULT 9100,
  "printerType" "PrinterType" NOT NULL DEFAULT 'EPSON',
  "paperWidth" INTEGER NOT NULL DEFAULT 80,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Printer_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Printer_port_check" CHECK ("port" = 9100),
  CONSTRAINT "Printer_paperWidth_check" CHECK ("paperWidth" IN (58, 80)),
  CONSTRAINT "Printer_default_active_check" CHECK (NOT "isDefault" OR ("isActive" AND "archivedAt" IS NULL)),
  CONSTRAINT "Printer_private_ipv4_check" CHECK (
    "ipAddress" ~ '^(10\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3}|192\.168\.[0-9]{1,3}\.[0-9]{1,3})$'
    AND family("ipAddress"::inet) = 4
    AND split_part("ipAddress", '.', 4)::integer BETWEEN 1 AND 254
  )
);
-- Singleton default, including concurrent writes from other processes.
CREATE UNIQUE INDEX "Printer_single_default" ON "Printer" ("isDefault") WHERE "isDefault" = true;

COMMIT;
