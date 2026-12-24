import { Router } from "express";
import {
  getSetupStatus,
  loginAdmin,
  setupAdmin,
} from "../controllers/authController.js";
import { rateLimit } from "../middleware/rateLimit.js";

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  onlyFailures: true,
  keyOf: (req) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    return `${req.ip || "unknown"}|${String(body.username || "").trim().toLowerCase()}`;
  },
  message: "Too many login attempts. Try again after 15 minutes.",
});

const setupLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many setup attempts. Try again after 15 minutes.",
});

const router = Router();

router.get("/setup-status", getSetupStatus);
router.post("/setup", setupLimit, setupAdmin);
router.post("/login", loginLimit, loginAdmin);

export default router;
