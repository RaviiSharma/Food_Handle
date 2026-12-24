"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ApiEnvelope, TrackedOrder } from "@/types";
import api, { getApiErrorStatus } from "@/lib/api";
import {
  RESTAURANT,
  STATUS_META,
  STORAGE_KEYS,
  TRACKING_STEPS,
} from "@/lib/constants";
import { capitalize, formatDateTimeIST, tableLabel } from "@/lib/format";
import { readStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import CustomerHeader from "./CustomerHeader";
import Icon from "./Icon";
import LoadingState from "./LoadingState";

export default function OrderStatusView() {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const trackingToken = readStorage(STORAGE_KEYS.TRACKING_TOKEN);
    let active = true;
    let stopPolling = !trackingToken;
    let timeoutId: number | undefined;

    async function checkStatus() {
      try {
        const response = await api.get<ApiEnvelope<TrackedOrder>>("/orders/track", {
          headers: {
            "X-Order-Tracking-Token": trackingToken ?? "",
          },
          timeout: 10_000,
        });

        const tracked = response.data?.data;
        if (!tracked || typeof tracked.status !== "string") {
          throw new Error("Invalid order status response.");
        }

        if (active) {
          setOrder(tracked);
          setError("");
        }

        if (tracked.status === "completed" || tracked.status === "cancelled") {
          stopPolling = true;
        }
      } catch (requestError) {
        if (active) {
          if (getApiErrorStatus(requestError) === 404) {
            setOrder(null);
            setError(
              "We couldn't find this order. Please speak with restaurant staff.",
            );
            stopPolling = true;
          } else {
            setError("Couldn't refresh the order status. We'll keep trying.");
          }
        }
      } finally {
        if (active) {
          setLoading(false);
          if (!stopPolling) {
            timeoutId = window.setTimeout(() => void checkStatus(), 5000);
          }
        }
      }
    }

    if (trackingToken) {
      void checkStatus();
    } else {
      setError("There is no saved order to track on this device.");
      setLoading(false);
    }

    return () => {
      active = false;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  const currentStep = TRACKING_STEPS.findIndex(
    (step) => step.value === order?.status,
  );
  const isCancelled = order?.status === "cancelled";
  const isLive = Boolean(order && !["completed", "cancelled"].includes(order.status));
  const meta = STATUS_META.find((item) => item.value === order?.status);

  return (
    <div className="site-shell">
      <CustomerHeader active="status" backToMenu />

      <main id="main-content" className="narrow-page">
        <div className="page-heading">
          <span className="eyebrow">Order tracking</span>
          <h1>Your Order Status</h1>
          {isLive && (
            <p className="live-indicator">
              <span className="live-dot" aria-hidden="true" /> Live Updates
            </p>
          )}
        </div>

        {loading && !order && (
          <section className="card">
            <LoadingState title="Loading your order status..." />
          </section>
        )}

        {error && !order && !loading && (
          <section className="card status-card">
            <p className="card-sub">{error}</p>
            <Link href="/menu" className="btn btn-primary btn-sm">
              Back to Menu
            </Link>
          </section>
        )}

        {order && (
          <>
            <section className="card status-card">
              <div className="status-card-top">
                <div>
                  <span className="status-card-label">Current status</span>
                  <h2 className={`status-card-title${isCancelled ? " is-cancelled" : ""}`}>
                    <span role="status" aria-live="polite">
                      {meta && <Icon name={meta.icon} size={18} />}{" "}
                      {capitalize(order.status)}
                    </span>
                  </h2>
                  {meta?.hint && <p className="status-hint-sub">{meta.hint}</p>}
                </div>

                {order.tableNumber && (
                  <span className="status-table-pill">
                    {tableLabel(order.tableNumber)}
                  </span>
                )}
              </div>

              <p className="status-desc">
                {meta?.customerMessage ?? "Your order status has been updated."}
              </p>

              {!isCancelled ? (
                <ol className="status-steps" aria-label="Order progress">
                  {TRACKING_STEPS.map((step, index) => (
                    <li
                      key={step.value}
                      className={index <= currentStep ? "is-complete" : ""}
                      aria-current={index === currentStep ? "step" : undefined}
                    >
                      <span className="status-dot" aria-hidden="true">
                        <Icon name="check" size={13} />
                      </span>
                      <span>{step.label}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="stack-gap-sm">
                  <AlertBanner
                    variant="warning"
                    message="Please speak with restaurant staff if you need help."
                  />
                </div>
              )}

              {error && (
                <div className="stack-gap-sm">
                  <AlertBanner variant="warning" message={error} />
                </div>
              )}

              {isLive && (
                <p className="status-refresh-note">
                  <Icon name="refresh" size={14} /> Checks automatically every 5 seconds
                </p>
              )}
            </section>

            <section className="card order-details-card">
              <h2>Order Details</h2>
              <div className="detail-row">
                <span>Dining Table</span>
                <strong>{tableLabel(order.tableNumber)}</strong>
              </div>
              {order.createdAt && (
                <div className="detail-row">
                  <span>Placed On</span>
                  <span className="tabular">{formatDateTimeIST(order.createdAt)}</span>
                </div>
              )}
              <div className="detail-row detail-row-last">
                <span>Status</span>
                <span className={`badge badge-status-${order.status}`}>
                  {capitalize(order.status)}
                </span>
              </div>
            </section>

            <Link href="/menu" className="btn btn-primary btn-block btn-lg">
              <Icon name="utensils" size={17} /> Order More Food
            </Link>

            <p className="tracking-footer-note">
              {order.tableNumber ? `Table ${order.tableNumber} • ` : ""}
              {RESTAURANT.name} • Phone: {RESTAURANT.phone}
            </p>
          </>
        )}
      </main>
    </div>
  );
}
