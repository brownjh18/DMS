import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ReportsView } from "@/components/reports-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  await requireAdmin();
  const [departments, programs, users, contacts] = await Promise.all([
    db.department.count(),
    db.program.count(),
    db.user.count(),
    db.registryContact.count(),
  ]);
  return (
    <>
      <PageHeader
        eyebrow="Downloads & analytics"
        title="Reports"
        description="Download formatted PDF reports with analysis and Excel workbooks for departments, programs, accounts, and the church registry contact book."
      />
      <ReportsView counts={{ departments, programs, users, contacts }} />
    </>
  );
}
