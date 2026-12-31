import "server-only";
import { db } from "@/lib/db";
import { assert } from "@/lib/api";
import { hashToken } from "@/lib/auth";

export async function authenticateBridge(request: Request) {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";
  assert(token.length >= 32, "A valid bridge token is required", 401, "BRIDGE_UNAUTHORIZED");
  const device = await db.bridgeDevice.findUnique({ where: { tokenHash: hashToken(token) } });
  assert(device?.status === "ACTIVE", "Bridge device is not active", 401, "BRIDGE_UNAUTHORIZED");
  return db.bridgeDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
}
