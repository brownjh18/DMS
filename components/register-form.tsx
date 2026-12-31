"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, UserPlus } from "lucide-react";

type DepartmentOption = { id: string; name: string };

export function RegisterForm({ departments }: { departments: DepartmentOption[] }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", departmentId: "", message: "", password: "", confirmPassword: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (form.password.length < 10) { setError("Use a password with at least 10 characters."); return; }
    if (form.password !== form.confirmPassword) { setError("The two passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          phone: form.phone || undefined,
          password: form.password,
          departmentId: form.departmentId || undefined,
          message: form.message || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to submit registration request");
      setDone(data.message || "Your registration request has been sent to the church administrator for verification.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to submit registration request");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="login-form">
        <div className="login-form-header">
          <div className="eyebrow">Request received</div>
          <h2>Awaiting administrator approval</h2>
          <p>{done}</p>
        </div>
        <div className="notice success"><CheckCircle2 size={16} />Your request has been sent for verification. You will be able to sign in once it is approved.</div>
        <Link className="button button-primary login-submit full-width" href="/login">Back to sign in<ArrowRight size={16} /></Link>
      </div>
    );
  }

  return (
    <form className="login-form" onSubmit={submit}>
      <div className="login-form-header">
        <div className="eyebrow">Join DMS</div>
        <h2>Request an account</h2>
        <p>Send your details to the church administrator. Your account is created only after the request is verified and approved.</p>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="field">
        <label htmlFor="register-name">Full name</label>
        <input id="register-name" required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Grace Namutebi" autoComplete="name" />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="register-email">Email address</label>
          <input id="register-email" type="email" required value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="you@church.org" autoComplete="email" />
        </div>
        <div className="field">
          <label htmlFor="register-phone">Phone <span className="optional">(optional)</span></label>
          <input id="register-phone" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+256 700 000000" autoComplete="tel" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="register-department">Department you want to serve in <span className="optional">(optional)</span></label>
        <select id="register-department" value={form.departmentId} onChange={(event) => update("departmentId", event.target.value)}>
          <option value="">No specific department yet</option>
          {departments.map((department) => <option value={department.id} key={department.id}>{department.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="register-password">Password</label>
        <div className="password-field">
          <input id="register-password" type={showPassword ? "text" : "password"} required minLength={10} value={form.password} onChange={(event) => update("password", event.target.value)} placeholder="At least 10 characters" autoComplete="new-password" />
          <button className="icon-button" type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="register-confirm">Confirm password</label>
        <div className="password-field">
          <input id="register-confirm" type={showConfirm ? "text" : "password"} required minLength={10} value={form.confirmPassword} onChange={(event) => update("confirmPassword", event.target.value)} placeholder="Repeat your password" autoComplete="new-password" />
          <button className="icon-button" type="button" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? "Hide password confirmation" : "Show password confirmation"}>{showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
      </div>
      <div className="field">
        <label htmlFor="register-message">Note for the administrator <span className="optional">(optional)</span></label>
        <textarea id="register-message" rows={2} value={form.message} onChange={(event) => update("message", event.target.value)} placeholder="Tell the administrator how you serve in the church" />
      </div>
      <button className="button button-primary login-submit full-width" disabled={busy}><UserPlus size={15} />{busy ? "Sending request…" : "Send request for approval"}{!busy && <ArrowRight size={16} />}</button>
      <p className="login-help">Already have an approved account? <Link href="/login" className="text-link">Sign in instead</Link></p>
    </form>
  );
}
