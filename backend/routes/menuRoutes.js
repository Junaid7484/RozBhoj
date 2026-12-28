import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import {
  createMenu,
  getMessMenus,
  updateMenu,
  updateMenuPublishStatus,
  deleteMenu,
  getMyDailyMenu,
} from "../controllers/menuController.js";

const router = express.Router();

// Student: View published menus for assigned mess.
router.get("/my", protect, authorizeRoles("student"), getMyDailyMenu);

// Admin: View menus of their own mess.
router.get("/mess/:messId", protect, authorizeRoles("admin"), getMessMenus);

// Admin: Create a menu.
router.post("/mess/:messId", protect, authorizeRoles("admin"), createMenu);

// Admin: Update a menu.
router.put("/:menuId", protect, authorizeRoles("admin"), updateMenu);

// Admin: Publish or unpublish a menu.
router.patch(
  "/:menuId/publish",
  protect,
  authorizeRoles("admin"),
  updateMenuPublishStatus,
);

// Admin: Delete a menu.
router.delete("/:menuId", protect, authorizeRoles("admin"), deleteMenu);

export default router;
