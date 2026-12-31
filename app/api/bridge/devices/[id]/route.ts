import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, assert, assertSameOrigin, errorResponse } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { uuidSchema } from "@/lib/validation";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(_request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    const device = await db.bridgeDevice.findUnique({ where: { id } });
    assert(device?.status === "ACTIVE", "Active bridge device not found", 404);
    await db.$transaction(async (tx) => {
      await tx.bridgeDevice.update({ where: { id }, data: { status: "REVOKED", revokedAt: new Date() } });
      await tx.bridgeCommand.updateMany({ where: { deviceId: id, status: { in: ["PENDING", "DELIVERED"] } }, data: { status: "FAILED", error: "Device revoked", completedAt: new Date() } });
      await writeAudit(tx, { actorId: admin.id, action: "BRIDGE_DEVICE_REVOKED", entityType: "BridgeDevice", entityId: id });
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
