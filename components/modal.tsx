"use client";
import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

export function Modal({ open, onClose, title, description, children, wide = false }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><div className="modal-header"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20} /></button></div><div className="modal-body">{children}</div></section></div>;
}

export function SecretReveal({ value, onClose }: { value: string; onClose: () => void }) {
  return <Modal open title="One-time credential" description="Copy this now. For security, DMS cannot display it again." onClose={onClose}><div className="secret-box"><code>{value}</code><button className="button button-secondary" onClick={() => navigator.clipboard.writeText(value)}>Copy</button></div><p className="field-help">Share it through a secure channel. The user must replace it after signing in.</p><button className="button button-primary full-width" onClick={onClose}>I have saved it</button></Modal>;
}
