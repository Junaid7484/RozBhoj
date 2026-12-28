import bcrypt from "bcryptjs";

import User from "../models/User.js";
import Student from "../models/Student.js";
import Mess from "../models/Mess.js";

import generateToken from "../utils/generateToken.js";

// ==========================================
// STUDENT REGISTRATION
// ==========================================

export const registerStudent = async (req, res, next) => {
  let createdUser = null;

  try {
    const {
      name,
      email,
      password,
      phone,
      studentId,
      collegeName,
      course,
      department,
      year,
      hostelName,
      roomNumber,
      messCode,
    } = req.body;

    // Required field validation
    if (
      !name ||
      !email ||
      !password ||
      !studentId ||
      !collegeName ||
      !hostelName ||
      !roomNumber ||
      !messCode
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required student details",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedStudentId = studentId.trim().toUpperCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    const existingStudent = await Student.findOne({
      studentId: normalizedStudentId,
    });

    if (existingStudent) {
      return res.status(409).json({
        success: false,
        message: "Student ID is already registered",
      });
    }

    // Verify mess code
    const mess = await Mess.findOne({
      code: messCode.trim().toUpperCase(),
      isActive: true,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Invalid or inactive mess code",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    createdUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone || "",
      role: "student",
    });

    // Create student profile
    const student = await Student.create({
      user: createdUser._id,
      studentId: normalizedStudentId,
      collegeName: collegeName.trim(),
      course: course || "",
      department: department || "",
      year: year || "",
      hostelName: hostelName.trim(),
      roomNumber: roomNumber.trim(),
      mess: mess._id,
    });

    const token = generateToken(createdUser._id);

    return res.status(201).json({
      success: true,
      message: "Student registered successfully",
      token,
      user: {
        id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
      },
      student: {
        id: student._id,
        studentId: student.studentId,
        collegeName: student.collegeName,
        hostelName: student.hostelName,
        roomNumber: student.roomNumber,
        mess: student.mess,
      },
    });
  } catch (error) {
    // Roll back user if student profile creation fails.
    if (createdUser) {
      await User.findByIdAndDelete(createdUser._id);
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or student ID already exists",
      });
    }

    next(error);
  }
};

// ==========================================
// LOGIN
// ==========================================

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id);

    let studentProfile = null;

    if (user.role === "student") {
      studentProfile = await Student.findOne({
        user: user._id,
      }).populate("mess", "name code collegeName");

      if (!studentProfile) {
        return res.status(403).json({
          success: false,
          message: "Student profile is missing. Contact administration.",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      student: studentProfile,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// GET LOGGED-IN USER
// ==========================================

export const getMyProfile = async (req, res, next) => {
  try {
    let student = null;

    if (req.user.role === "student") {
      student = await Student.findOne({
        user: req.user._id,
      }).populate("mess", "name code collegeName");
    }

    return res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
        profileImage: req.user.profileImage,
      },
      student,
    });
  } catch (error) {
    next(error);
  }
};
