import type { Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit } from "../lib/audit.js";
import { sendSuccessResponse, validBody } from "../lib/http.js";
import {
  getSettings,
  SETTINGS_ID,
  toSettingsDto,
  type UpdateSettingsInput,
} from "../models/settings.model.js";

export async function getBusinessSettings(_request: Request, response: Response) {
  sendSuccessResponse(response, toSettingsDto(await getSettings()), "Settings retrieved");
}

export async function updateBusinessSettings(request: Request, response: Response) {
  const input = validBody<UpdateSettingsInput>(request);
  const previousSettings = toSettingsDto(await getSettings()) as Record<string, unknown>;
  const updatedSettings = await prisma.$transaction(async (transaction) => {
    const savedSettings = await transaction.businessSetting.update({ where: { id: SETTINGS_ID }, data: input });
    // Audit only the fields whose value actually changed.
    const nextSettings = toSettingsDto(savedSettings) as Record<string, unknown>;
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const settingKey of Object.keys(input)) {
      if (JSON.stringify(previousSettings[settingKey]) !== JSON.stringify(nextSettings[settingKey])) {
        changes[settingKey] = { from: previousSettings[settingKey], to: nextSettings[settingKey] };
      }
    }
    const metadata = { changes } as Prisma.InputJsonValue;
    await audit(request, "settings.updated", "BusinessSetting", SETTINGS_ID, metadata, transaction);
    return savedSettings;
  });
  sendSuccessResponse(response, toSettingsDto(updatedSettings), "Settings updated");
}
