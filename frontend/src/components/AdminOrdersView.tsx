"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { ApiEnvelope, Order, OrderStatus } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { ORDER_STATUSES } from "@/lib/constants";
import type { IconName } from "@/lib/iconNames";
import { capitalize, formatCurrency, formatDateTimeIST, tableLabel } from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";
import ConfirmDialog from "./ConfirmDialog";
import EmptyState from "./EmptyState";
import Icon from "./Icon";
import StatusPicker from "./StatusPicker";

export default function AdminOrdersView() {
  const { orders, setOrders, setError, setRightAction, handleAuthFailure } =
    useAdminDashboard();
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [pendingDelete, setPendingDelete] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Use default compact refresh button in topbar on Orders
  useEffect(() => {
    setRightAction(null);
  }, [setRightAction]);

  const filteredOrders = useMemo(() => {
    if (filter === "all") return orders;
    return orders.filter((order) => order.status === filter);
  }, [orders, filter]);

  const statusCounts = useMemo(() => {
    const map = new Map<OrderStatus, number>();
    for (const order of orders) {
      map.set(order.status, (map.get(order.status) ?? 0) + 1);
    }
    return map;
  }, [orders]);

  const kpiCards: { key: string; label: string; icon: IconName; value: number; dot?: boolean }[] = [
    { key: "total", label: "Total Orders", icon: "package", value: orders.length },
    { key: "new", label: "New Orders", icon: "bell", value: statusCounts.get("new") ?? 0, dot: true },
    { key: "preparing", label: "Preparing", icon: "timer", value: statusCounts.get("preparing") ?? 0 },
    { key: "completed", label: "Completed", icon: "checkCircle", value: statusCounts.get("completed") ?? 0 },
  ];

  async function updateStatus(orderId: string, status: OrderStatus) {
    try {
      setError("");
      const response = await api.patch<ApiEnvelope<Order> | Order>(
        `/orders/${orderId}/status`,
        { status },
      );
      const payload = response.data;
      const updated =
        payload && "data" in payload && payload.data
          ? payload.data
          : (payload as Order | undefined);

      setOrders((current) =>
        current.map((order) =>
          order._id === orderId
            ? updated && updated._id
              ? updated
              : { ...order, status }
            : order,
        ),
      );
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setError(getApiErrorMessage(requestError, "Unable to update order status."));
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      setDeleting(true);
      setError("");
      await api.delete(`/orders/${pendingDelete._id}`);
      setOrders((current) =>
        current.filter((order) => order._id !== pendingDelete._id),
      );
      setPendingDelete(null);
    } catch (requestError) {
      if (handleAuthFailure(requestError)) return;
      setError(getApiErrorMessage(requestError, "Unable to delete order."));
    } finally {
      setDeleting(false);
    }
  }

  const newCount = statusCounts.get("new") ?? 0;

  return (
    <>
      <section className="kpi-2x2" aria-label="Order summary">
        {kpiCards.map((stat) => (
          <article key={stat.key} className="kpi-mini" data-status={stat.key}>
            <span className="kpi-mini-label">
              <span className="kpi-mini-icon" aria-hidden="true">
                <Icon name={stat.icon} size={15} />
              </span>
              {stat.label}
            </span>
            <strong className="kpi-mini-val tabular">
              {stat.value}
              {stat.dot && stat.value > 0 && (
                <span className="kpi-live-dot" aria-hidden="true" />
              )}
            </strong>
          </article>
        ))}
      </section>

      <div className="section-head-compact">
        <div>
          <div className="title-with-pill">
            <h2>Customer Orders</h2>
            {newCount > 0 && (
              <span className="live-pill tabular">
                <span className="live-dot" aria-hidden="true" /> Live ({newCount})
              </span>
            )}
          </div>
          <p>Manage incoming restaurant orders.</p>
        </div>
      </div>

      <div className="filter-chips" role="group" aria-label="Filter orders by status">
        <button
          type="button"
          className={`chip${filter === "all" ? " is-active" : ""}`}
          aria-pressed={filter === "all"}
          onClick={() => setFilter("all")}
        >
          All
        </button>
        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            className={`chip${filter === status ? " is-active" : ""}`}
            aria-pressed={filter === status}
            onClick={() => setFilter(status)}
          >
            {capitalize(status)}{" "}
            <span className="chip-count tabular">
              ({statusCounts.get(status) ?? 0})
            </span>
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon="package"
          title="No orders found"
          description="Customer orders will appear here automatically."
        />
      ) : (
        <div className="orders-grid">
          {filteredOrders.map((order) => {
            const label = tableLabel(order.tableNumber);
            const itemSummary = order.items
              .map((item) => `${item.name} (×${item.quantity})`)
              .join(", ");

            return (
              <article
                key={order._id}
                className="order-card"
                data-status={order.status}
              >
                <div className="order-card-head">
                  <span className="order-table-title">{label}</span>
                  <div className="order-head-right">
                    <span className="order-time">
                      {formatDateTimeIST(order.createdAt)}
                    </span>
                    <span className={`badge badge-status-${order.status}`}>
                      {capitalize(order.status)}
                    </span>
                  </div>
                </div>

                <div className="order-body-compact">
                  <div className="order-summary-row">
                    <span className="order-items-line">{itemSummary}</span>
                    <strong className="tabular order-line-amount">
                      {formatCurrency(order.totalAmount)}
                    </strong>
                  </div>
                  <p className="order-total-line tabular">
                    Total: <strong>{formatCurrency(order.totalAmount)}</strong>
                  </p>
                </div>

                <div className="order-actions">
                  {order.invoiceId ? (
                    <Link
                      className="btn btn-primary btn-xs"
                      href={`/admin/invoice/${order.invoiceId}`}
                    >
                      View Bill
                    </Link>
                  ) : null}

                  <StatusPicker
                    value={order.status}
                    title={label}
                    disabled={Boolean(order.invoiceId)}
                    onChange={(status) => void updateStatus(order._id, status)}
                  />

                  {!order.invoiceId && (
                    <button
                      type="button"
                      className="btn btn-danger btn-xs"
                      onClick={() => setPendingDelete(order)}
                    >
                      Delete
                    </button>
                  )}

                  {!order.invoiceId && order.status === "completed" && (
                    <Link
                      className="btn btn-secondary btn-xs"
                      href={`/admin/bill/${order._id}`}
                    >
                      Generate GST Bill
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete order?"
        message={
          pendingDelete
            ? `Remove this order for ${tableLabel(pendingDelete.tableNumber)} (${formatCurrency(pendingDelete.totalAmount)})?`
            : ""
        }
        confirmLabel="Delete Order"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
