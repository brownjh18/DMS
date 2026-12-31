import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { assert, errorResponse, jsonBody } from "@/lib/api";
import { authenticateBridge } from "@/lib/bridge";
import { uuidSchema } from "@/lib/validation";

const schema = z.object({ commandId: uuidSchema, status: z.enum(["COMPLETED", "FAILED"]), error: z.string().trim().max(2000).optional(), freeShowVersion: z.string().trim().max(80).optional() });

export async function POST(request: Request) {
  try {
    const device = await authenticateBridge(request);
    const input = schema.parse(await jsonBody(request));
    const command = await db.bridgeCommand.findFirst({ where: { id: input.commandId, deviceId: device.id } });
    assert(command, "Command not found for this device", 404);
    const terminalFailure = input.status === "FAILED" && command.attempts >= 10;
    await db.$transaction(async (tx) => {
      await tx.bridgeCommand.update({ where: { id: command.id }, data: { status: terminalFailure ? "FAILED" : input.status, error: input.status === "FAILED" ? input.error || "FreeShow integration failed" : null, completedAt: input.status === "COMPLETED" || terminalFailure ? new Date() : null } });
      await tx.bridgeDevice.update({ where: { id: device.id }, data: { lastError: input.status === "FAILED" ? input.error || "FreeShow integration failed" : null, ...(input.freeShowVersion ? { freeShowVersion: input.freeShowVersion } : {}) } });
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
