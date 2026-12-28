import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from "../controllers/notificationController.js";

const router = express.Router();

// Get logged-in user's notifications.
router.get("/", protect, getMyNotifications);

// Mark all notifications as read.
// Keep this before /:notificationId routes.
router.patch("/read-all", protect, markAllNotificationsRead);

// Mark one notification as read.
router.patch("/:notificationId/read", protect, markNotificationRead);

// Delete one notification.
router.delete("/:notificationId", protect, deleteNotification);

export default router;
