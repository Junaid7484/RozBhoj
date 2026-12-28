import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import {
  createComplaint,
  getMyComplaints,
  getMessComplaints,
  updateComplaint,
} from "../controllers/complaintController.js";

const router = express.Router();

// Student routes
router.post("/", protect, authorizeRoles("student"), createComplaint);

router.get("/my", protect, authorizeRoles("student"), getMyComplaints);

// Admin routes
router.get(
  "/mess/:messId",
  protect,
  authorizeRoles("admin"),
  getMessComplaints,
);

router.patch(
  "/:complaintId",
  protect,
  authorizeRoles("admin"),
  updateComplaint,
);

export default router;
