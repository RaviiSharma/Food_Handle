"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants";
import { readStorage } from "@/lib/storage";
import BrandMark from "./BrandMark";

interface CustomerHeaderProps {
  active?: "menu" | "order" | "status";
  showTrackLink?: boolean;
  backToMenu?: boolean;
}

export default function CustomerHeader({
  active,
  showTrackLink = false,
  backToMenu = false,
}: CustomerHeaderProps) {
  const [hasTrackingToken, setHasTrackingToken] = useState(false);

  useEffect(() => {
    if (showTrackLink) {
      setHasTrackingToken(Boolean(readStorage(STORAGE_KEYS.TRACKING_TOKEN)));
    }
  }, [showTrackLink]);

  return (
    <header className="topbar">
      <BrandMark href="/menu" />
      <nav className="topbar-nav" aria-label="Primary">
        {backToMenu ? (
          <Link href="/menu" className="nav-link">
            ← Back to Menu
          </Link>
        ) : (
          <>
            <Link
              href="/menu"
              className={`nav-link${active === "menu" ? " is-active" : ""}`}
              aria-current={active === "menu" ? "page" : undefined}
            >
              Menu
            </Link>
            {hasTrackingToken && (
              <Link
                href="/order-status"
                className={`nav-link${active === "status" ? " is-active" : ""}`}
                aria-current={active === "status" ? "page" : undefined}
              >
                Track Order
              </Link>
            )}
            <Link
              href="/order"
              className={`nav-link nav-link-cta${active === "order" ? " is-active" : ""}`}
              aria-current={active === "order" ? "page" : undefined}
            >
              My Order
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
