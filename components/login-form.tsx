"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole } from "lucide-react";

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to sign in");
      router.push(data.mustChangePassword ? "/account/password" : nextPath);
      router.refresh();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to sign in"); setBusy(false); }
  }

  return <form className="login-form" onSubmit={submit}><div className="login-form-header"><div className="eyebrow">Welcome back</div><h2>Sign in to DMS</h2><p>Use your individual church account to continue.</p></div>{error && <div className="form-error" role="alert">{error}</div>}<div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@church.org" /></div><div className="field"><label htmlFor="password">Password</label><div className="password-field"><input id="password" type={visible ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /><button className="icon-button" type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></div><button className="button button-primary login-submit full-width" disabled={busy}><LockKeyhole size={15} />{busy ? "Signing in…" : "Sign in"}{!busy && <ArrowRight size={16} />}</button><p className="login-help">Access is managed by your church administrator. <Link href="/register" className="text-link">Request an account</Link></p></form>;
}
