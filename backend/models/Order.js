import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema({
  menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem" },
  name: String,
  category: String,
  price: Number,
  quantity: { type: Number, min: 1 }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  tableNumber: { type: Number, default: null },
  items: { type: [orderItemSchema], required: true },
  totalAmount: { type: Number, required: true },
  status: {
    type: String,
    enum: ["new", "accepted", "preparing", "ready", "completed", "cancelled"],
    default: "new"
  },
  // Set once the order is on a bill
  invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: "Invoice", default: null },
  // SHA-256 hash of the customer's private tracking token
  trackingTokenHash: { type: String, select: false, index: true }
}, { timestamps: true });

orderSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("Order", orderSchema);
