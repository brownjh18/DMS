import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/api";
import { authenticateBridge } from "@/lib/bridge";

export async function GET(request: Request) {
  try {
    const device = await authenticateBridge(request);
    const retryBefore = new Date(Date.now() - 5 * 60 * 1000);
    const candidates = await db.bridgeCommand.findMany({
      where: {
        deviceId: device.id,
        attempts: { lt: 10 },
        OR: [
          { status: "PENDING" },
          { status: "DELIVERED", lastAttemptAt: { lt: retryBefore } },
          { status: "FAILED", lastAttemptAt: { lt: retryBefore } },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 10,
    });
    const commands = [];
    for (const command of candidates) {
      const claim = await db.bridgeCommand.updateMany({
        where: { id: command.id, deviceId: device.id, status: command.status, attempts: command.attempts },
        data: { status: "DELIVERED", attempts: { increment: 1 }, lastAttemptAt: new Date() },
      });
      if (claim.count === 1) commands.push({ id: command.id, type: command.type, payload: command.payload, attempts: command.attempts + 1 });
    }
    return NextResponse.json({ device: { id: device.id, name: device.name }, commands });
  } catch (error) { return errorResponse(error); }
}
