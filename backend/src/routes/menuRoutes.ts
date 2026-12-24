import { Router } from "express";
import {
  createItem,
  deleteItem,
  getAllMenu,
  getMenu,
  updateItem,
} from "../controllers/menuController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/", getMenu);
router.get("/admin/all", requireAdmin, getAllMenu);
router.post("/", requireAdmin, createItem);
router.put("/:id", requireAdmin, updateItem);
router.delete("/:id", requireAdmin, deleteItem);

export default router;
