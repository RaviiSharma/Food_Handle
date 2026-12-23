import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import api from "../api.js";

const TRACKING_TOKEN_KEY =
  "foodCenterOrderTrackingToken";

const ORDER_STEPS = [
  { value: "new", label: "New" },
  { value: "accepted", label: "Accepted" },
  { value: "preparing", label: "Preparing" },
  { value: "ready", label: "Ready" },
  { value: "completed", label: "Completed" },
];

const STATUS_MESSAGES = {
  new: "Your order has been received.",
  accepted: "The restaurant has accepted your order.",
  preparing: "Your food is being prepared.",
  ready: "Your order is ready.",
  completed: "Your order is complete.",
  cancelled: "Your order was cancelled.",
};

export default function OrderStatusPage() {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const trackingToken = localStorage.getItem(
      TRACKING_TOKEN_KEY,
    );

    let active = true;
    let stopPolling = !trackingToken;
    let timeoutId;

    async function checkOrderStatus() {
      try {
        const response = await api.get("/orders/track", {
          headers: {
            "X-Order-Tracking-Token": trackingToken,
          },
          timeout: 10000,
        });

        const trackedOrder = response.data?.data;

        if (
          !trackedOrder ||
          typeof trackedOrder.status !== "string"
        ) {
          throw new Error("Invalid order status response.");
        }

        if (active) {
          setOrder(trackedOrder);
          setError("");
        }

        if (
          trackedOrder.status === "completed" ||
          trackedOrder.status === "cancelled"
        ) {
          stopPolling = true;
        }
      } catch (requestError) {
        if (active) {
          if (requestError.response?.status === 404) {
            setOrder(null);
            setError(
              "We couldn't find this order. Please speak with restaurant staff.",
            );
            stopPolling = true;
          } else {
            setError(
              "Couldn't refresh the order status. We'll keep trying.",
            );
          }
        }
      } finally {
        if (active) {
          setLoading(false);

          if (!stopPolling) {
            timeoutId = window.setTimeout(
              checkOrderStatus,
              5000,
            );
          }
        }
      }
    }

    if (trackingToken) {
      checkOrderStatus();
    } else {
      setError("There is no saved order to track on this device.");
      setLoading(false);
    }

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, []);

  const currentStep = ORDER_STEPS.findIndex(
    (step) => step.value === order?.status,
  );
  const isCancelled = order?.status === "cancelled";

  return (
    <div className="site">
      <header className="topbar">
        <Link to="/menu" className="brand">
          🍽️ Food Center
        </Link>

        <nav>
          <Link to="/menu">Menu</Link>
        </nav>
      </header>

      <main className="order-page">
        <div className="order-heading">
          <span className="eyebrow">Order tracking</span>
          <h1>Your Order Status</h1>
        </div>

        {loading && !order && (
          <section className="checkout-card order-status-card" role="status">
            <div className="loader" />
            <p>Loading your order status...</p>
          </section>
        )}

        {error && !order && (
          <section className="checkout-card order-status-card">
            <p className="order-status-message">{error}</p>
            <Link to="/menu" className="primary-btn">
              Back to Menu
            </Link>
          </section>
        )}

        {order && (
          <section className="checkout-card order-status-card">
            <div className="order-status-header">
              <div>
                <span className="order-status-label">
                  Current status
                </span>
                <h2
                  className={`order-status-title${isCancelled ? " is-cancelled" : ""}`}
                  role="status"
                  aria-live="polite"
                >
                  {order.status.charAt(0).toUpperCase() +
                    order.status.slice(1)}
                </h2>
              </div>

              {order.tableNumber && (
                <span className="order-table-badge">
                  Table {order.tableNumber}
                </span>
              )}
            </div>

            <p className="order-status-message">
              {STATUS_MESSAGES[order.status] ||
                "Your order status has been updated."}
            </p>

            {!isCancelled && (
              <ol className="order-status-steps">
                {ORDER_STEPS.map((step, index) => (
                  <li
                    className={
                      index <= currentStep
                        ? "is-complete"
                        : ""
                    }
                    key={step.value}
                  >
                    <span className="order-status-dot" />
                    <span>{step.label}</span>
                  </li>
                ))}
              </ol>
            )}

            {isCancelled && (
              <div className="order-cancelled-note">
                Please speak with restaurant staff if you need help.
              </div>
            )}

            {error && (
              <p className="order-status-warning" role="status">
                {error}
              </p>
            )}

            {!["completed", "cancelled"].includes(order.status) && (
              <p className="order-status-refresh">
                This page checks for updates automatically every 5 seconds.
              </p>
            )}

            <Link to="/menu" className="primary-btn">
              Order More Food
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}
