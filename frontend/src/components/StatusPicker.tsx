"use client";

import { useEffect, useId, useRef } from "react";
import type { OrderStatus } from "@/types";
import { STATUS_META } from "@/lib/constants";
import Icon from "./Icon";

interface StatusPickerProps {
  value: OrderStatus;
  title: string;
  disabled?: boolean;
  onChange: (nextStatus: OrderStatus) => void;
}

function isClickOutsideDialog(event: React.MouseEvent<HTMLDialogElement>, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

export default function StatusPicker({
  value,
  title,
  disabled = false,
  onChange,
}: StatusPickerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const headingId = useId();
  const current = STATUS_META.find((item) => item.value === value) ?? STATUS_META[0];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = "";
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, []);

  function openDialog() {
    const dialog = dialogRef.current;
    if (!dialog || disabled) return;
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  function handleSelect(nextStatus: OrderStatus) {
    closeDialog();
    if (nextStatus !== value) {
      onChange(nextStatus);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`status-btn status-${value}`}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={`Change status for ${title}: currently ${current.label}`}
        onClick={openDialog}
      >
        <span>
          <Icon name={current.icon} size={15} /> {current.label}
        </span>
        {!disabled && <Icon name="chevronDown" size={14} />}
      </button>

      <dialog
        ref={dialogRef}
        className="app-dialog is-sheet"
        aria-labelledby={headingId}
        {...({ closedby: "any" } as Record<string, string>)}
        onPointerDown={(event) => {
          const dialog = dialogRef.current;
          if (!dialog) return;
          pressedOutsideRef.current = isClickOutsideDialog(
            event as unknown as React.MouseEvent<HTMLDialogElement>,
            dialog,
          );
        }}
        onPointerUp={(event) => {
          const dialog = dialogRef.current;
          if (!dialog) return;
          if (
            pressedOutsideRef.current &&
            isClickOutsideDialog(
              event as unknown as React.MouseEvent<HTMLDialogElement>,
              dialog,
            )
          ) {
            closeDialog();
          }
          pressedOutsideRef.current = false;
        }}
      >
        <div className="dialog-inner">
          <div className="dialog-head">
            <div>
              <span className="eyebrow">Update status</span>
              <h2 id={headingId}>{title}</h2>
            </div>
            <button
              type="button"
              className="dialog-close"
              aria-label="Close status picker"
              onClick={closeDialog}
            >
              <Icon name="x" size={17} />
            </button>
          </div>

          {STATUS_META.map((status) => (
            <button
              type="button"
              key={status.value}
              autoFocus={status.value === value}
              className={`dialog-option${status.value === value ? " is-current" : ""}`}
              onClick={() => handleSelect(status.value)}
            >
              <span className="dialog-option-icon">
                <Icon name={status.icon} size={18} />
              </span>
              <span className="dialog-option-text">
                <strong>{status.label}</strong>
                <small>{status.hint}</small>
              </span>
              {status.value === value && <Icon name="check" size={16} />}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
