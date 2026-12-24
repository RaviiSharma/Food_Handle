import { Router } from "express";
import { getInvoice, updateInvoice } from "../controllers/invoiceController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/:id", requireAdmin, getInvoice);
router.patch("/:id", requireAdmin, updateInvoice);

export default router;
