"use client";

import CustomerHeader from "@/components/CustomerHeader";
import EmptyState from "@/components/EmptyState";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="site-shell">
      <CustomerHeader backToMenu />
      <main id="main-content" className="narrow-page">
        <EmptyState
          icon="alertTriangle"
          title="Something went wrong"
          description="An unexpected error occurred. Please try again."
          action={
            <button type="button" className="btn btn-primary" onClick={reset}>
              Try Again
            </button>
          }
        />
      </main>
    </div>
  );
}
