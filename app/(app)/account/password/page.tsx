import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/change-password-form";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Password" };

export default async function PasswordPage() {
  const user = await getCurrentUser(); if (!user) redirect("/login");
  return <><PageHeader eyebrow="My account" title="Password & security" description={`Manage the password for ${user.email}. Changing it revokes your other active sessions.`} /><section className="card" style={{ maxWidth: 720 }}><div className="card-body"><ChangePasswordForm forced={user.mustChangePassword} /></div></section></>;
}
