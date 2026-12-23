import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import api from "../api.js";

const RESTAURANT = {
  name: "Food Center",
  address: "Dhanbad",
  phone: "9102901737",
};

const money = (value) => `₹${Number(value).toFixed(2)}`;
const shortId = (id) => `#${id.slice(-6).toUpperCase()}`;

export default function InvoicePage() {
  // orderId: new bill. invoiceId: existing bill.
  const { orderId, invoiceId } = useParams();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState(null);
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState([]);
  const [form, setForm] = useState({
    gstRate: localStorage.getItem("foodCenterGstRate") || "",
    gstin: localStorage.getItem("foodCenterGstin") || "",
    paymentStatus: "unpaid",
    paymentMethod: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function showError(requestError) {
    if ([401, 403].includes(requestError.response?.status)) {
      navigate("/admin/login", { replace: true });
      return;
    }
    setError(requestError.response?.data?.message || "Something went wrong. Please try again.");
  }

  function fillForm(data) {
    setInvoice(data);
    setForm({
      gstRate: data.gstRate ? String(data.gstRate) : "",
      gstin: data.gstin,
      paymentStatus: data.paymentStatus,
      paymentMethod: data.paymentMethod,
    });
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    async function load() {
      try {
        if (invoiceId) {
          const response = await api.get(`/invoices/${invoiceId}`);
          if (active) fillForm(response.data.data);
        } else {
          const response = await api.get("/orders");
          const all = response.data.data;
          const main = all.find((order) => order._id === orderId);
          if (!active) return;
          if (!main) {
            setError("Order not found.");
          } else if (main.invoiceId) {
            navigate(`/admin/invoice/${main.invoiceId}`, { replace: true });
          } else {
            const table = main.tableNumber
              ? all.filter((order) => order.tableNumber === main.tableNumber && !order.invoiceId && order.status !== "cancelled")
              : [main];
            setOrders(table);
            setSelected(table.filter((order) => order.status === "completed").map((order) => order._id));
          }
        }
      } catch (requestError) {
        if (active) showError(requestError);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [orderId, invoiceId]);

  const change = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  async function save(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    const body = { ...form, gstRate: Number(form.gstRate || 0) };

    try {
      const response = invoice
        ? await api.patch(`/invoices/${invoice._id}`, body)
        : await api.post(`/orders/${orderId}/invoice`, { ...body, orderIds: selected });

      localStorage.setItem("foodCenterGstRate", form.gstRate);
      localStorage.setItem("foodCenterGstin", form.gstin);

      if (invoice) {
        fillForm(response.data.data);
      } else {
        navigate(`/admin/invoice/${response.data.data._id}`, { replace: true });
      }
    } catch (requestError) {
      showError(requestError);
    } finally {
      setSaving(false);
    }
  }

  // Lines shown before the bill exists
  const picked = orders.filter((order) => selected.includes(order._id));
  const draftSubtotal = picked.reduce((sum, order) => sum + order.totalAmount, 0);
  const rate = Number(form.gstRate || 0);
  const draftGst = (draftSubtotal * rate) / 100;

  // Unsaved edits must not be printed
  const unsaved = invoice && (
    Number(form.gstRate || 0) !== invoice.gstRate ||
    (rate > 0 && form.gstin.trim().toUpperCase() !== invoice.gstin) ||
    form.paymentStatus !== invoice.paymentStatus ||
    form.paymentMethod !== invoice.paymentMethod
  );
  const locked = invoice?.paymentStatus === "paid";
  const pending = orders.filter((order) => order.status !== "completed");

  return (
    <div className="bill-page">
      <div className="bill-bar no-print">
        <Link to="/admin/orders">← Back to Orders</Link>
        {invoice && (
          <button type="button" onClick={() => window.print()} disabled={unsaved}>
            Print / Save as PDF
          </button>
        )}
      </div>

      {loading && <p className="bill-card">Loading...</p>}
      {error && <p className="bill-error no-print">{error}</p>}

      {!loading && !invoice && orders.length > 0 && (
        <section className="bill-card no-print">
          <h2>Orders to include</h2>
          <p>Untick any order that belongs to a different customer.</p>
          {orders.map((order) => (
            <label className="bill-order" key={order._id}>
              <input
                type="checkbox"
                checked={selected.includes(order._id)}
                disabled={order.status !== "completed" || order._id === orderId}
                onChange={(e) =>
                  setSelected((current) =>
                    e.target.checked ? [...current, order._id] : current.filter((id) => id !== order._id),
                  )
                }
              />
              {shortId(order._id)} · {order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")} ·{" "}
              {money(order.totalAmount)}
              {order.status !== "completed" && ` (${order.status}, not completed)`}
            </label>
          ))}
          {pending.length > 0 && (
            <p className="bill-error">
              This table has unfinished orders. Complete them first if they belong on the same bill.
            </p>
          )}
        </section>
      )}

      {invoice && (
        <article className="bill-card bill-print">
          <header className="bill-head">
            <h1>{RESTAURANT.name}</h1>
            <p>{RESTAURANT.address}</p>
            <p>Phone: {RESTAURANT.phone}</p>
            {invoice.gstin && <p>GSTIN: {invoice.gstin}</p>}
          </header>
          <p>
            <strong>Bill No: {invoice.invoiceNumber}</strong>
            <br />
            Date: {new Date(invoice.createdAt).toLocaleString("en-IN")}
            <br />
            Table: {invoice.tableNumber || "No table"}
          </p>
          <table className="bill-table">
            <thead>
              <tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={`${item.name}-${item.price}`}>
                  <td>{item.name}</td>
                  <td>{item.quantity}</td>
                  <td>{money(item.price)}</td>
                  <td>{money(item.price * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="bill-totals">
            <p><span>Subtotal</span><span>{money(invoice.subtotal)}</span></p>
            {invoice.gstRate > 0 && (
              <>
                <p><span>CGST ({invoice.gstRate / 2}%)</span><span>{money(Math.floor(Math.round(invoice.gstAmount * 100) / 2) / 100)}</span></p>
                <p><span>SGST ({invoice.gstRate / 2}%)</span><span>{money(invoice.gstAmount - Math.floor(Math.round(invoice.gstAmount * 100) / 2) / 100)}</span></p>
              </>
            )}
            <p className="bill-grand"><span>Total</span><span>{money(invoice.total)}</span></p>
            <p>
              <span>Payment</span>
              <span>
                {invoice.paymentStatus === "paid" ? `Paid (${invoice.paymentMethod === "upi" ? "UPI" : "Cash"})` : "Unpaid"}
              </span>
            </p>
          </div>
          <p className="bill-thanks">Thank you! Visit again.</p>
        </article>
      )}

      {!loading && !locked && (invoice || orders.length > 0) && (
        <form className="bill-card bill-form no-print" onSubmit={save}>
          <h2>{invoice ? "Update GST or payment" : "Bill details"}</h2>

          <label>
            GST % (leave empty for no GST)
            <input type="number" min="0" max="28" step="0.01" value={form.gstRate}
              onChange={(e) => change("gstRate", e.target.value)} />
          </label>

          {rate > 0 && (
            <label>
              GSTIN
              <input maxLength={15} value={form.gstin} onChange={(e) => change("gstin", e.target.value)} />
            </label>
          )}

          <label>
            Payment status
            <select value={form.paymentStatus}
              onChange={(e) => setForm((current) => ({ ...current, paymentStatus: e.target.value, paymentMethod: "" }))}>
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
            </select>
          </label>

          {form.paymentStatus === "paid" && (
            <label>
              Payment method
              <select required value={form.paymentMethod} onChange={(e) => change("paymentMethod", e.target.value)}>
                <option value="">Select...</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
              </select>
            </label>
          )}

          {!invoice && (
            <p>
              Subtotal {money(draftSubtotal)} + GST {money(draftGst)} = <strong>{money(draftSubtotal + draftGst)}</strong>
            </p>
          )}

          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : invoice ? "Save changes" : "Generate Bill"}
          </button>
        </form>
      )}
    </div>
  );
}
