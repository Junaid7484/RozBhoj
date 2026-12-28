import express from "express";
import {
  createMess,
  getMyMesses,
  getMessById,
  updateMess,
  updateMessStatus,
  getMealSchedules,
  updateMealSchedule,
} from "../controllers/messController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

const router = express.Router();

// Student and admin can view schedules.
router.get(
  "/:messId/meals",
  protect,
  authorizeRoles("admin", "student", "staff"),
  getMealSchedules,
);

// Admin-only routes.
router.use(protect, authorizeRoles("admin"));

router.post("/", createMess);
router.get("/", getMyMesses);
router.get("/:messId", getMessById);
router.put("/:messId", updateMess);
router.patch("/:messId/status", updateMessStatus);
router.put("/:messId/meals", updateMealSchedule);

export default router;
