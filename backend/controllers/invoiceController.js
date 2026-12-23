import mongoose from "mongoose";
import Order from "../models/Order.js";
import Invoice from "../models/Invoice.js";
import Counter from "../models/Counter.js";

const roundMoney = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

function readBilling({ gstRate = 0, gstin = "", paymentStatus = "unpaid", paymentMethod = "" }) {
  if (typeof gstRate !== "number" || !(gstRate >= 0 && gstRate <= 28)) {
    return { error: "GST rate must be a number between 0 and 28." };
  }
  if (typeof gstin !== "string" || gstin.trim().length > 15) {
    return { error: "GSTIN can be at most 15 characters." };
  }
  if (!["paid", "unpaid"].includes(paymentStatus)) {
    return { error: "Payment status must be paid or unpaid." };
  }
  if (paymentStatus === "paid" && !["cash", "upi"].includes(paymentMethod)) {
    return { error: "Select Cash or UPI for a paid bill." };
  }
  return {
    gstRate,
    gstin: gstRate > 0 ? gstin.trim().toUpperCase() : "",
    paymentStatus,
    paymentMethod: paymentStatus === "paid" ? paymentMethod : "",
  };
}

function withTax(subtotal, gstRate) {
  const gstAmount = roundMoney((subtotal * gstRate) / 100);
  return { gstAmount, total: roundMoney(subtotal + gstAmount) };
}

async function nextInvoiceNumber() {
  const year = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 4);
  const counter = await Counter.findOneAndUpdate(
    { _id: `invoice-${year}` },
    { $inc: { value: 1 } },
    { new: true, upsert: true },
  );
  return `GV-${year}-${String(counter.value).padStart(4, "0")}`;
}

// POST /api/orders/:id/invoice
// body: { orderIds?, gstRate, gstin, paymentStatus, paymentMethod }
export async function createInvoice(req, res) {
  try {
    const { id } = req.params;
    const extra = req.body?.orderIds ?? [];

    if (!Array.isArray(extra) || extra.length > 50) {
      return fail(res, 400, "Invalid order list.");
    }

    const ids = [...new Set([id, ...extra].map(String))];

    if (!ids.every((value) => mongoose.Types.ObjectId.isValid(value))) {
      return fail(res, 400, "Invalid order ID.");
    }

    const orders = await Order.find({ _id: { $in: ids } });
    const main = orders.find((order) => String(order._id) === id);

    if (!main || orders.length !== ids.length) {
      return fail(res, 404, "Order not found.");
    }

    // Already billed: return the same bill instead of making another
    if (main.invoiceId) {
      const existing = await Invoice.findById(main.invoiceId);
      if (existing) return res.json({ success: true, data: existing });
    }

    const billing = readBilling(req.body || {});
    if (billing.error) return fail(res, 400, billing.error);

    if (orders.some((order) => order.status !== "completed")) {
      return fail(res, 409, "Only completed orders can be billed.");
    }

    if (orders.length > 1 && orders.some(
      (order) => !main.tableNumber || order.tableNumber !== main.tableNumber,
    )) {
      return fail(res, 400, "Only orders from the same table can be combined.");
    }

    // Reserve the orders first, so two clicks cannot bill them twice
    const invoiceId = new mongoose.Types.ObjectId();
    const release = () => Order.updateMany({ invoiceId }, { $set: { invoiceId: null } });
    const claim = await Order.updateMany(
      { _id: { $in: ids }, status: "completed", invoiceId: null },
      { $set: { invoiceId } },
    );

    if (claim.modifiedCount !== ids.length) {
      await release();
      return fail(res, 409, "These orders changed or are already billed. Refresh and try again.");
    }

    try {
      // Same dish at the same price becomes one line
      const lines = new Map();
      for (const order of orders) {
        for (const { name, price, quantity } of order.items) {
          const key = `${name}|${price}`;
          const line = lines.get(key) || { name, price, quantity: 0 };
          line.quantity += quantity;
          lines.set(key, line);
        }
      }

      const items = [...lines.values()];
      const subtotal = roundMoney(
        items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      );

      const invoice = await Invoice.create({
        _id: invoiceId,
        invoiceNumber: await nextInvoiceNumber(),
        tableNumber: main.tableNumber,
        orderIds: ids,
        items,
        subtotal,
        ...billing,
        ...withTax(subtotal, billing.gstRate),
      });

      return res.status(201).json({ success: true, data: invoice });
    } catch (error) {
      await release();
      throw error;
    }
  } catch (error) {
    console.error("CREATE INVOICE ERROR:", error);
    return fail(res, 500, "Unable to generate the bill. Please try again.");
  }
}

// GET /api/invoices/:id
export async function getInvoice(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return fail(res, 400, "Invalid invoice ID.");
    }
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return fail(res, 404, "Bill not found.");
    return res.json({ success: true, data: invoice });
  } catch (error) {
    console.error("GET INVOICE ERROR:", error);
    return fail(res, 500, "Unable to load the bill.");
  }
}

// PATCH /api/invoices/:id  (GST and payment, only while unpaid)
export async function updateInvoice(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return fail(res, 400, "Invalid invoice ID.");
    }
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return fail(res, 404, "Bill not found.");
    if (invoice.paymentStatus === "paid") {
      return fail(res, 409, "A paid bill cannot be changed.");
    }

    const billing = readBilling(req.body || {});
    if (billing.error) return fail(res, 400, billing.error);

    Object.assign(invoice, billing, withTax(invoice.subtotal, billing.gstRate));
    await invoice.save();

    return res.json({ success: true, data: invoice });
  } catch (error) {
    console.error("UPDATE INVOICE ERROR:", error);
    return fail(res, 500, "Unable to update the bill.");
  }
}
