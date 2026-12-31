import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiAccess, apiAdmin, assertSameOrigin, errorResponse, jsonBody } from "@/lib/api";
import { writeAudit } from "@/lib/audit";
import { registryContactSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    await apiAccess();
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim();
    const gender = url.searchParams.get("gender");
    const contacts = await db.registryContact.findMany({
      where: {
        ...(q ? { OR: [
          { name: { contains: q, mode: "insensitive" } },
          { contact: { contains: q, mode: "insensitive" } },
          { residence: { contains: q, mode: "insensitive" } },
          { church: { contains: q, mode: "insensitive" } },
        ] } : {}),
        ...(gender === "MALE" || gender === "FEMALE" || gender === "OTHER" ? { gender } : {}),
      },
      include: { createdBy: { select: { name: true } } },
      orderBy: { name: "asc" },
      take: 5000,
    });
    return NextResponse.json({ contacts });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const admin = await apiAdmin();
    const input = registryContactSchema.parse(await jsonBody(request));
    const contact = await db.$transaction(async (tx) => {
      const created = await tx.registryContact.create({
        data: { ...input, notes: input.notes || null, createdById: admin.id },
        include: { createdBy: { select: { name: true } } },
      });
      await writeAudit(tx, {
        actorId: admin.id,
        action: "REGISTRY_CONTACT_CREATED",
        entityType: "RegistryContact",
        entityId: created.id,
        metadata: { name: created.name, church: created.church },
      });
      return created;
    });
    return NextResponse.json({ contact }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
