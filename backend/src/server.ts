import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { getAllowedOrigins, getPort } from "./config/env.js";
import { seedAdmin } from "./controllers/authController.js";

const PORT = getPort();
const app = createApp();

async function startServer(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("MONGODB_URI is not configured.");
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log("MongoDB connected");

    await seedAdmin();

    app.listen(PORT, () => {
      console.log(`API running on port ${PORT}`);
      console.log("Allowed frontend origins:", getAllowedOrigins());
    });
  } catch (error) {
    console.error("MongoDB connection failed:", (error as Error).message);
    process.exit(1);
  }
}

void startServer();
