import Icon from "./Icon";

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
      <Icon name="alertTriangle" size={16} />
      <p className="alert-body">{message}</p>
      {onDismiss && (
        <button
          type="button"
          className="alert-close"
          onClick={onDismiss}
          aria-label="Dismiss message"
        >
          <Icon name="x" size={16} />
        </button>
      )}
    </div>
  );
}
