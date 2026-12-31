import { redirect } from "next/navigation";
import { Building2, CalendarCheck, Church, ShieldCheck } from "lucide-react";
import { RegisterForm } from "@/components/register-form";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Register" };

export default async function RegisterPage() {
  const current = await getCurrentUser();
  if (current) redirect(current.mustChangePassword ? "/account/password" : "/dashboard");
  const departments = await db.department.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  return (
    <main className="login-page">
      <section className="login-art">
        <div className="login-brand"><div className="brand-mark"><Church size={22} /></div><strong>DMS</strong></div>
        <div className="login-art-content">
          <div className="eyebrow">Church management, simplified</div>
          <h1>Request access.<br />Serve together.</h1>
          <p>Send a registration request to your church administrator. Once verified, your account is created and you can sign in with the password you choose here.</p>
          <div className="login-features"><span><Building2 size={14} /> Departments</span><span><CalendarCheck size={14} /> Programs</span><span><ShieldCheck size={14} /> Admin-verified accounts</span></div>
        </div>
        <div className="login-art-footer">DMS Version 1 · Built for focused church teams</div>
      </section>
      <section className="login-panel"><RegisterForm departments={departments} /></section>
    </main>
  );
}
