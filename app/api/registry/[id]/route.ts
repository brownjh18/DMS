import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAdmin, assert, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { updateRegistryContactSchema, uuidSchema } from "@/lib/validation";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    const input = updateRegistryContactSchema.parse(await jsonBody(request));
    const existing = await db.registryContact.findUnique({ where: { id } });
    assert(existing, "Registry contact not found", 404, "NOT_FOUND");
    const contact = await db.$transaction(async (tx) => {
      const updated = await tx.registryContact.update({
        where: { id },
        data: { ...input, ...(input.notes !== undefined ? { notes: input.notes || null } : {}) },
        include: { createdBy: { select: { name: true } } },
      });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "REGISTRY_CONTACT_UPDATED",
        entityType: "RegistryContact",
        entityId: id,
        metadata: { name: updated.name, changes: Object.keys(input) },
      });
      return updated;
    });
    return NextResponse.json({ contact });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const id = uuidSchema.parse((await context.params).id);
    const existing = await db.registryContact.findUnique({ where: { id } });
    assert(existing, "Registry contact not found", 404, "NOT_FOUND");
    await db.$transaction(async (tx) => {
      await tx.registryContact.delete({ where: { id } });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "REGISTRY_CONTACT_DELETED",
        entityType: "RegistryContact",
        entityId: id,
        metadata: { name: existing.name, church: existing.church },
      });
    });
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
