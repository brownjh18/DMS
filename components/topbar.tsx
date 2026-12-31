"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, KeyRound, LogOut } from "lucide-react";

const titles: Record<string, string> = { dashboard: "Dashboard", programs: "Service programs", departments: "Departments", users: "Accounts & access", freeshow: "FreeShow bridge", account: "My account" };

export function Topbar({ name, email, role }: { name: string; email: string; role: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const section = pathname.split("/")[1] || "dashboard";
  const logout = async () => {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login"); router.refresh();
  };
  return <header className="topbar"><div><span className="topbar-section">{titles[section] || "DMS"}</span><span className="topbar-separator">/</span><span className="topbar-context">Church workspace</span></div><div className="account-menu"><button className="account-trigger" onClick={() => setOpen(!open)} aria-expanded={open}><span className="avatar">{name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</span><span className="account-trigger-text"><strong>{name}</strong><small>{role.replaceAll("_", " ").toLowerCase()}</small></span><ChevronDown size={15} /></button>{open && <div className="account-dropdown"><div className="account-dropdown-header"><strong>{name}</strong><span>{email}</span></div><button onClick={() => router.push("/account/password")}><KeyRound size={16} />Change password</button><button onClick={logout} disabled={busy}><LogOut size={16} />{busy ? "Signing out…" : "Sign out"}</button></div>}</div></header>;
}
