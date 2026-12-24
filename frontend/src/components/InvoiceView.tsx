"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ApiEnvelope, Invoice, Order, PaymentMethod, PaymentStatus } from "@/types";
import api, { getApiErrorMessage, isAuthError } from "@/lib/api";
import { LIMITS, RESTAURANT, STORAGE_KEYS } from "@/lib/constants";
import {
  formatDateTimeIST,
  formatMoney,
  formatTimeIST,
  splitGstAmount,
  tableLabel,
} from "@/lib/format";
import { readStorage, removeStorage, writeStorage } from "@/lib/storage";
import AlertBanner from "./AlertBanner";
import LoadingState from "./LoadingState";

interface InvoiceViewProps {
  orderId?: string;
  invoiceId?: string;
}

interface BillingForm {
  gstRate: string;
  gstin: string;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
}

export default function InvoiceView({ orderId, invoiceId }: InvoiceViewProps) {
  const router = useRouter();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState<BillingForm>({
    gstRate: "",
    gstin: "",
    paymentStatus: "unpaid",
    paymentMethod: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!invoiceId) {
      setForm((current) => ({
        ...current,
        gstRate: readStorage(STORAGE_KEYS.GST_RATE) ?? "",
        gstin: readStorage(STORAGE_KEYS.GSTIN) ?? "",
      }));
    }
  }, [invoiceId]);

  function fillFromInvoice(data: Invoice) {
    setInvoice(data);
    setForm({
      gstRate: data.gstRate ? String(data.gstRate) : "",
      gstin: data.gstin,
      paymentStatus: data.paymentStatus,
      paymentMethod: data.paymentMethod,
    });
  }

  function showError(requestError: unknown) {
    if (isAuthError(requestError)) {
      removeStorage(STORAGE_KEYS.ADMIN_TOKEN);
      removeStorage(STORAGE_KEYS.ADMIN_USER);
      router.replace("/admin/login");
      return;
    }
    setError(
      getApiErrorMessage(requestError, "Something went wrong. Please try again."),
    );
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    async function load() {
      try {
        if (invoiceId) {
          const response = await api.get<ApiEnvelope<Invoice>>(
            `/invoices/${invoiceId}`,
          );
          if (active && response.data?.data) {
            fillFromInvoice(response.data.data);
          }
        } else if (orderId) {
          const response = await api.get<ApiEnvelope<Order[]>>("/orders");
          const all = response.data?.data ?? [];
          const main = all.find((order) => order._id === orderId);
          if (!active) return;

          if (!main) {
            setError("Order not found.");
          } else if (main.invoiceId) {
            router.replace(`/admin/invoice/${main.invoiceId}`);
          } else {
            const group = main.tableNumber
              ? all.filter(
                  (order) =>
                    order.tableNumber === main.tableNumber &&
                    !order.invoiceId &&
                    order.status !== "cancelled",
                )
              : [main];
            setOrders(group);
            setSelected(
              group
                .filter((order) => order.status === "completed")
                .map((order) => order._id),
            );
          }
        }
      } catch (requestError) {
        if (active) showError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, invoiceId]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    const body = {
      ...form,
      gstRate: Number(form.gstRate || 0),
    };

    try {
      const response = invoice
        ? await api.patch<ApiEnvelope<Invoice>>(`/invoices/${invoice._id}`, body)
        : await api.post<ApiEnvelope<Invoice>>(`/orders/${orderId}/invoice`, {
            ...body,
            orderIds: selected,
          });

      writeStorage(STORAGE_KEYS.GST_RATE, form.gstRate);
      writeStorage(STORAGE_KEYS.GSTIN, form.gstin);

      const saved = response.data?.data;
      if (saved) {
        if (invoice) {
          fillFromInvoice(saved);
        } else {
          router.replace(`/admin/invoice/${saved._id}`);
        }
      }
    } catch (requestError) {
      showError(requestError);
    } finally {
      setSaving(false);
    }
  }

  const pickedOrders = orders.filter((order) => selected.includes(order._id));
  const draftSubtotal = pickedOrders.reduce(
    (sum, order) => sum + order.totalAmount,
    0,
  );
  const rate = Number(form.gstRate || 0);
  const draftGst = (draftSubtotal * rate) / 100;

  const unsaved = Boolean(
    invoice &&
      (Number(form.gstRate || 0) !== invoice.gstRate ||
        (rate > 0 && form.gstin.trim().toUpperCase() !== invoice.gstin) ||
        form.paymentStatus !== invoice.paymentStatus ||
        form.paymentMethod !== invoice.paymentMethod),
  );
  const locked = invoice?.paymentStatus === "paid";
  const pending = orders.filter((order) => order.status !== "completed");
  const gstSplit = invoice ? splitGstAmount(invoice.gstAmount) : { cgst: 0, sgst: 0 };

  return (
    <main className="bill-page">
      <div className="bill-bar no-print">
        <Link href="/admin/orders" className="bill-back">
          ← Back to Orders
        </Link>
        {invoice && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={unsaved}
            onClick={() => window.print()}
          >
            Print / Save as PDF
          </button>
        )}
      </div>

      {loading && <LoadingState title="Loading bill..." />}
      {error && (
        <div className="no-print" style={{ marginBlockEnd: 16 }}>
          <AlertBanner message={error} onDismiss={() => setError("")} />
        </div>
      )}

      {!loading && !invoice && orders.length > 0 && (
        <section className="card no-print">
          <h2>Orders to include</h2>
          <p className="card-sub">
            Untick any order that belongs to a different customer.
          </p>
          {orders.map((order) => {
            const checked = selected.includes(order._id);
            return (
              <label key={order._id} className="bill-order-choice">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={order.status !== "completed" || order._id === orderId}
                  onChange={(event) =>
                    setSelected((current) =>
                      event.target.checked
                        ? [...current, order._id]
                        : current.filter((id) => id !== order._id),
                    )
                  }
                />
                <span className="bill-order-body">
                  <span className="bill-order-top">
                    <span className="bill-tag">
                      {tableLabel(order.tableNumber)}
                    </span>
                    <small>{formatTimeIST(order.createdAt)}</small>
                    <strong className="tabular">
                      {formatMoney(order.totalAmount)}
                    </strong>
                  </span>
                  <span className="bill-items-text">
                    {order.items
                      .map((item) => `${item.name} × ${item.quantity}`)
                      .join(", ")}
                  </span>
                  {order.status !== "completed" && (
                    <span className="bill-warn">
                      Not completed yet ({order.status})
                    </span>
                  )}
                </span>
              </label>
            );
          })}

          {pending.length > 0 && (
            <div style={{ marginBlockStart: 12 }}>
              <AlertBanner
                variant="warning"
                message="This table has unfinished orders. Complete them first if they belong on the same bill."
              />
            </div>
          )}
        </section>
      )}

      {invoice && (
        <article className="card bill-print">
          <header className="bill-head">
            <h1>{RESTAURANT.name}</h1>
            <p>{RESTAURANT.address}</p>
            <p>Phone: {RESTAURANT.phone}</p>
            {invoice.gstin && <p>GSTIN: {invoice.gstin}</p>}
          </header>

          <p className="bill-meta">
            <strong>Bill No: {invoice.invoiceNumber}</strong>
            <br />
            Date: {formatDateTimeIST(invoice.createdAt)}
            <br />
            {tableLabel(invoice.tableNumber)}
          </p>

          <table className="bill-table">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Qty</th>
                <th scope="col">Price</th>
                <th scope="col">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={`${item.name}-${item.price}`}>
                  <td>{item.name}</td>
                  <td className="tabular">{item.quantity}</td>
                  <td className="tabular">{formatMoney(item.price)}</td>
                  <td className="tabular">
                    {formatMoney(item.price * item.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="bill-totals">
            <p>
              <span>Subtotal</span>
              <span className="tabular">{formatMoney(invoice.subtotal)}</span>
            </p>
            {invoice.gstRate > 0 && (
              <>
                <p>
                  <span>CGST ({invoice.gstRate / 2}%)</span>
                  <span className="tabular">{formatMoney(gstSplit.cgst)}</span>
                </p>
                <p>
                  <span>SGST ({invoice.gstRate / 2}%)</span>
                  <span className="tabular">{formatMoney(gstSplit.sgst)}</span>
                </p>
              </>
            )}
            <p className="bill-grand">
              <span>Total</span>
              <span className="tabular">{formatMoney(invoice.total)}</span>
            </p>
            <p>
              <span>Payment</span>
              <span>
                {invoice.paymentStatus === "paid"
                  ? `Paid (${invoice.paymentMethod === "upi" ? "UPI" : "Cash"})`
                  : "Unpaid"}
              </span>
            </p>
          </div>
          <p className="bill-thanks">Thank you! Visit again.</p>
        </article>
      )}

      {!loading && !locked && (invoice || orders.length > 0) && (
        <form className="card bill-form no-print" onSubmit={(e) => void save(e)}>
          <h2>{invoice ? "Update GST or payment" : "Bill details"}</h2>

          <fieldset>
            <legend>GST</legend>
            <div className="bill-chips">
              {["", "5", "18"].map((value) => (
                <button
                  key={value || "none"}
                  type="button"
                  aria-pressed={form.gstRate === value}
                  className={`chip${form.gstRate === value ? " is-active" : ""}`}
                  onClick={() =>
                    setForm((current) => ({ ...current, gstRate: value }))
                  }
                >
                  {value ? `${value}%` : "No GST"}
                </button>
              ))}
              <input
                type="number"
                className="input tabular"
                min="0"
                max={LIMITS.MAX_GST_RATE}
                step="0.01"
                placeholder="Other %"
                aria-label="GST percent"
                value={form.gstRate}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    gstRate: event.target.value,
                  }))
                }
              />
            </div>

            {rate > 0 && (
              <input
                className="input"
                maxLength={LIMITS.MAX_GSTIN_LENGTH}
                placeholder="GSTIN"
                aria-label="GSTIN"
                value={form.gstin}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    gstin: event.target.value,
                  }))
                }
              />
            )}
          </fieldset>

          <fieldset>
            <legend>Payment status</legend>
            <div className="bill-choices">
              {(
                [
                  ["unpaid", "⏳", "Unpaid"],
                  ["paid", "✅", "Paid"],
                ] as const
              ).map(([value, icon, label]) => (
                <label key={value} className="bill-choice-card">
                  <input
                    type="radio"
                    name="paymentStatus"
                    value={value}
                    checked={form.paymentStatus === value}
                    onChange={() =>
                      setForm((current) => ({
                        ...current,
                        paymentStatus: value,
                        paymentMethod: "",
                      }))
                    }
                  />
                  <span>
                    <span aria-hidden="true">{icon}</span> {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {form.paymentStatus === "paid" && (
            <fieldset>
              <legend>Paid by</legend>
              <div className="bill-choices">
                {(
                  [
                    ["cash", "💵", "Cash"],
                    ["upi", "📱", "UPI"],
                  ] as const
                ).map(([value, icon, label]) => (
                  <label key={value} className="bill-choice-card">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={value}
                      required
                      checked={form.paymentMethod === value}
                      onChange={() =>
                        setForm((current) => ({
                          ...current,
                          paymentMethod: value,
                        }))
                      }
                    />
                    <span>
                      <span aria-hidden="true">{icon}</span> {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {!invoice && (
            <div className="bill-summary bill-totals">
              <p>
                <span>Subtotal</span>
                <span className="tabular">{formatMoney(draftSubtotal)}</span>
              </p>
              {rate > 0 && (
                <p>
                  <span>GST ({rate}%)</span>
                  <span className="tabular">{formatMoney(draftGst)}</span>
                </p>
              )}
              <p className="bill-grand">
                <span>To pay</span>
                <span className="tabular">
                  {formatMoney(draftSubtotal + draftGst)}
                </span>
              </p>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-lg btn-block"
            disabled={saving}
          >
            {saving
              ? "Saving..."
              : invoice
                ? "Save changes"
                : "Generate Bill"}
          </button>
        </form>
      )}
    </main>
  );
}
