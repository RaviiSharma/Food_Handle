import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  tableNumber: { type: Number, default: null },
  orderIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],
  items: [{ _id: false, name: String, price: Number, quantity: Number }],
  subtotal: { type: Number, required: true },
  gstRate: { type: Number, default: 0, min: 0, max: 28 },
  gstin: { type: String, default: "" },
  gstAmount: { type: Number, default: 0 },
  total: { type: Number, required: true },
  paymentStatus: { type: String, enum: ["unpaid", "paid"], default: "unpaid" },
  paymentMethod: { type: String, enum: ["", "cash", "upi"], default: "" }
}, { timestamps: true });

export default mongoose.model("Invoice", invoiceSchema);
