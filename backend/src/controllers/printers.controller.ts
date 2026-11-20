import type { Request, Response } from "express";
import { prisma, type TransactionClient } from "../db.js";
import { audit } from "../lib/audit.js";
import {
  ApiError,
  sendCreatedResponse,
  sendSuccessResponse,
  validBody,
  validParams,
  type IdParams,
} from "../lib/http.js";
import type { CreatePrinterInput, UpdatePrinterInput } from "../models/printers.model.js";
import { createNetworkPrinter } from "../services/printing/printer.js";
import { renderTestReceipt } from "../services/printing/layouts/test-receipt.js";

export const printerSelect = {
  id: true,
  name: true,
  ipAddress: true,
  port: true,
  printerType: true,
  paperWidth: true,
  isDefault: true,
  isActive: true,
} as const;

/** All default mutations share a transaction-scoped database lock across workers. */
async function lockPrinterSettings(transaction: TransactionClient) {
  await transaction.$executeRaw`SELECT pg_advisory_xact_lock(174938, 1)`;
}

export async function listPrinters(_request: Request, response: Response) {
  const printers = await prisma.printer.findMany({
    where: { archivedAt: null },
    select: printerSelect,
    orderBy: [{ isDefault: "desc" }, { name: "asc" }, { id: "asc" }],
  });
  sendSuccessResponse(response, printers, "Printers retrieved");
}

export async function printerOptions(_request: Request, response: Response) {
  const printers = await prisma.printer.findMany({
    where: { archivedAt: null, isActive: true },
    select: printerSelect,
    orderBy: [{ isDefault: "desc" }, { name: "asc" }, { id: "asc" }],
  });
  sendSuccessResponse(response, printers, "Active printers retrieved");
}

export async function createPrinter(request: Request, response: Response) {
  const input = validBody<CreatePrinterInput>(request);
  const printer = await prisma.$transaction(async (transaction) => {
    await lockPrinterSettings(transaction);
    if (input.isDefault)
      await transaction.printer.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    const created = await transaction.printer.create({ data: input, select: printerSelect });
    await audit(request, "printer.created", "Printer", created.id, undefined, transaction);
    return created;
  });
  sendCreatedResponse(response, printer, "Printer created");
}

export async function updatePrinter(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const input = validBody<UpdatePrinterInput>(request);
  const printer = await prisma.$transaction(async (transaction) => {
    await lockPrinterSettings(transaction);
    const existing = await transaction.printer.findFirst({ where: { id, archivedAt: null } });
    if (!existing) throw ApiError.notFound("Printer");
    if (input.isDefault && !(input.isActive ?? existing.isActive))
      throw ApiError.unprocessable("Default printer must be active");
    if (input.isDefault)
      await transaction.printer.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    const updated = await transaction.printer.update({
      where: { id },
      data: {
        ...input,
        ...(input.isActive === false ? { isDefault: false } : {}),
      },
      select: printerSelect,
    });
    await audit(request, "printer.updated", "Printer", id, undefined, transaction);
    return updated;
  });
  sendSuccessResponse(response, printer, "Printer updated");
}

export async function deletePrinter(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const printer = await prisma.$transaction(async (transaction) => {
    await lockPrinterSettings(transaction);
    const existing = await transaction.printer.findFirst({ where: { id, archivedAt: null } });
    if (!existing) throw ApiError.notFound("Printer");
    const archived = await transaction.printer.update({
      where: { id },
      data: { isActive: false, isDefault: false, archivedAt: new Date() },
      select: printerSelect,
    });
    await audit(request, "printer.archived", "Printer", id, undefined, transaction);
    return archived;
  });
  sendSuccessResponse(response, printer, "Printer archived");
}

export async function testPrinterConnection(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const printer = await prisma.printer.findFirst({ where: { id, archivedAt: null } });
  if (!printer) throw ApiError.notFound("Printer");
  const connected = await createNetworkPrinter(printer).isPrinterConnected();
  sendSuccessResponse(
    response,
    { connected },
    connected
      ? "TCP connection established; paper output is not verified"
      : "Printer connection unavailable",
  );
}

export async function printTestReceipt(request: Request, response: Response) {
  const { id } = validParams<IdParams>(request);
  const printer = await prisma.printer.findFirst({
    where: { id, isActive: true, archivedAt: null },
  });
  if (!printer) throw ApiError.notFound("Active printer");

  const thermalPrinter = createNetworkPrinter(printer);
  renderTestReceipt(thermalPrinter, printer);

  try {
    await thermalPrinter.execute();
  } catch {
    throw new ApiError(
      502,
      "Could not confirm test receipt delivery. Check the printer before trying again",
    );
  }
  sendSuccessResponse(
    response,
    { sent: true },
    "Test receipt sent; check the printer for paper output",
  );
}
