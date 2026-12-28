import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import {
  getMessStudents,
  updateStudentStatus,
  createMessStaff,
  getMessStaff,
  updateStaffStatus,
} from "../controllers/adminManagementController.js";

import {
  createSubscription,
  getMessSubscriptions,
  markSubscriptionPaid,
  cancelSubscription,
} from "../controllers/subscriptionController.js";

const router = express.Router();

router.use(protect, authorizeRoles("admin"));

// Student management
router.get("/messes/:messId/students", getMessStudents);

router.patch("/messes/:messId/students/:studentId/status", updateStudentStatus);

// Staff management
router.post("/messes/:messId/staff", createMessStaff);
router.get("/messes/:messId/staff", getMessStaff);

router.patch("/messes/:messId/staff/:staffId/status", updateStaffStatus);

// Subscription management
router.post("/messes/:messId/subscriptions", createSubscription);

router.get("/messes/:messId/subscriptions", getMessSubscriptions);

router.patch(
  "/messes/:messId/subscriptions/:subscriptionId/payment",
  markSubscriptionPaid
);

router.patch(
  "/messes/:messId/subscriptions/:subscriptionId/cancel",
  cancelSubscription
);

export default router;
