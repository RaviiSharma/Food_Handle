"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ApiEnvelope, Order, OrderStatus } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { ORDER_STATUSES, STATUS_META } from "@/lib/constants";
import { capitalize, formatCurrency, formatDateTimeIST, tableLabel } from "@/lib/format";
import { useAdminDashboard } from "./AdminDashboardContext";
import ConfirmDialog from "./ConfirmDialog";
import EmptyState from "./EmptyState";
import StatusPicker from "./StatusPicker";

export default function AdminOrdersView() {
  const { orders, setOrders, setError, handleAuthFailure } = useAdminDashboard();
  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [pendingDelete, setPendingDelete] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredOrders = useMemo(() => {
    if (filter === "all") return orders;
    return orders.filter((order) => order.status === filter);
  }, [orders, filter]);

  const statCards = useMemo(() => {
    const byStatus = new Map<OrderStatus, number>();
    for (const order of orders) {
      byStatus.set(order.status, (byStatus.get(order.status) ?? 0) + 1);
    }
    return [
      { key: "total", label: "Total Orders", icon: "📦", value: orders.length },
      ...STATUS_META.map((meta) => ({
        key: meta.value,
        label: meta.label,
        icon: meta.icon,
        value: byStatus.get(meta.value) ?? 0,
      })),
    ];
  }, [orders]);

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

  return (
    <>
      <section className="stats-grid" aria-label="Order summary">
        {statCards.map((stat) => (
          <article key={stat.key} className="stat-card" data-status={stat.key}>
            <span className="stat-icon" aria-hidden="true">{stat.icon}</span>
            <div>
              <small>{stat.label}</small>
              <strong className="tabular">{stat.value}</strong>
            </div>
          </article>
        ))}
      </section>

      <div className="toolbar">
        <div>
          <h2>Customer Orders</h2>
          <p>Manage incoming restaurant orders.</p>
        </div>

        <div className="filter-chips" role="group" aria-label="Filter orders by status">
          {(["all", ...ORDER_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={`chip${filter === status ? " is-active" : ""}`}
              aria-pressed={filter === status}
              onClick={() => setFilter(status)}
            >
              {capitalize(status)}
            </button>
          ))}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <EmptyState
          icon="📦"
          title="No orders found"
          description="Customer orders will appear here automatically."
        />
      ) : (
        <div className="orders-grid">
          {filteredOrders.map((order) => {
            const label = tableLabel(order.tableNumber);
            return (
              <article
                key={order._id}
                className="order-card"
                data-status={order.status}
              >
                <div className="order-card-head">
                  <span className="order-table-title">{label}</span>
                  <span className="order-time">
                    {formatDateTimeIST(order.createdAt)}
                  </span>
                </div>

                <div className="order-lines">
                  {order.items.map((item, idx) => (
                    <div className="order-line" key={`${item.name}-${idx}`}>
                      <div>
                        <strong>{item.name}</strong>
                        <small className="tabular">
                          {formatCurrency(item.price)} × {item.quantity}
                        </small>
                      </div>
                      <strong className="tabular">
                        {formatCurrency(item.price * item.quantity)}
                      </strong>
                    </div>
                  ))}
                </div>

                <div className="order-card-foot">
                  <div className="order-total-col">
                    <small>Total</small>
                    <strong className="tabular">
                      {formatCurrency(order.totalAmount)}
                    </strong>
                  </div>

                  <div className="order-actions">
                    {(order.invoiceId || order.status === "completed") && (
                      <Link
                        className="btn btn-primary btn-sm"
                        href={
                          order.invoiceId
                            ? `/admin/invoice/${order.invoiceId}`
                            : `/admin/bill/${order._id}`
                        }
                      >
                        {order.invoiceId ? "View Bill" : "Generate Bill"}
                      </Link>
                    )}

                    <StatusPicker
                      value={order.status}
                      title={label}
                      disabled={Boolean(order.invoiceId)}
                      onChange={(status) => void updateStatus(order._id, status)}
                    />

                    {!order.invoiceId && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setPendingDelete(order)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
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
