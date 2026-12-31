"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";

type PasswordKey = "currentPassword" | "newPassword" | "confirmPassword";

const hiddenPasswords: Record<PasswordKey, boolean> = {
  currentPassword: false,
  newPassword: false,
  confirmPassword: false,
};

function PasswordInput({
  id,
  label,
  value,
  autoComplete,
  minLength,
  help,
  visible,
  onToggle,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  autoComplete: string;
  minLength?: number;
  help?: string;
  visible: boolean;
  onToggle: () => void;
  onChange: (value: string) => void;
}) {
  const toggleLabel = `${visible ? "Hide" : "Show"} ${label.toLowerCase()}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-field">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          required
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          className="icon-button"
          type="button"
          onClick={onToggle}
          aria-label={toggleLabel}
          aria-pressed={visible}
          title={toggleLabel}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {help && <p className="field-help">{help}</p>}
    </div>
  );
}

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [visible, setVisible] = useState<Record<PasswordKey, boolean>>({ ...hiddenPasswords });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);

  function toggle(field: PasswordKey) {
    setVisible((current) => ({ ...current, [field]: !current[field] }));
  }

  function update(field: PasswordKey, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (form.newPassword !== form.confirmPassword) {
      setError("New passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to change password");
      setSuccess("Password changed. Your other sessions have been signed out.");
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setVisible({ ...hiddenPasswords });
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to change password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {forced && <div className="notice warning"><KeyRound size={16} />Choose a new password before continuing to DMS.</div>}
      {error && <div className="form-error" role="alert">{error}</div>}
      {success && <div className="form-success" role="status">{success}</div>}
      <div className="form-grid">
        <div className="span-2">
          <PasswordInput
            id="current-password"
            label="Current password"
            autoComplete="current-password"
            value={form.currentPassword}
            visible={visible.currentPassword}
            onToggle={() => toggle("currentPassword")}
            onChange={(value) => update("currentPassword", value)}
          />
        </div>
        <PasswordInput
          id="new-password"
          label="New password"
          autoComplete="new-password"
          minLength={10}
          help="At least 10 characters. Use a unique password."
          value={form.newPassword}
          visible={visible.newPassword}
          onToggle={() => toggle("newPassword")}
          onChange={(value) => update("newPassword", value)}
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          autoComplete="new-password"
          minLength={10}
          value={form.confirmPassword}
          visible={visible.confirmPassword}
          onToggle={() => toggle("confirmPassword")}
          onChange={(value) => update("confirmPassword", value)}
        />
      </div>
      <div className="form-actions">
        <button className="button button-primary" disabled={busy}><KeyRound size={14} />{busy ? "Updating…" : "Change password"}</button>
      </div>
    </form>
  );
}
