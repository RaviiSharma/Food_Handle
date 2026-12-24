import mongoose, { type Document, type Model, type Types } from "mongoose";
import {
  LIMITS,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type PaymentMethod,
  type PaymentStatus,
} from "../config/constants.js";

export interface IInvoiceItem {
  name: string;
  price: number;
  quantity: number;
}

export interface IInvoice extends Document {
  invoiceNumber: string;
  tableNumber: number | null;
  orderIds: Types.ObjectId[];
  items: IInvoiceItem[];
  subtotal: number;
  gstRate: number;
  gstin: string;
  gstAmount: number;
  total: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new mongoose.Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    tableNumber: { type: Number, default: null },
    orderIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
    items: [{ _id: false, name: String, price: Number, quantity: Number }],
    subtotal: { type: Number, required: true },
    gstRate: { type: Number, default: 0, min: 0, max: LIMITS.MAX_GST_RATE },
    gstin: { type: String, default: "" },
    gstAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: "unpaid" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "" },
  },
  { timestamps: true },
);

const Invoice: Model<IInvoice> =
  (mongoose.models.Invoice as Model<IInvoice> | undefined) ??
  mongoose.model<IInvoice>("Invoice", invoiceSchema);

export default Invoice;
