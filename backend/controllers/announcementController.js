import mongoose from "mongoose";

import Mess from "../models/Mess.js";
import Student from "../models/Student.js";
import { createBulkNotifications } from "../utils/createNotification.js";

// Send announcement to all active students of an admin-owned mess.
export const sendMessAnnouncement = async (req, res) => {
  try {
    const { messId } = req.params;
    const { title, message } = req.body;

    if (!mongoose.Types.ObjectId.isValid(messId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mess ID.",
      });
    }

    if (
      !title ||
      !message ||
      typeof title !== "string" ||
      typeof message !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Title and message are required.",
      });
    }

    if (title.trim().length > 120) {
      return res.status(400).json({
        success: false,
        message: "Title cannot exceed 120 characters.",
      });
    }

    if (message.trim().length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 2000 characters.",
      });
    }

    // Verify mess ownership.
    const mess = await Mess.findOne({
      _id: messId,
      admin: req.user._id,
      isActive: true,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied.",
      });
    }

    // Find active students belonging to this mess.
    const students = await Student.find({
      mess: messId,
      status: "active",
    }).select("user");

    const recipients = students.map((student) => student.user).filter(Boolean);

    if (recipients.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No active students found for this mess.",
        sentCount: 0,
      });
    }

    const notifications = await createBulkNotifications({
      recipients,
      title: title.trim(),
      message: message.trim(),
      type: "announcement",
      mess: messId,
      createdBy: req.user._id,
      data: {
        messName: mess.name,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Announcement sent successfully.",
      sentCount: notifications.length,
    });
  } catch (error) {
    console.error("Send announcement error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to send announcement.",
    });
  }
};
