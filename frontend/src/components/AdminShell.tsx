"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RESTAURANT, STORAGE_KEYS } from "@/lib/constants";
import { removeStorage } from "@/lib/storage";

interface AdminShellProps {
  newOrdersCount?: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin/orders", label: "Orders", icon: "📦", badge: true },
  { href: "/admin/history", label: "Order History", icon: "📋", badge: false },
  { href: "/admin/menu", label: "Menu Management", icon: "🍔", badge: false },
  { href: "/admin/qr", label: "Table QR Codes", icon: "📱", badge: false },
] as const;

const TITLES: Record<string, string> = {
  "/admin/orders": "Orders",
  "/admin/history": "Order History",
  "/admin/menu": "Menu Management",
  "/admin/qr": "Table QR Codes",
};

export default function AdminShell({
  newOrdersCount = 0,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  function handleLogout() {
    removeStorage(STORAGE_KEYS.ADMIN_TOKEN);
    removeStorage(STORAGE_KEYS.ADMIN_USER);
    router.replace("/admin/login");
  }

  const pageTitle = TITLES[pathname] ?? "Admin Panel";

  return (
    <div className="admin-layout">
      <div
        className={`sidebar-overlay${sidebarOpen ? " is-open" : ""}`}
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
      />

      <aside
        className={`admin-sidebar${sidebarOpen ? " is-open" : ""}`}
        aria-label="Admin sidebar"
      >
        <div className="admin-brand">
          <span className="brand-mark" aria-hidden="true">
            🍽️
          </span>
          <div className="admin-brand-text">
            <strong>{RESTAURANT.name}</strong>
            <span>Admin Panel</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => setSidebarOpen(false)}
          >
            ×
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`admin-nav-item${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge && newOrdersCount > 0 && (
                  <b className="order-badge tabular" aria-label={`${newOrdersCount} new orders`}>
                    {newOrdersCount}
                  </b>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <Link href="/menu" className="admin-nav-item">
            <span aria-hidden="true">🏠</span>
            <span>View Menu</span>
          </Link>
          <button type="button" className="admin-nav-item" onClick={handleLogout}>
            <span aria-hidden="true">🚪</span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-title">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              ☰
            </button>
            <div>
              <h1>{pageTitle}</h1>
              <p className="hide-mobile">Manage your {RESTAURANT.name} restaurant</p>
            </div>
          </div>

          <div className="admin-topbar-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm hide-mobile"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </header>

        <main id="main-content" className="admin-content">
          {children}
        </main>
      </div>
    </div>
  );
}
