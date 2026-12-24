"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ApiEnvelope, Order } from "@/types";
import api, { getApiErrorMessage } from "@/lib/api";
import { useCart } from "@/context/CartContext";
import { LIMITS, STORAGE_KEYS } from "@/lib/constants";
import { resolveCategoryDisplay } from "@/lib/category";
import { formatCurrency, formatMoney, thumb } from "@/lib/format";
import { writeStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import CustomerHeader from "./CustomerHeader";
import DietaryDot from "./DietaryDot";
import EmptyState from "./EmptyState";
import Icon from "./Icon";
import QuantityStepper from "./QuantityStepper";

export default function OrderCheckoutView() {
  const router = useRouter();
  const tableInputRef = useRef<HTMLInputElement>(null);
  const {
    cartItems,
    totalItems,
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
  const [cookingNote, setCookingNote] = useState("");
  const [brokenImages, setBrokenImages] = useState<Set<string>>(() => new Set());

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

      <main id="main-content" className="narrow-page checkout-page">
        <div className="page-heading">
          <span className="eyebrow">Checkout</span>
          <h1>Your Order</h1>
          <p className="page-heading-sub">Review items and confirm table</p>
        </div>

        <section className="card">
          <div className="card-head-inline">
            <Icon name="table" size={17} />
            <h2>Table Information</h2>
          </div>

          {tableNumber.trim() !== "" && (
            <div className="qr-selected-pill">
              <Icon name="checkCircle" size={15} /> Table {tableNumber.trim()} Selected (QR Scanned)
            </div>
          )}

          <p className="card-sub">
            Table number automatically selected from QR.
          </p>

          <div className="table-input-box">
            <div className="table-input-field">
              <label htmlFor="checkout-table">Table Number</label>
              <input
                ref={tableInputRef}
                id="checkout-table"
                className="table-input-raw tabular"
                type="number"
                min={LIMITS.MIN_TABLE_NUMBER}
                max={LIMITS.MAX_TABLE_NUMBER}
                placeholder="Optional — e.g. 8"
                aria-describedby="checkout-table-hint"
                value={tableNumber}
                onChange={(event) => setTableNumber(event.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => tableInputRef.current?.focus()}
            >
              Change Table
            </button>
          </div>

          <span id="checkout-table-hint" className="field-hint">
            You can place an order without a table number too.
          </span>
        </section>

        <section className="card">
          <div className="card-head-inline">
            <h2>Selected Items</h2>
            {totalItems > 0 && (
              <span className="card-count-muted tabular">
                • {totalItems} {totalItems === 1 ? "item" : "items"}
              </span>
            )}
          </div>

          {cartItems.length === 0 ? (
            <EmptyState
              icon="shoppingCart"
              title="Your cart is empty"
              description="Add something tasty from the menu to place your order."
              action={
                <Link href="/menu" className="btn btn-primary btn-sm">
                  Browse Menu
                </Link>
              }
            />
          ) : (
            <div className="cart-list">
              {cartItems.map((item) => {
                const safeImg = brokenImages.has(item._id)
                  ? ""
                  : thumb(item.image, 120);
                const diet = resolveCategoryDisplay(item.category, item.name).dietaryType;
                return (
                  <div key={item._id} className="cart-row">
                    <div className="cart-row-left">
                      <div className="cart-thumb">
                        {safeImg ? (
                          <img
                            src={safeImg}
                            alt={item.name}
                            onError={() =>
                              setBrokenImages((current) => {
                                const next = new Set(current);
                                next.add(item._id);
                                return next;
                              })
                            }
                          />
                        ) : (
                          <Icon name="utensils" size={20} />
                        )}
                        <DietaryDot type={diet} className="thumb-diet-dot" />
                      </div>

                      <div className="cart-row-info">
                        <strong>{item.name}</strong>
                        <span className="tabular">
                          {formatMoney(item.price)} each
                        </span>
                      </div>
                    </div>

                    <div className="cart-row-actions">
                      <QuantityStepper
                        name={item.name}
                        quantity={item.quantity}
                        onDecrease={() => decreaseItem(item)}
                        onIncrease={() => addItem(item)}
                      />
                      <strong className="cart-row-total tabular">
                        {formatMoney(item.price * item.quantity)}
                      </strong>
                      <button
                        type="button"
                        className="cart-remove-btn"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => removeItem(item._id)}
                      >
                        <Icon name="x" size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {cartItems.length > 0 && (
          <>
            <section className="card">
              <h2>Bill Summary</h2>
              <div className="bill-summary-lines">
                <p>
                  <span>Item Total</span>
                  <span className="tabular">{formatMoney(totalAmount)}</span>
                </p>
                <p>
                  <span>GST</span>
                  <span className="summary-muted">Calculated at billing</span>
                </p>
              </div>
              <div className="cart-total-row">
                <span>To Pay</span>
                <strong className="tabular">{formatCurrency(totalAmount)}</strong>
              </div>
            </section>

            <section className="card cooking-note-card">
              <Icon name="fileText" size={17} />
              <input
                type="text"
                className="cooking-note-input"
                aria-label="Cooking instructions"
                placeholder="Add cooking instructions / note..."
                value={cookingNote}
                onChange={(event) => setCookingNote(event.target.value)}
              />
            </section>
          </>
        )}

        {error && (
          <div className="stack-gap-sm">
            <AlertBanner message={error} onDismiss={() => setError("")} />
          </div>
        )}
      </main>

      {cartItems.length > 0 && (
        <div className="sticky-bottom-bar">
          <button
            type="button"
            className="btn btn-primary btn-block sticky-place-btn tabular"
            disabled={placing}
            onClick={() => void placeOrder()}
          >
            <span className="sticky-place-main">
              {placing
                ? "Placing Order..."
                : (
                  <>
                    Place Order • {formatCurrency(totalAmount)} <Icon name="arrowRight" size={16} />
                  </>
                )}
            </span>
            <small>Order directly sent to kitchen</small>
          </button>
        </div>
      )}
    </div>
  );
}
