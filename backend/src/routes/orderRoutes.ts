import { Router } from "express";
import {
  createOrder,
  deleteOrder,
  getOrder,
  getOrderHistory,
  getOrders,
  getTrackedOrder,
  updateOrderStatus,
} from "../controllers/orderController.js";
import { createInvoice } from "../controllers/invoiceController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import { rateLimit } from "../middleware/rateLimit.js";

const orderLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 100,
  message: "Too many orders from this network. Please ask the staff.",
});

const router = Router();

router.post("/", orderLimit, createOrder);
router.get("/track", getTrackedOrder);

router.get("/", requireAdmin, getOrders);
router.get("/history", requireAdmin, getOrderHistory);
router.get("/:id", requireAdmin, getOrder);
router.patch("/:id/status", requireAdmin, updateOrderStatus);
router.post("/:id/invoice", requireAdmin, createInvoice);
router.delete("/:id", requireAdmin, deleteOrder);

export default router;
