interface LoadingStateProps {
  title?: string;
  description?: string;
  fullPage?: boolean;
}

export default function LoadingState({
  title = "Loading...",
  description,
  fullPage = false,
}: LoadingStateProps) {
  return (
    <div
      className={`loading-state${fullPage ? " loading-state-full" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="spinner" aria-hidden="true" />
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}
