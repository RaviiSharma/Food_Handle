import mongoose, { type Document, type Model } from "mongoose";
import { LIMITS } from "../config/constants.js";

export interface IAdmin extends Document {
  username: string;
  passwordHash: string;
  setupKey?: string;
  role: "admin";
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new mongoose.Schema<IAdmin>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: LIMITS.MIN_USERNAME_LENGTH,
      maxlength: LIMITS.MAX_USERNAME_LENGTH,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    setupKey: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    role: {
      type: String,
      default: "admin",
      enum: ["admin"],
    },
  },
  { timestamps: true },
);

const Admin: Model<IAdmin> =
  (mongoose.models.Admin as Model<IAdmin> | undefined) ??
  mongoose.model<IAdmin>("Admin", adminSchema);

export default Admin;
