import Link from "next/link";
import CustomerHeader from "@/components/CustomerHeader";
import EmptyState from "@/components/EmptyState";

export default function NotFound() {
  return (
    <div className="site-shell">
      <CustomerHeader backToMenu />
      <main id="main-content" className="narrow-page">
        <EmptyState
          icon="utensils"
          title="Page not found"
          description="The page you are looking for does not exist or may have moved."
          action={
            <Link href="/menu" className="btn btn-primary">
              Browse Menu
            </Link>
          }
        />
      </main>
    </div>
  );
}
