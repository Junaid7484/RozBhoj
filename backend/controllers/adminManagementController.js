import bcrypt from "bcryptjs";
import crypto from "crypto";

import Mess from "../models/Mess.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import Staff from "../models/Staff.js";

// Verify that the mess belongs to the logged-in admin.
const getAdminMess = async (messId, adminId) => {
  return Mess.findOne({
    _id: messId,
    admin: adminId,
  });
};

// Escape special characters before using search text in a regex.
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// GET STUDENTS
export const getMessStudents = async (req, res, next) => {
  try {
    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10),
    );

    const search = String(req.query.search || "").trim();
    const status = String(req.query.status || "").toLowerCase();

    const filter = { mess: mess._id };

    if (status) {
      if (!["active", "inactive", "graduated"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid student status filter",
        });
      }

      filter.status = status;
    }

    if (search) {
      const safeSearch = escapeRegex(search);

      const matchingUsers = await User.find({
        $or: [
          { name: { $regex: safeSearch, $options: "i" } },
          { email: { $regex: safeSearch, $options: "i" } },
        ],
      }).select("_id");

      const userIds = matchingUsers.map((user) => user._id);

      filter.$or = [
        { studentId: { $regex: safeSearch, $options: "i" } },
        { user: { $in: userIds } },
      ];
    }

    const [students, total] = await Promise.all([
      Student.find(filter)
        .populate("user", "name email phone isActive")
        .populate("mess", "name code")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Student.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: students.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      students,
    });
  } catch (error) {
    next(error);
  }
};

// ACTIVATE OR DEACTIVATE A STUDENT
export const updateStudentStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const student = await Student.findOne({
      _id: req.params.studentId,
      mess: mess._id,
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found in this mess",
      });
    }

    const user = await User.findById(student.user);

    if (!user || user.role !== "student") {
      return res.status(404).json({
        success: false,
        message: "Student account not found",
      });
    }

    user.isActive = isActive;
    await user.save();

    // Do not overwrite a graduated student's academic status.
    if (student.status !== "graduated") {
      student.status = isActive ? "active" : "inactive";
      await student.save();
    }

    return res.status(200).json({
      success: true,
      message: `Student ${isActive ? "activated" : "deactivated"} successfully`,
      student: {
        id: student._id,
        studentId: student.studentId,
        status: student.status,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

// CREATE STAFF ACCOUNT
export const createMessStaff = async (req, res, next) => {
  let createdUser = null;

  try {
    const { name, email, password, phone, designation } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters",
      });
    }

    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    let employeeId;
    let employeeExists = true;

    while (employeeExists) {
      employeeId = `EMP-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

      employeeExists = await Staff.exists({ employeeId });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    createdUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: typeof phone === "string" ? phone.trim() : "",
      role: "staff",
      isActive: true,
      isEmailVerified: false,
    });

    const staff = await Staff.create({
      user: createdUser._id,
      mess: mess._id,
      employeeId,
      designation:
        typeof designation === "string" && designation.trim()
          ? designation.trim()
          : "Mess Staff",
      status: "active",
    });

    return res.status(201).json({
      success: true,
      message: "Staff account created successfully",
      staff: {
        id: staff._id,
        employeeId: staff.employeeId,
        designation: staff.designation,
        status: staff.status,
        mess: mess._id,
        user: {
          id: createdUser._id,
          name: createdUser.name,
          email: createdUser.email,
          phone: createdUser.phone,
          role: createdUser.role,
        },
      },
    });
  } catch (error) {
    // Remove the newly created account if staff profile creation fails.
    if (createdUser?._id) {
      await User.findByIdAndDelete(createdUser._id).catch(() => {});
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Duplicate email or employee ID",
      });
    }

    next(error);
  }
};

// GET STAFF MEMBERS
export const getMessStaff = async (req, res, next) => {
  try {
    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const staff = await Staff.find({
      mess: mess._id,
    })
      .populate("user", "name email phone isActive")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: staff.length,
      staff,
    });
  } catch (error) {
    next(error);
  }
};

// ACTIVATE OR DEACTIVATE STAFF
export const updateStaffStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const staff = await Staff.findOne({
      _id: req.params.staffId,
      mess: mess._id,
    });

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found",
      });
    }

    const user = await User.findById(staff.user);

    if (!user || user.role !== "staff") {
      return res.status(404).json({
        success: false,
        message: "Staff account not found",
      });
    }

    user.isActive = isActive;
    staff.status = isActive ? "active" : "inactive";

    await Promise.all([user.save(), staff.save()]);

    return res.status(200).json({
      success: true,
      message: `Staff ${isActive ? "activated" : "deactivated"} successfully`,
      staff: {
        id: staff._id,
        employeeId: staff.employeeId,
        status: staff.status,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};
