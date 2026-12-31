import type { Prisma, PrismaClient } from "@/generated/prisma/client";

export async function writeAudit(
  tx: Pick<PrismaClient, "auditLog">,
  input: {
    actorId: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Prisma.InputJsonValue;
  },
) {
  await tx.auditLog.create({ data: input });
}
