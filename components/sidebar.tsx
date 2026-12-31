"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BookUser, Building2, CalendarDays, FileDown, LayoutDashboard, Menu, MonitorPlay, ScrollText, Users, X, Church } from "lucide-react";

export function Sidebar({ isAdmin, canManageDepartments }: { isAdmin: boolean; canManageDepartments: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/programs", label: "Programs", icon: CalendarDays },
    { href: "/departments", label: "Departments", icon: Building2 },
    { href: "/registry", label: "Church Registry", icon: BookUser },
    ...(canManageDepartments ? [{ href: "/users", label: "Accounts", icon: Users }] : []),
    ...(isAdmin ? [
      { href: "/reports", label: "Reports", icon: FileDown },
      { href: "/freeshow", label: "FreeShow", icon: MonitorPlay },
      { href: "/logs", label: "Activity Logs", icon: ScrollText },
    ] : []),
  ];
  return <>
    <button className="mobile-menu-button" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu /></button>
    {open && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
    <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><Church size={22} /></div><div><strong>DMS</strong><span>Church operations</span></div><button className="sidebar-close" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={19} /></button></div>
      <nav className="nav-list" aria-label="Main navigation">{items.map((item) => { const active = pathname === item.href || pathname.startsWith(`${item.href}/`); const Icon = item.icon; return <Link key={item.href} href={item.href} className={active ? "nav-link active" : "nav-link"} onClick={() => setOpen(false)}><Icon size={19} /><span>{item.label}</span>{active && <span className="nav-active-bar" />}</Link>; })}</nav>
      <div className="sidebar-footer"><span className="version-pill">VERSION 1</span><p>One church. One plan.<br />One clear view.</p></div>
    </aside>
  </>;
}
