import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { BridgeManager } from "@/components/bridge-manager";

export const dynamic = "force-dynamic";
export const metadata = { title: "FreeShow bridge" };

export default async function FreeShowPage() {
  await requireAdmin();
  const [devices, commands] = await Promise.all([
    db.bridgeDevice.findMany({ include: { createdBy: { select: { name: true } }, _count: { select: { commands: true } } }, orderBy: { createdAt: "desc" } }),
    db.bridgeCommand.findMany({ include: { device: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  return <><PageHeader eyebrow="Presentation integration" title="FreeShow bridge" description="Connect the Windows presentation computer securely and monitor the delivery of published service programs." /><BridgeManager devices={devices.map((device) => ({ ...device, lastSeenAt: device.lastSeenAt?.toISOString() || null, createdAt: device.createdAt.toISOString() }))} commands={commands.map((command) => ({ id: command.id, type: command.type, status: command.status, attempts: command.attempts, createdAt: command.createdAt.toISOString(), error: command.error, device: command.device }))} /></>;
}
