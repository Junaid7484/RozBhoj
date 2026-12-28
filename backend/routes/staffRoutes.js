import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";
import { getMyStaffProfile } from "../controllers/staffController.js";

const router = express.Router();

router.get("/me", protect, authorizeRoles("staff"), getMyStaffProfile);

export default router;
