import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import connectDB from "../config/database.js";

import User from "../models/User.js";
import Student from "../models/Student.js";
import Mess from "../models/Mess.js";
import Meal from "../models/Meal.js";
import Attendance from "../models/Attendance.js";
import QRSession from "../models/QRSession.js";
import Subscription from "../models/Subscription.js";
import AuditLog from "../models/AuditLog.js";
import Staff from "../models/Staff.js";
import Menu from "../models/Menu.js";

const models = [
  User,
  Student,
  Mess,
  Meal,
  Attendance,
  QRSession,
  Subscription,
  AuditLog,
  Staff,
  Menu,
];

const checkModels = async () => {
  try {
    await connectDB();

    console.log("\nROZBHOJ DATABASE MODEL CHECK\n");

    for (const model of models) {
      await model.createIndexes();
      console.log(`✓ ${model.modelName} loaded and indexed`);
    }

    console.log("\nAll models and indexes created successfully.");
  } catch (error) {
    console.error("\nDatabase model check failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

checkModels();
