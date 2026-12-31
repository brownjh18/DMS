import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { bridgeDeviceSchema } from "@/lib/validation";
import { hashToken } from "@/lib/auth";

export async function GET() {
  try {
    await apiAdmin();
    const devices = await db.bridgeDevice.findMany({ include: { createdBy: { select: { name: true } }, _count: { select: { commands: true } } }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ devices: devices.map(({ tokenHash: _tokenHash, ...device }) => device) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const input = bridgeDeviceSchema.parse(await jsonBody(request));
    const token = `dms_bridge_${randomBytes(32).toString("base64url")}`;
    const device = await db.$transaction(async (tx) => {
      const created = await tx.bridgeDevice.create({ data: { name: input.name, tokenHash: hashToken(token), createdById: admin.id } });
      await writeAudit(tx, { actorId: admin.id, action: "BRIDGE_DEVICE_CREATED", entityType: "BridgeDevice", entityId: created.id });
      return created;
    });
    return NextResponse.json({ device: { id: device.id, name: device.name, createdAt: device.createdAt }, token }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
