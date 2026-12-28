import express from "express";
import rateLimit from "express-rate-limit";

import {
  registerStudent,
  loginUser,
  getMyProfile,
} from "../controllers/authController.js";

import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Registration limiter
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

// Login limiter
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many failed login attempts. Please try again later.",
  },
});

// Student registration
router.post("/register", registerLimiter, registerStudent);

// Login for student, admin and staff
router.post("/login", loginLimiter, loginUser);

// Logged-in user profile
router.get("/me", protect, getMyProfile);

export default router;
