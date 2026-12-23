import { Router } from "express";

import {
  createOrder,
  getOrders,
  getOrder,
  updateOrderStatus,
  deleteOrder,
  getTrackedOrder,
} from "../controllers/orderController.js";

import {
  requireAdmin,
} from "../middleware/authMiddleware.js";

import { createInvoice } from "../controllers/invoiceController.js";

const router = Router();

// ======================================================
// CUSTOMER
// ======================================================

// Customer creates order
router.post(
  "/",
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