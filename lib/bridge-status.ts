import "server-only";
import { db } from "@/lib/db";

export async function countOnlineBridges() {
  return db.bridgeDevice.count({ where: { status: "ACTIVE", lastSeenAt: { gte: new Date(Date.now() - 5 * 60 * 1000) } } });
}
