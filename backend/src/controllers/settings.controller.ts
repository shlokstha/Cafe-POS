import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import { sendSuccess, validBody } from "../lib/http.js";
import {
  getSettings,
  SETTINGS_ID,
  toSettingsDto,
  type UpdateSettingsInput,
} from "../models/settings.model.js";

export async function get(_req: Request, res: Response) {
  sendSuccess(res, toSettingsDto(await getSettings()), "Settings retrieved");
}

export async function update(req: Request, res: Response) {
  const input = validBody<UpdateSettingsInput>(req);
  const before = toSettingsDto(await getSettings()) as Record<string, unknown>;
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.businessSetting.update({ where: { id: SETTINGS_ID }, data: input });
    // Audit only the fields whose value actually changed.
    const after = toSettingsDto(row) as Record<string, unknown>;
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of Object.keys(input)) {
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
        changes[key] = { from: before[key], to: after[key] };
      }
    }
    const metadata = { changes } as Prisma.InputJsonValue;
    await audit(req, "settings.updated", "BusinessSetting", SETTINGS_ID, metadata, tx);
    return row;
  });
  sendSuccess(res, toSettingsDto(updated), "Settings updated");
}
