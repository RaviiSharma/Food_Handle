import mongoose from "mongoose";
import type { Request, Response } from "express";
import Order from "../models/Order.js";
import Invoice from "../models/Invoice.js";
import Counter from "../models/Counter.js";
import {
  GSTIN_PATTERN,
  LIMITS,
  type PaymentMethod,
  type PaymentStatus,
} from "../config/constants.js";
import { sendError } from "../utils/errors.js";
import { isValidObjectId, roundMoney } from "../utils/validation.js";

interface BillingDetails {
  gstRate: number;
  gstin: string;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
}

function readBilling(rawBody: unknown): BillingDetails | { error: string } {
  const body = (rawBody ?? {}) as Record<string, unknown>;
  const gstRate = body.gstRate === undefined ? 0 : body.gstRate;
  const gstin = body.gstin === undefined ? "" : body.gstin;
  const paymentStatus = body.paymentStatus === undefined ? "unpaid" : body.paymentStatus;
  const paymentMethod = body.paymentMethod === undefined ? "" : body.paymentMethod;

  if (
    typeof gstRate !== "number" ||
    !Number.isFinite(gstRate) ||
    gstRate < 0 ||
    gstRate > LIMITS.MAX_GST_RATE
  ) {
    return { error: `GST rate must be a number between 0 and ${LIMITS.MAX_GST_RATE}.` };
  }

  if (typeof gstin !== "string" || gstin.trim().length > LIMITS.MAX_GSTIN_LENGTH) {
    return { error: `GSTIN can be at most ${LIMITS.MAX_GSTIN_LENGTH} characters.` };
  }

  const normalizedGstin = gstin.trim().toUpperCase();
  if (gstRate > 0 && !GSTIN_PATTERN.test(normalizedGstin)) {
    return { error: "GSTIN can contain only letters and numbers." };
  }

  if (paymentStatus !== "paid" && paymentStatus !== "unpaid") {
    return { error: "Payment status must be paid or unpaid." };
  }

  if (
    paymentStatus === "paid" &&
    paymentMethod !== "cash" &&
    paymentMethod !== "upi"
  ) {
    return { error: "Select Cash or UPI for a paid bill." };
  }

  return {
    gstRate,
    gstin: gstRate > 0 ? normalizedGstin : "",
    paymentStatus,
    paymentMethod: paymentStatus === "paid" ? (paymentMethod as PaymentMethod) : "",
  };
}

function withTax(subtotal: number, gstRate: number) {
  const gstAmount = roundMoney((subtotal * gstRate) / 100);
  return { gstAmount, total: roundMoney(subtotal + gstAmount) };
}

async function nextInvoiceNumber(): Promise<string> {
  const year = new Date()
    .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    .slice(0, 4);

  const counter = await Counter.findOneAndUpdate(
    { _id: `invoice-${year}` },
    { $inc: { value: 1 } },
    { new: true, upsert: true },
  );

  return `GV-${year}-${String(counter.value).padStart(4, "0")}`;
}

// POST /api/orders/:id/invoice
export async function createInvoice(req: Request, res: Response): Promise<Response> {
  try {
    const { id } = req.params;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const extra = body.orderIds === undefined ? [] : body.orderIds;

    if (!Array.isArray(extra) || extra.length > LIMITS.MAX_INVOICE_ORDERS) {
      return sendError(res, 400, "Invalid order list.");
    }

    const ids = [...new Set([String(id), ...extra.map(String)])];
    if (!ids.every((value) => isValidObjectId(value))) {
      return sendError(res, 400, "Invalid order ID.");
    }

    const orders = await Order.find({ _id: { $in: ids } });
    const main = orders.find((order) => String(order._id) === id);

    if (!main || orders.length !== ids.length) {
      return sendError(res, 404, "Order not found.");
    }

    if (main.invoiceId) {
      const existing = await Invoice.findById(main.invoiceId);
      if (existing) {
        return res.json({ success: true, data: existing });
      }
    }

    const billing = readBilling(body);
    if ("error" in billing) {
      return sendError(res, 400, billing.error);
    }

    if (orders.some((order) => order.status !== "completed")) {
      return sendError(res, 409, "Only completed orders can be billed.");
    }

    if (
      orders.length > 1 &&
      orders.some(
        (order) => !main.tableNumber || order.tableNumber !== main.tableNumber,
      )
    ) {
      return sendError(res, 400, "Only orders from the same table can be combined.");
    }

    const invoiceId = new mongoose.Types.ObjectId();
    const release = () =>
      Order.updateMany({ invoiceId }, { $set: { invoiceId: null } });

    const claim = await Order.updateMany(
      { _id: { $in: ids }, status: "completed", invoiceId: null },
      { $set: { invoiceId } },
    );

    if (claim.modifiedCount !== ids.length) {
      await release();
      return sendError(
        res,
        409,
        "These orders changed or are already billed. Refresh and try again.",
      );
    }

    try {
      const lines = new Map<string, { name: string; price: number; quantity: number }>();
      for (const order of orders) {
        for (const { name, price, quantity } of order.items) {
          const key = `${name}|${price}`;
          const line = lines.get(key) ?? { name, price, quantity: 0 };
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
    return sendError(res, 500, "Unable to generate the bill. Please try again.");
  }
}

// GET /api/invoices/:id
export async function getInvoice(req: Request, res: Response): Promise<Response> {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid invoice ID.");
    }
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return sendError(res, 404, "Bill not found.");
    }
    return res.json({ success: true, data: invoice });
  } catch (error) {
    console.error("GET INVOICE ERROR:", error);
    return sendError(res, 500, "Unable to load the bill.");
  }
}

// PATCH /api/invoices/:id
export async function updateInvoice(req: Request, res: Response): Promise<Response> {
  try {
    if (!isValidObjectId(req.params.id)) {
      return sendError(res, 400, "Invalid invoice ID.");
    }
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return sendError(res, 404, "Bill not found.");
    }
    if (invoice.paymentStatus === "paid") {
      return sendError(res, 409, "A paid bill cannot be changed.");
    }

    const billing = readBilling(req.body);
    if ("error" in billing) {
      return sendError(res, 400, billing.error);
    }

    Object.assign(invoice, billing, withTax(invoice.subtotal, billing.gstRate));
    await invoice.save();

    return res.json({ success: true, data: invoice });
  } catch (error) {
    console.error("UPDATE INVOICE ERROR:", error);
    return sendError(res, 500, "Unable to update the bill.");
  }
}
