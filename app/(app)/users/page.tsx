import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { UserManager } from "@/components/user-manager";
import { accountWithDepartments, toUserDepartments } from "@/lib/user-accounts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Accounts & access" };

export default async function UsersPage() {
  const admin = await requireAdmin();
  const [users, departments] = await Promise.all([
    db.user.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }], include: accountWithDepartments }),
    db.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, color: true, isActive: true } }),
  ]);
  return <><PageHeader eyebrow="Security & people" title="Accounts & access" description="Create individual accounts, place people in their departments, assign church-wide roles, reset credentials, and revoke access when responsibilities change." /><UserManager users={users.map((user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, lastLoginAt: user.lastLoginAt?.toISOString() || null, mustChangePassword: user.mustChangePassword, departments: toUserDepartments(user.memberships) }))} departments={departments} currentUserId={admin.id} /></>;
}
