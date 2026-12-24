import mongoose, { type Model } from "mongoose";

export interface ICounter {
  _id: string;
  value: number;
}

const counterSchema = new mongoose.Schema<ICounter>({
  _id: String,
  value: { type: Number, default: 0 },
});

const Counter: Model<ICounter> =
  (mongoose.models.Counter as Model<ICounter> | undefined) ??
  mongoose.model<ICounter>("Counter", counterSchema);

export default Counter;
