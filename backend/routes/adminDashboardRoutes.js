import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import { getAdminDashboard } from "../controllers/adminDashboardController.js";

const router = express.Router();

// Admin dashboard statistics
router.get("/", protect, authorizeRoles("admin"), getAdminDashboard);

export default router;
