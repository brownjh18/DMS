import { redirect } from "next/navigation";
import { Building2, CalendarCheck, Church, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const current = await getCurrentUser();
  if (current) redirect(current.mustChangePassword ? "/account/password" : "/dashboard");
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") && !params.next.startsWith("//") ? params.next : "/dashboard";
  return <main className="login-page"><section className="login-art"><div className="login-brand"><div className="brand-mark"><Church size={22} /></div><strong>DMS</strong></div><div className="login-art-content"><div className="eyebrow">Church management, simplified</div><h1>Your church.<br />In one clear view.</h1><p>Bring your departments, people, and service plans together in one calm, connected workspace.</p><div className="login-features"><span><Building2 size={14} /> Departments</span><span><CalendarCheck size={14} /> Programs</span><span><ShieldCheck size={14} /> Secure access</span></div></div><div className="login-art-footer">DMS Version 1 · Built for focused church teams</div></section><section className="login-panel"><LoginForm nextPath={next} /></section></main>;
}
