import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const STATUSES = [
  { value: "new", label: "New", icon: "🔔", hint: "Order received" },
  { value: "accepted", label: "Accepted", icon: "👍", hint: "Kitchen has confirmed it" },
  { value: "preparing", label: "Preparing", icon: "🍳", hint: "Being cooked now" },
  { value: "ready", label: "Ready", icon: "🛎️", hint: "Ready to serve" },
  { value: "completed", label: "Completed", icon: "✅", hint: "Served to the customer" },
  { value: "cancelled", label: "Cancelled", icon: "✖️", hint: "Order will not be made" },
];

export default function StatusPicker({ value, title, disabled, onChange }) {
  const [open, setOpen] = useState(false);
  const current = STATUSES.find((status) => status.value === value) || STATUSES[0];

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={`status-select status-${value}`}
        disabled={disabled}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span>{current.icon} {current.label}</span>
        {!disabled && <span aria-hidden="true">▾</span>}
      </button>

      {open && createPortal(
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={`Change status for ${title}`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="sheet-head">
              <div>
                <small>Update status</small>
                <h3>{title}</h3>
              </div>
              <button type="button" className="sheet-close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            </header>
            {STATUSES.map((status) => (
              <button
                type="button"
                key={status.value}
                autoFocus={status.value === value}
                className={`sheet-option${status.value === value ? " is-current" : ""}`}
                onClick={() => {
                  setOpen(false);
                  if (status.value !== value) onChange(status.value);
                }}
              >
                <span className="sheet-icon">{status.icon}</span>
                <span className="sheet-text">
                  <strong>{status.label}</strong>
                  <small>{status.hint}</small>
                </span>
                {status.value === value && <span aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
