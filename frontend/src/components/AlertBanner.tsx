interface AlertBannerProps {
  message: string;
  variant?: "error" | "warning";
  onDismiss?: () => void;
}

export default function AlertBanner({
  message,
  variant = "error",
  onDismiss,
}: AlertBannerProps) {
  if (!message) return null;

  return (
    <div
      className={`alert${variant === "warning" ? " alert-warning" : ""}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <span aria-hidden="true">{variant === "error" ? "⚠️" : "ℹ️"}</span>
      <p className="alert-body">{message}</p>
      {onDismiss && (
        <button
          type="button"
          className="alert-close"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          ×
        </button>
      )}
    </div>
  );
}
