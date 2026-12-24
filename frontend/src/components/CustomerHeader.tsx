"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants";
import { readStorage } from "@/lib/storage";
import BrandMark from "./BrandMark";
import Icon from "./Icon";

interface CustomerHeaderProps {
  active?: "menu" | "order" | "status";
  showTrackLink?: boolean;
  backToMenu?: boolean;
  showTabs?: boolean;
}

export default function CustomerHeader({
  active,
  showTrackLink = false,
  backToMenu = false,
  showTabs = false,
}: CustomerHeaderProps) {
  const [hasTrackingToken, setHasTrackingToken] = useState(false);

  useEffect(() => {
    if (showTrackLink || showTabs) {
      setHasTrackingToken(Boolean(readStorage(STORAGE_KEYS.TRACKING_TOKEN)));
    }
  }, [showTrackLink, showTabs]);

  return (
    <div className="customer-chrome">
      <header className="topbar">
        <BrandMark href="/menu" />
        <nav className="topbar-nav" aria-label="Primary">
          {backToMenu ? (
            <Link href="/menu" className="nav-back-link">
              <Icon name="arrowLeft" size={16} /> Back to Menu
            </Link>
          ) : (
            <>
              {!showTabs && (
                <Link
                  href="/menu"
                  className={`nav-link${active === "menu" ? " is-active" : ""}`}
                  aria-current={active === "menu" ? "page" : undefined}
                >
                  Menu
                </Link>
              )}
              {!showTabs && hasTrackingToken && (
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
                className={`btn btn-secondary btn-sm nav-order-btn${active === "order" ? " is-active" : ""}`}
                aria-current={active === "order" ? "page" : undefined}
              >
                <Icon name="receipt" size={16} />
                <span>My Order</span>
              </Link>
            </>
          )}
        </nav>
      </header>

      {showTabs && (
        <nav className="underline-tabs" aria-label="Customer sections">
          <Link
            href="/menu"
            className={`underline-tab${active === "menu" ? " is-active" : ""}`}
            aria-current={active === "menu" ? "page" : undefined}
          >
            Menu
          </Link>
          <Link
            href="/order-status"
            className={`underline-tab${active === "status" ? " is-active" : ""}`}
            aria-current={active === "status" ? "page" : undefined}
          >
            Track Order{hasTrackingToken ? " •" : ""}
          </Link>
        </nav>
      )}
    </div>
  );
}
