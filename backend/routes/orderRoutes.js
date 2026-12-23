import { Router } from "express";

import {
  createOrder,
  getOrders,
  getOrder,
  updateOrderStatus,
  deleteOrder,
  getTrackedOrder,
  getOrderHistory,
} from "../controllers/orderController.js";

import {
  requireAdmin,
} from "../middleware/authMiddleware.js";

import { createInvoice } from "../controllers/invoiceController.js";
import { rateLimit } from "../middleware/rateLimit.js";

// Generous, because all tables may share the restaurant's Wi-Fi address
const orderLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 100,
  message: "Too many orders from this network. Please ask the staff.",
});

const router = Router();

// ======================================================
// CUSTOMER
// ======================================================

// Customer creates order
router.post(
  "/",
  orderLimit,
  createOrder
);

// Customer checks their own order (must stay above "/:id")
router.get(
  "/track",
  getTrackedOrder
);

// ======================================================
// ADMIN
// ======================================================

// Get all orders
router.get(
  "/",
  requireAdmin,
  getOrders
);

// Completed order history
router.get(
  "/history",
  requireAdmin,
  getOrderHistory
);

// Get single order
router.get(
  "/:id",
  requireAdmin,
  getOrder
);

// Update order status
router.patch(
  "/:id/status",
  requireAdmin,
  updateOrderStatus
);

// Generate bill for completed order(s)
router.post(
  "/:id/invoice",
  requireAdmin,
  createInvoice
);

// Delete order
router.delete(
  "/:id",
  requireAdmin,
  deleteOrder
);

export default router;