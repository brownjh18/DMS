import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { RegistryManager } from "@/components/registry-manager";
import type { RegistryContactView, RegistryGender } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Church registry" };

export default async function RegistryPage() {
  const user = await requireUser();
  const canManage = user.role === "CHURCH_ADMIN";
  const contacts = await db.registryContact.findMany({
    include: { createdBy: { select: { name: true } } },
    orderBy: { name: "asc" },
    take: 5000,
  });
  const rows: RegistryContactView[] = contacts.map((contact) => ({
    id: contact.id,
    name: contact.name,
    contact: contact.contact,
    residence: contact.residence,
    church: contact.church,
    gender: contact.gender as RegistryGender,
    notes: contact.notes,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
    createdBy: contact.createdBy,
  }));
  return (
    <>
      <PageHeader eyebrow="Church directory" title="Church registry contact book" description="Store and use church contacts - name, contact, place of residence, church, and gender - with downloadable PDF analysis reports and Excel workbooks." />
      <RegistryManager contacts={rows} canManage={canManage} />
    </>
  );
}
