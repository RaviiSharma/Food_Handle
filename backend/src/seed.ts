import "dotenv/config";
import mongoose from "mongoose";
import MenuItem from "./models/MenuItem.js";
import seedMenu from "./data/SeedMenu.js";

async function runSeed(): Promise<void> {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");

  await MenuItem.deleteMany({});
  await MenuItem.insertMany(seedMenu);
  console.log(`Inserted ${seedMenu.length} menu items`);

  await mongoose.disconnect();
  console.log("Seed completed");
}

void runSeed();
