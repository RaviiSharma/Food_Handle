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
import Icon from "./Icon";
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
  const [shareNote, setShareNote] = useState("");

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

  async function handleShareInvoice() {
    if (!invoice) return;
    const text = `${RESTAURANT.name} Invoice ${invoice.invoiceNumber} — Total ${formatMoney(invoice.total)} (${tableLabel(invoice.tableNumber)})`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Invoice ${invoice.invoiceNumber}`,
          text,
          url: window.location.href,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
        setShareNote("Invoice link copied to clipboard.");
        window.setTimeout(() => setShareNote(""), 2500);
      }
    } catch {
      // User cancelled share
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
    <div className="invoice-backdrop">
      <main className="invoice-sheet" id="main-content">
        <div className="sheet-handle no-print" aria-hidden="true" />

        <div className="invoice-sheet-top no-print">
          {invoice ? (
            <span className="badge badge-available">
              <Icon name="checkCircle" size={16} /> Bill Generated
            </span>
          ) : (
            <span className="badge badge-neutral">Draft GST Bill</span>
          )}

          <Link
            href="/admin/orders"
            className="dialog-close invoice-close-link"
            aria-label="Back to orders"
          >
            <Icon name="x" size={17} />
          </Link>
        </div>

        {loading && <LoadingState title="Loading bill..." />}
        {error && (
          <div className="no-print stack-gap-sm">
            <AlertBanner message={error} onDismiss={() => setError("")} />
          </div>
        )}
        {shareNote && (
          <div className="no-print stack-gap-sm">
            <AlertBanner variant="warning" message={shareNote} />
          </div>
        )}

        {!loading && !invoice && orders.length > 0 && (
          <section className="invoice-section no-print">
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
              <div className="stack-gap-sm">
                <AlertBanner
                  variant="warning"
                  message="This table has unfinished orders. Complete them first if they belong on the same bill."
                />
              </div>
            )}
          </section>
        )}

        {invoice && (
          <article className="bill-print">
            <div className="invoice-title-block">
              <h1>GST Invoice #{invoice.invoiceNumber}</h1>
              <p>
                {tableLabel(invoice.tableNumber)} • Date:{" "}
                {formatDateTimeIST(invoice.createdAt)}
              </p>
            </div>

            <div className="invoice-biz-row">
              <div>
                <strong className="invoice-biz-name">{RESTAURANT.name} BISTRO</strong>
                {invoice.gstin && <p>GSTIN: {invoice.gstin}</p>}
                <p>
                  {RESTAURANT.address} • Phone: {RESTAURANT.phone}
                </p>
              </div>
              <div className="invoice-biz-right">
                <span className="badge badge-crimson-soft">Tax Invoice</span>
                <p>Customer: Guest / {tableLabel(invoice.tableNumber)}</p>
              </div>
            </div>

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
                    <td>
                      <strong>{item.name}</strong>
                    </td>
                    <td className="tabular">{item.quantity}</td>
                    <td className="tabular">{formatMoney(item.price)}</td>
                    <td className="tabular">
                      {invoice.paymentStatus === "paid" && (
                        <span className="paid-dot" aria-hidden="true" />
                      )}
                      <strong>{formatMoney(item.price * item.quantity)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {invoice.gstRate > 0 && (
              <div className="tax-breakup-box">
                <strong className="tax-breakup-title">
                  Tax Breakup (GST {invoice.gstRate}%):
                </strong>
                <p>
                  <span>Taxable Value:</span>
                  <span className="tabular">{formatMoney(invoice.subtotal)}</span>
                </p>
                <p>
                  <span>CGST ({invoice.gstRate / 2}%):</span>
                  <span className="tabular">{formatMoney(gstSplit.cgst)}</span>
                </p>
                <p>
                  <span>SGST ({invoice.gstRate / 2}%):</span>
                  <span className="tabular">{formatMoney(gstSplit.sgst)}</span>
                </p>
                <p className="tax-breakup-total">
                  <span>Total GST:</span>
                  <strong className="tabular">{formatMoney(invoice.gstAmount)}</strong>
                </p>
              </div>
            )}

            <div className="bill-totals">
              <p>
                <span>Subtotal</span>
                <span className="tabular">{formatMoney(invoice.subtotal)}</span>
              </p>
              <p>
                <span>Taxes (CGST + SGST)</span>
                <span className="tabular">{formatMoney(invoice.gstAmount)}</span>
              </p>
              <p className="bill-grand">
                <span>Grand Total: {formatMoney(invoice.total)}</span>
                <span
                  className={`badge ${
                    invoice.paymentStatus === "paid"
                      ? "badge-available"
                      : "badge-status-new"
                  }`}
                >
                  {invoice.paymentStatus === "paid"
                    ? (
                      <>
                        <Icon name="checkCircle" size={14} /> Paid (
                        {invoice.paymentMethod === "upi" ? "UPI" : "Cash"})
                      </>
                    )
                    : "Unpaid"}
                </span>
              </p>
            </div>

            <div className="invoice-actions-pair no-print">
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                disabled={unsaved}
                onClick={() => window.print()}
              >
                <Icon name="printer" size={16} /> Print Bill
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                onClick={() => void handleShareInvoice()}
              >
                <Icon name="share" size={16} /> Share Invoice
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-block sticky-place-btn no-print tabular"
              disabled={unsaved}
              onClick={() => window.print()}
            >
              <span className="sticky-place-main">
                Print / Save as PDF
              </span>
              <small>Total {formatMoney(invoice.total)} • {tableLabel(invoice.tableNumber)}</small>
            </button>

            <p className="invoice-footnote">
              GST registered restaurant • Powered by {RESTAURANT.name} Bistro POS
            </p>
          </article>
        )}

        {!loading && !locked && (invoice || orders.length > 0) && (
          <form className="bill-form invoice-edit-box no-print" onSubmit={(e) => void save(e)}>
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
                    ["unpaid", "clock", "Unpaid"],
                    ["paid", "checkCircle", "Paid"],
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
                    <span><Icon name={icon} size={16} /> {label}</span>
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
                      ["cash", "banknote", "Cash"],
                      ["upi", "smartphone", "UPI"],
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
                      <span><Icon name={icon} size={16} /> {label}</span>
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
              className="btn btn-primary btn-block btn-lg"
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

        <div className="invoice-back-footer no-print">
          <Link href="/admin/orders" className="bill-back">
            <Icon name="arrowLeft" size={15} /> Back to Orders
          </Link>
        </div>
      </main>
    </div>
  );
}
