"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ApiEnvelope, Order } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { LIMITS, STORAGE_KEYS } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import { writeStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import CustomerHeader from "./CustomerHeader";
import EmptyState from "./EmptyState";
import QuantityStepper from "./QuantityStepper";

export default function OrderCheckoutView() {
  const router = useRouter();
  const {
    cartItems,
    totalAmount,
    tableNumber,
    setTableNumber,
    addItem,
    decreaseItem,
    removeItem,
    clearCart,
  } = useCart();

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  async function placeOrder() {
    setError("");
    if (cartItems.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    let parsedTable: number | null = null;
    if (tableNumber.trim() !== "") {
      const value = Number(tableNumber);
      if (
        !Number.isInteger(value) ||
        value < LIMITS.MIN_TABLE_NUMBER ||
        value > LIMITS.MAX_TABLE_NUMBER
      ) {
        setError(
          `Table number must be between ${LIMITS.MIN_TABLE_NUMBER} and ${LIMITS.MAX_TABLE_NUMBER}.`,
        );
        return;
      }
      parsedTable = value;
    }

    try {
      setPlacing(true);
      const response = await api.post<ApiEnvelope<Order>>("/orders", {
        tableNumber: parsedTable,
        items: cartItems.map((item) => ({
          menuItem: item._id,
          quantity: item.quantity,
        })),
      });

      if (response.data?.trackingToken) {
        writeStorage(STORAGE_KEYS.TRACKING_TOKEN, response.data.trackingToken);
      }

      clearCart();
      router.push("/order-status");
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          "Unable to place order. Please try again.",
        ),
      );
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="site-shell">
      <CustomerHeader backToMenu />

      <main id="main-content" className="narrow-page">
        <div className="page-heading">
          <span className="eyebrow">Checkout</span>
          <h1>Your Order</h1>
        </div>

        <section className="card">
          <h2>Table Information</h2>
          <p className="card-sub">
            Scanned from QR? Your table number is already selected.
          </p>
          <div className="field">
            <label htmlFor="checkout-table">Table Number</label>
            <input
              id="checkout-table"
              className="input tabular"
              type="number"
              min={LIMITS.MIN_TABLE_NUMBER}
              max={LIMITS.MAX_TABLE_NUMBER}
              placeholder="Optional — e.g. 8"
              aria-describedby="checkout-table-hint"
              value={tableNumber}
              onChange={(event) => setTableNumber(event.target.value)}
            />
            <span id="checkout-table-hint" className="field-hint">
              You can place an order without a table number too.
            </span>
          </div>
        </section>

        <section className="card">
          <h2>Selected Items</h2>

          {cartItems.length === 0 ? (
            <EmptyState
              icon="🛒"
              title="Your cart is empty"
              description="Add something tasty from the menu to place your order."
              action={
                <Link href="/menu" className="btn btn-primary">
                  Browse Menu
                </Link>
              }
            />
          ) : (
            <>
              {cartItems.map((item) => (
                <div key={item._id} className="cart-row">
                  <div className="cart-row-info">
                    <strong>{item.name}</strong>
                    <span className="tabular">
                      {formatCurrency(item.price)} each
                    </span>
                  </div>

                  <div className="cart-row-actions">
                    <QuantityStepper
                      name={item.name}
                      quantity={item.quantity}
                      onDecrease={() => decreaseItem(item)}
                      onIncrease={() => addItem(item)}
                    />
                    <strong className="cart-row-total tabular">
                      {formatCurrency(item.price * item.quantity)}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-danger btn-icon"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item._id)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}

              <div className="cart-total-row">
                <span>Total</span>
                <strong className="tabular">{formatCurrency(totalAmount)}</strong>
              </div>
            </>
          )}
        </section>

        {error && (
          <div style={{ marginBlockEnd: 16 }}>
            <AlertBanner message={error} onDismiss={() => setError("")} />
          </div>
        )}

        {cartItems.length > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block tabular"
            disabled={placing}
            onClick={() => void placeOrder()}
          >
            {placing
              ? "Placing Order..."
              : `Place Order • ${formatCurrency(totalAmount)}`}
          </button>
        )}
      </main>
    </div>
  );
}
