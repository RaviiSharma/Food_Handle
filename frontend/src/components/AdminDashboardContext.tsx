"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import type { ApiEnvelope, MenuItem, Order } from "@/types";
import api, { getApiErrorMessage, isAuthError } from "@/lib/api";
import { STORAGE_KEYS } from "@/lib/constants";
import { extractList } from "@/lib/format";
import { removeStorage } from "@/lib/storage";
import AdminShell from "./AdminShell";
import AlertBanner from "./AlertBanner";
import LoadingState from "./LoadingState";

interface AdminDashboardContextValue {
  items: MenuItem[];
  setItems: React.Dispatch<React.SetStateAction<MenuItem[]>>;
  orders: Order[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  setError: (message: string) => void;
  setRightAction: (node: React.ReactNode | null) => void;
  refresh: () => Promise<void>;
  handleAuthFailure: (error: unknown) => boolean;
}

const AdminDashboardContext = createContext<AdminDashboardContextValue | null>(null);

export function AdminDashboardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const [items, setItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rightAction, setRightAction] = useState<React.ReactNode | null>(null);

  const handleAuthFailure = useCallback((requestError: unknown): boolean => {
    if (isAuthError(requestError)) {
      removeStorage(STORAGE_KEYS.ADMIN_TOKEN);
      removeStorage(STORAGE_KEYS.ADMIN_USER);
      routerRef.current.replace("/admin/login");
      return true;
    }
    return false;
  }, []);

  const loadMenu = useCallback(async () => {
    try {
      const response = await api.get<MenuItem[] | ApiEnvelope<MenuItem[]>>("/menu/admin/all");
      setItems(extractList(response.data));
      return true;
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return false;
      throw requestError;
    }
  }, [handleAuthFailure]);

  const loadOrders = useCallback(async () => {
    try {
      const response = await api.get<Order[] | ApiEnvelope<Order[]>>("/orders");
      setOrders(extractList(response.data));
      return true;
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return false;
      throw requestError;
    }
  }, [handleAuthFailure]);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      await Promise.all([loadMenu(), loadOrders()]);
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          "Unable to load dashboard data. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [loadMenu, loadOrders]);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void loadOrders().catch(() => {
          // Silent background refresh failure
        });
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [refresh, loadOrders]);

  const newOrdersCount = useMemo(
    () => orders.filter((order) => order.status === "new").length,
    [orders],
  );

  const value = useMemo<AdminDashboardContextValue>(
    () => ({
      items,
      setItems,
      orders,
      setOrders,
      setError,
      setRightAction,
      refresh,
      handleAuthFailure,
    }),
    [items, orders, refresh, handleAuthFailure],
  );

  if (loading) {
    return <LoadingState fullPage title="Loading dashboard..." description="Please wait." />;
  }

  return (
    <AdminDashboardContext.Provider value={value}>
      <AdminShell
        newOrdersCount={newOrdersCount}
        rightAction={rightAction}
        onRefresh={() => void refresh()}
      >
        {error && <AlertBanner message={error} onDismiss={() => setError("")} />}
        {children}
      </AdminShell>
    </AdminDashboardContext.Provider>
  );
}

export function useAdminDashboard(): AdminDashboardContextValue {
  const context = useContext(AdminDashboardContext);
  if (!context) {
    throw new Error("useAdminDashboard must be used inside AdminDashboardProvider");
  }
  return context;
}
