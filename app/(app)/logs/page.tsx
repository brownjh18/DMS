import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, formatDateTime } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity logs" };

const PAGE_SIZE = 25;

function entityLink(entityType: string, entityId: string) {
  if (entityType === "Department") return `/departments/${entityId}`;
  if (entityType === "Program") return `/programs/${entityId}`;
  if (entityType === "User") return "/users";
  return null;
}

export default async function LogsPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string; entity?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  const q = (params.q || "").trim();
  const entity = (params.entity || "").trim();
  const requestedPage = Number.parseInt(params.page || "1", 10);
  const pageNumber = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const where: Prisma.AuditLogWhereInput = {
    ...(entity ? { entityType: entity } : {}),
    ...(q
      ? {
          OR: [
            { action: { contains: q, mode: "insensitive" } },
            { entityType: { contains: q, mode: "insensitive" } },
            { entityId: { contains: q, mode: "insensitive" } },
            { actor: { is: { name: { contains: q, mode: "insensitive" } } } },
            { actor: { is: { email: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  const [total, logs, entityTypes] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (pageNumber - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.auditLog.findMany({ select: { entityType: true }, distinct: ["entityType"], orderBy: { entityType: "asc" } }),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(pageNumber, totalPages);
  const start = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const end = Math.min(currentPage * PAGE_SIZE, total);

  function pageHref(target: number) {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (entity) query.set("entity", entity);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `/logs?${text}` : "/logs";
  }

  return (
    <>
      <PageHeader
        eyebrow="Security & oversight"
        title="Activity logs"
        description="Every administrative and operational action recorded across accounts, departments, programs, registry, registration, and bridge devices."
      />

      <section className="card" style={{ marginBottom: 20 }}>
        <div className="card-body">
          <form className="filters-bar" method="get" action="/logs">
            <div className="search-box">
              <input name="q" defaultValue={q} placeholder="Search action, entity, or actor name / email" aria-label="Search activity logs" />
            </div>
            <select className="select-compact" name="entity" defaultValue={entity} aria-label="Filter by entity type">
              <option value="">All entity types</option>
              {entityTypes.map((row) => <option value={row.entityType} key={row.entityType}>{row.entityType}</option>)}
            </select>
            <button className="button button-primary" type="submit">Filter</button>
            {(q || entity) && <Link className="button button-secondary" href="/logs">Clear</Link>}
          </form>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2>Recorded activity</h2>
            <p>{total ? `Showing ${start}–${end} of ${total} log ${total === 1 ? "entry" : "entries"}` : "No log entries match the current filters"}</p>
          </div>
        </div>
        {logs.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Details</th></tr></thead>
              <tbody>
                {logs.map((log) => {
                  const href = entityLink(log.entityType, log.entityId);
                  return (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{formatDateTime(log.createdAt)}</td>
                      <td>
                        {log.actor ? (
                          <div className="cell-title">
                            <span className="avatar">{log.actor.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                            <span><strong>{log.actor.name}</strong><small>{log.actor.email}</small></span>
                          </div>
                        ) : <span className="muted-cell">Deleted account</span>}
                      </td>
                      <td><span className="badge log-action">{log.action.replaceAll("_", " ")}</span></td>
                      <td>
                        <strong>{log.entityType}</strong>
                        <div className="item-content">
                          {href ? <Link className="text-link" href={href}>{log.entityId.slice(0, 8)}…</Link> : <small>{log.entityId.slice(0, 8)}…</small>}
                        </div>
                      </td>
                      <td>{log.metadata ? <code className="log-meta">{JSON.stringify(log.metadata)}</code> : <span className="muted-cell">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <h3>No activity logs found</h3>
            <p>Try a different search term or clear the filters to see all recorded activity.</p>
          </div>
        )}
        {totalPages > 1 && (
          <div className="pagination">
            {currentPage > 1 ? <Link className="button button-secondary button-small" href={pageHref(currentPage - 1)}>Previous</Link> : <span className="button button-secondary button-small disabled-link">Previous</span>}
            <span className="pagination-info">Page {currentPage} of {totalPages}</span>
            {currentPage < totalPages ? <Link className="button button-secondary button-small" href={pageHref(currentPage + 1)}>Next</Link> : <span className="button button-secondary button-small disabled-link">Next</span>}
          </div>
        )}
      </section>
    </>
  );
}
