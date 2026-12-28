import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import {
  generateAttendanceQR,
  markAttendance,
  getMessAttendance,
  getMyAttendance,
  getAdminAttendanceReport,
  getStudentAttendanceAnalytics,
} from "../controllers/attendanceController.js";

const router = express.Router();

// Staff and admin can generate QR codes.
router.post(
  "/qr/:messId",
  protect,
  authorizeRoles("admin", "staff"),
  generateAttendanceQR,
);

// Only students can scan QR codes.
router.post("/scan", protect, authorizeRoles("student"), markAttendance);

// Admin and staff can view their mess attendance.
router.get(
  "/mess/:messId",
  protect,
  authorizeRoles("admin", "staff"),
  getMessAttendance,
);

// Students can view their own attendance.
router.get("/my", protect, authorizeRoles("student"), getMyAttendance);

// Admin attendance report.
router.get(
  "/reports/:messId",
  protect,
  authorizeRoles("admin"),
  getAdminAttendanceReport,
);

// Admin student attendance analytics.
router.get(
  "/analytics/:messId",
  protect,
  authorizeRoles("admin"),
  getStudentAttendanceAnalytics,
);

export default router;
