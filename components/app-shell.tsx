import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";

export function AppShell({ children, user, canManageDepartments }: { children: ReactNode; user: { name: string; email: string; role: string }; canManageDepartments: boolean }) {
  return <div className="app-frame"><Sidebar isAdmin={user.role === "CHURCH_ADMIN"} canManageDepartments={canManageDepartments} /><div className="app-main"><Topbar name={user.name} email={user.email} role={user.role} /><main className="app-content">{children}</main></div></div>;
}
