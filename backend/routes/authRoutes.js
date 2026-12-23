import express from "express";

import {
  getSetupStatus,
  setupAdmin,
  loginAdmin,
} from "../controllers/authController.js";
import { rateLimit } from "../middleware/rateLimit.js";

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  onlyFailures: true,
  keyOf: (req) => `${req.ip}|${String(req.body?.username || "").trim().toLowerCase()}`,
  message: "Too many login attempts. Try again after 15 minutes.",
});

const router = express.Router();

// Check whether first-time admin setup is required
router.get("/setup-status", getSetupStatus);

// Create first admin account
router.post("/setup", setupAdmin);

// Admin login
router.post("/login", loginLimit, loginAdmin);

export default router;