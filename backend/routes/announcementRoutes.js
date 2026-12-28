import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import { sendMessAnnouncement } from "../controllers/announcementController.js";

const router = express.Router();

// Only authenticated admins can send announcements.
router.post("/:messId", protect, authorizeRoles("admin"), sendMessAnnouncement);

export default router;
