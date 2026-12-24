import mongoose, { type Document, type Model, type Types } from "mongoose";
import { ORDER_STATUSES, type OrderStatus } from "../config/constants.js";

export interface IOrderItem {
  menuItem: Types.ObjectId;
  name: string;
  category: string;
  price: number;
  quantity: number;
}

export interface IOrder extends Document {
  tableNumber: number | null;
  items: IOrderItem[];
  totalAmount: number;
  status: OrderStatus;
  invoiceId: Types.ObjectId | null;
  trackingTokenHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new mongoose.Schema<IOrderItem>(
  {
    menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem" },
    name: String,
    category: String,
    price: Number,
    quantity: { type: Number, min: 1 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema<IOrder>(
  {
    tableNumber: { type: Number, default: null },
    items: { type: [orderItemSchema], required: true },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: "new",
    },
    invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", default: null },
    trackingTokenHash: { type: String, select: false, index: true },
  },
  { timestamps: true },
);

orderSchema.index({ status: 1, createdAt: -1 });

const Order: Model<IOrder> =
  (mongoose.models.Order as Model<IOrder> | undefined) ??
  mongoose.model<IOrder>("Order", orderSchema);

export default Order;
