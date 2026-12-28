import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { authorizeRoles } from "../middleware/roleMiddleware.js";

import { getMySubscriptions } from "../controllers/subscriptionController.js";

const router = express.Router();

router.use(protect, authorizeRoles("student"));

router.get("/me", getMySubscriptions);

export default router;
