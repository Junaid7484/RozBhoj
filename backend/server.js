import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/authRoutes.js";
import messRoutes from "./routes/messRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import menuRoutes from "./routes/menuRoutes.js";
import complaintRoutes from "./routes/complaintRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import adminDashboardRoutes from "./routes/adminDashboardRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import announcementRoutes from "./routes/announcementRoutes.js";

import connectDB from "./config/database.js";
import processExpiredSubscriptions from "./services/subscriptionExpiryService.js";

dotenv.config();

const app = express();

// CORS configuration
const allowedOrigins = [
  process.env.CLIENT_URL,
  process.env.MOBILE_APP_URL,
  "http://localhost:8081",
  "http://localhost:8082",
  "http://127.0.0.1:8081",
  "http://127.0.0.1:8082",
  "http://localhost:5173",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (e.g. native mobile apps).
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Security middleware
app.use(helmet());

// Request logging
app.use(morgan("dev"));

// Body parsing
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// General API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many API requests. Please try again later.",
  },
});

app.use("/api", apiLimiter);

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/messes", messRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/menus", menuRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/announcements", announcementRoutes);

// Server health check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to RozBhoj API",
    version: "1.0.0",
  });
});

// API health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "RozBhoj API is running",
    database: "Connected",
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err);

  res.status(err.status || 500).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? "Internal server error"
        : err.message,
  });
});

const PORT = process.env.PORT || 5000;

// Subscription expiry scheduler
const EXPIRY_CHECK_INTERVAL = 5 * 60 * 1000;

let expiryCheckRunning = false;

const runExpiryCheck = async () => {
  if (expiryCheckRunning) {
    console.log("Subscription expiry check already running. Skipping.");
    return;
  }

  expiryCheckRunning = true;

  try {
    const result = await processExpiredSubscriptions();

    console.log("Subscription expiry check completed:", result);
  } catch (error) {
    console.error("Subscription expiry check failed:", error.message);
  } finally {
    expiryCheckRunning = false;
  }
};

const startServer = async () => {
  try {
    await connectDB();

    console.log("MongoDB connected successfully.");

    // Run the first check immediately.
    await runExpiryCheck();

    // Repeat the check every five minutes.
    setInterval(runExpiryCheck, EXPIRY_CHECK_INTERVAL);

    app.listen(PORT, () => {
      console.log(`RozBhoj server running on port ${PORT}`);
      console.log("Subscription expiry scheduler is active.");
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
