import mongoose from "mongoose";

import Complaint from "../models/Complaint.js";
import Student from "../models/Student.js";
import Mess from "../models/Mess.js";

const VALID_CATEGORIES = [
  "food_quality",
  "food_quantity",
  "cleanliness",
  "staff_behavior",
  "meal_timing",
  "payment",
  "other",
];

const VALID_STATUSES = ["pending", "in_progress", "resolved", "rejected"];

// STUDENT: Submit complaint
export const createComplaint = async (req, res) => {
  try {
    const { category, subject, description } = req.body;

    if (!category || !subject?.trim() || !description?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Category, subject and description are required.",
      });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint category.",
      });
    }

    const student = await Student.findOne({
      user: req.user._id,
      status: "active",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found.",
      });
    }

    if (!student.mess) {
      return res.status(400).json({
        success: false,
        message: "You are not assigned to a mess.",
      });
    }

    const mess = await Mess.findOne({
      _id: student.mess,
      isActive: true,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Your assigned mess is unavailable.",
      });
    }

    const complaint = await Complaint.create({
      student: student._id,
      mess: mess._id,
      category,
      subject: subject.trim(),
      description: description.trim(),
    });

    return res.status(201).json({
      success: true,
      message: "Complaint submitted successfully.",
      complaint,
    });
  } catch (error) {
    console.error("Create complaint error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit complaint.",
    });
  }
};

// STUDENT: Get own complaints
export const getMyComplaints = async (req, res) => {
  try {
    const student = await Student.findOne({
      user: req.user._id,
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found.",
      });
    }

    const complaints = await Complaint.find({
      student: student._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: complaints.length,
      complaints,
    });
  } catch (error) {
    console.error("Get my complaints error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch complaints.",
    });
  }
};

// ADMIN: Get complaints belonging to own mess
export const getMessComplaints = async (req, res) => {
  try {
    const { messId } = req.params;
    const { status } = req.query;

    if (!mongoose.Types.ObjectId.isValid(messId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mess ID.",
      });
    }

    const mess = await Mess.findOne({
      _id: messId,
      admin: req.user._id,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied.",
      });
    }

    const filter = { mess: mess._id };

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid complaint status.",
        });
      }

      filter.status = status;
    }

    const complaints = await Complaint.find(filter)
      .populate({
        path: "student",
        select: "studentId course department year hostelName roomNumber",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: complaints.length,
      complaints,
    });
  } catch (error) {
    console.error("Get mess complaints error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch mess complaints.",
    });
  }
};

// ADMIN: Update complaint status and reply
export const updateComplaint = async (req, res) => {
  try {
    const { complaintId } = req.params;
    const { status, adminReply } = req.body;

    if (!mongoose.Types.ObjectId.isValid(complaintId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint ID.",
      });
    }

    if (status !== undefined && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid complaint status.",
      });
    }

    if (
      adminReply !== undefined &&
      (typeof adminReply !== "string" || adminReply.length > 2000)
    ) {
      return res.status(400).json({
        success: false,
        message: "Admin reply must be a string of at most 2000 characters.",
      });
    }

    const complaint = await Complaint.findById(complaintId);

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found.",
      });
    }

    const mess = await Mess.findOne({
      _id: complaint.mess,
      admin: req.user._id,
    });

    if (!mess) {
      return res.status(403).json({
        success: false,
        message: "You cannot manage this complaint.",
      });
    }

    if (status !== undefined) {
      complaint.status = status;
    }

    if (adminReply !== undefined) {
      complaint.adminReply = adminReply.trim();
      complaint.repliedBy = req.user._id;
      complaint.repliedAt = new Date();
    }

    await complaint.save();

    return res.status(200).json({
      success: true,
      message: "Complaint updated successfully.",
      complaint,
    });
  } catch (error) {
    console.error("Update complaint error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update complaint.",
    });
  }
};
