import mongoose, { type Document, type Model } from "mongoose";

export interface IMenuItem extends Document {
  name: string;
  category: string;
  price: number;
  description: string;
  image: string;
  available: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const menuItemSchema = new mongoose.Schema<IMenuItem>(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    available: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const MenuItem: Model<IMenuItem> =
  (mongoose.models.MenuItem as Model<IMenuItem> | undefined) ??
  mongoose.model<IMenuItem>("MenuItem", menuItemSchema);

export default MenuItem;
