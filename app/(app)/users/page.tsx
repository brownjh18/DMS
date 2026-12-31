import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { UserManager } from "@/components/user-manager";
import { RegistrationRequests } from "@/components/registration-requests";
import { accountWithDepartments, toUserDepartments } from "@/lib/user-accounts";
import { registrationRequestInclude, toRegistrationRequestView } from "@/lib/registration";

export const dynamic = "force-dynamic";
export const metadata = { title: "Accounts & access" };

export default async function UsersPage() {
  const admin = await requireAdmin();
  const [users, departments, registrationRequests] = await Promise.all([
    db.user.findMany({ orderBy: [{ isActive: "desc" }, { name: "asc" }], include: accountWithDepartments }),
    db.department.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, color: true, isActive: true } }),
    db.registrationRequest.findMany({ where: { status: "PENDING" }, include: registrationRequestInclude, orderBy: { createdAt: "asc" } }),
  ]);
  const requests = registrationRequests.map((request) => ({
    ...toRegistrationRequestView(request),
    createdAt: request.createdAt.toISOString(),
    reviewedAt: request.reviewedAt ? request.reviewedAt.toISOString() : null,
  }));
  return <>
    <PageHeader eyebrow="Security & people" title="Accounts & access" description="Create individual accounts, verify registration requests, tailor each person's department privileges, assign church-wide roles, reset credentials, and revoke or delete access when responsibilities change." />
    <RegistrationRequests requests={requests} />
    <UserManager users={users.map((user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, lastLoginAt: user.lastLoginAt?.toISOString() || null, mustChangePassword: user.mustChangePassword, departments: toUserDepartments(user.memberships) }))} departments={departments} currentUserId={admin.id} />
  </>;
}
