"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Clock3, UserPlus, X } from "lucide-react";
import { formatDateTime } from "@/components/ui";
import type { RegistrationRequestView } from "@/lib/types";

export function RegistrationRequests({ requests }: { requests: RegistrationRequestView[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function review(request: RegistrationRequestView, action: "APPROVE" | "REJECT") {
    let note: string | undefined;
    if (action === "APPROVE") {
      if (!window.confirm(`Approve ${request.name}'s registration request? An account will be created for ${request.email}.`)) return;
    } else {
      const reason = window.prompt(`Reject ${request.name}'s registration request? Optionally add a reason:`);
      if (reason === null) return;
      note = reason.trim() || undefined;
    }
    setBusyId(request.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/registration-requests/${request.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(note ? { note } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to review registration request");
      setMessage(action === "APPROVE"
        ? `${request.name}'s account was approved and created. They can now sign in with the password they chose.`
        : `${request.name}'s registration request was rejected.`);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to review registration request");
    } finally {
      setBusyId("");
    }
  }

  if (!requests.length && !message) return null;

  return (
    <section className="card" style={{ marginBottom: 20 }}>
      <div className="card-header">
        <div>
          <h2>Registration requests <span className="badge badge-pending">{requests.length} pending</span></h2>
          <p>People who asked for an account - approve to create their account, or reject the request.</p>
        </div>
        <Clock3 size={18} />
      </div>
      {message && <div className="card-body" style={{ paddingBottom: 0 }}><div className="notice success"><Check size={16} />{message}</div></div>}
      {error && <div className="card-body" style={{ paddingBottom: 0 }}><div className="notice danger">{error}</div></div>}
      {requests.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Applicant</th><th>Contact</th><th>Requested department</th><th>Message</th><th>Requested</th><th>Actions</th></tr></thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id}>
                  <td><div className="cell-title"><span className="avatar">{request.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><span><strong>{request.name}</strong><small>{request.email}</small></span></div></td>
                  <td>{request.phone || <span className="muted-cell">Not provided</span>}</td>
                  <td>{request.requestedDepartment ? request.requestedDepartment.name : <span className="muted-cell">Any department</span>}</td>
                  <td style={{ maxWidth: 220 }}>{request.message || <span className="muted-cell">No message</span>}</td>
                  <td>{formatDateTime(request.createdAt)}</td>
                  <td>
                    <div className="table-actions">
                      <button className="button button-primary button-small" onClick={() => review(request, "APPROVE")} disabled={busyId === request.id}><UserPlus size={13} />{busyId === request.id ? "Working…" : "Approve"}</button>
                      <button className="button button-secondary button-small" onClick={() => review(request, "REJECT")} disabled={busyId === request.id}><X size={13} />Reject</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
