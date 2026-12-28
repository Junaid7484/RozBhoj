import crypto from "crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import Attendance from "../models/Attendance.js";
import QRSession from "../models/QRSession.js";
import Student from "../models/Student.js";
import Staff from "../models/Staff.js";
import Mess from "../models/Mess.js";
import Meal from "../models/Meal.js";
import Subscription from "../models/Subscription.js";
import { createNotification } from "../utils/createNotification.js";

const MESS_TIMEZONE = "Asia/Kolkata";
const QR_EXPIRY_SECONDS = 30;

// Return current date/time information in the mess timezone.
const getMessDateTime = () => {
  const now = new Date();

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: MESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return {
    now,
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
};

const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const isMealTimeActive = (meal, currentTime) => {
  if (!meal || !meal.isActive) return false;

  const current = timeToMinutes(currentTime);
  const start = timeToMinutes(meal.startTime);
  const end = timeToMinutes(meal.endTime);

  return current >= start && current <= end;
};

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

// Check whether an admin or assigned staff member can operate this mess.
const getOperatorMess = async (messId, user) => {
  if (!mongoose.Types.ObjectId.isValid(messId)) {
    return null;
  }

  if (user.role === "admin") {
    return Mess.findOne({
      _id: messId,
      admin: user._id,
      isActive: true,
    });
  }

  if (user.role === "staff") {
    const staff = await Staff.findOne({
      user: user._id,
      mess: messId,
      status: "active",
    });

    if (!staff) return null;

    return Mess.findOne({
      _id: messId,
      isActive: true,
    });
  }

  return null;
};

// STAFF / ADMIN: Generate a rotating QR token for a meal.
export const generateAttendanceQR = async (req, res, next) => {
  try {
    const { mealType } = req.body;

    if (!["breakfast", "lunch", "dinner"].includes(mealType)) {
      return res.status(400).json({
        success: false,
        message: "Select breakfast, lunch, or dinner",
      });
    }

    const mess = await getOperatorMess(req.params.messId, req.user);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or you are not assigned to it",
      });
    }

    const { now, date, time } = getMessDateTime();

    const meal = await Meal.findOne({
      mess: mess._id,
      mealType,
      isActive: true,
    });

    if (!meal) {
      return res.status(404).json({
        success: false,
        message: "This meal is not configured or is inactive",
      });
    }

    if (!isMealTimeActive(meal, time)) {
      return res.status(400).json({
        success: false,
        message: `Attendance is only available between ${meal.startTime} and ${meal.endTime}`,
        currentTime: time,
        timezone: MESS_TIMEZONE,
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    // Create a short-lived signed QR token.
    const sessionId = new mongoose.Types.ObjectId();

    const token = jwt.sign(
      {
        sessionId: sessionId.toString(),
        messId: mess._id.toString(),
        mealId: meal._id.toString(),
        type: "mess-attendance",
      },
      process.env.JWT_SECRET,
      {
        expiresIn: QR_EXPIRY_SECONDS,
        algorithm: "HS256",
      },
    );

    const expiresAt = new Date(now.getTime() + QR_EXPIRY_SECONDS * 1000);

    await QRSession.create({
      _id: sessionId,
      mess: mess._id,
      meal: meal._id,
      tokenHash: hashToken(token),
      expiresAt,
      createdBy: req.user._id,
      isRevoked: false,
    });

    return res.status(201).json({
      success: true,
      message: "Attendance QR generated successfully",
      qrToken: token,
      expiresAt,
      expiresInSeconds: QR_EXPIRY_SECONDS,
      date,
      meal: {
        id: meal._id,
        mealType: meal.mealType,
        startTime: meal.startTime,
        endTime: meal.endTime,
      },
    });
  } catch (error) {
    next(error);
  }
};

// STUDENT: Scan QR and mark attendance.
export const markAttendance = async (req, res, next) => {
  try {
    const { qrToken } = req.body;

    if (typeof qrToken !== "string" || !qrToken.trim()) {
      return res.status(400).json({
        success: false,
        message: "QR token is required",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    let decoded;

    try {
      decoded = jwt.verify(qrToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: "QR code is invalid or expired. Scan the latest QR code.",
      });
    }

    if (
      decoded.type !== "mess-attendance" ||
      !mongoose.Types.ObjectId.isValid(decoded.sessionId) ||
      !mongoose.Types.ObjectId.isValid(decoded.messId) ||
      !mongoose.Types.ObjectId.isValid(decoded.mealId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid attendance QR code",
      });
    }

    const tokenHash = hashToken(qrToken);
    const now = new Date();

    const session = await QRSession.findOne({
      _id: decoded.sessionId,
      mess: decoded.messId,
      meal: decoded.mealId,
      tokenHash,
      isRevoked: false,
      expiresAt: { $gt: now },
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        message: "QR session expired or revoked. Scan the latest QR code.",
      });
    }

    const student = await Student.findOne({
      user: req.user._id,
      mess: decoded.messId,
      status: "active",
    });

    if (!student) {
      return res.status(403).json({
        success: false,
        message: "You are not an active student of this mess",
      });
    }

    const mess = await Mess.findOne({
      _id: decoded.messId,
      isActive: true,
    });

    if (!mess) {
      return res.status(403).json({
        success: false,
        message: "This mess is currently inactive",
      });
    }

    const meal = await Meal.findOne({
      _id: decoded.mealId,
      mess: mess._id,
      isActive: true,
    });

    if (!meal) {
      return res.status(400).json({
        success: false,
        message: "This meal is unavailable",
      });
    }

    const { date, time } = getMessDateTime();

    if (!isMealTimeActive(meal, time)) {
      return res.status(400).json({
        success: false,
        message: "The meal attendance window is closed",
        currentTime: time,
        timezone: MESS_TIMEZONE,
      });
    }

    // Require a paid subscription covering the current instant.
    const subscription = await Subscription.findOne({
      student: student._id,
      mess: mess._id,
      status: "active",
      paymentStatus: "paid",
      startDate: { $lte: now },
      endDate: { $gte: now },
    }).sort({ endDate: -1 });

    if (!subscription) {
      return res.status(403).json({
        success: false,
        message: "You need an active paid mess subscription to mark attendance",
      });
    }

    // The unique database index prevents duplicate attendance,
    // including simultaneous requests.
    const attendance = await Attendance.create({
      student: student._id,
      mess: mess._id,
      meal: meal._id,
      mealType: meal.mealType,
      date,
      markedAt: now,
      markedBy: req.user._id,
      method: "qr",
      status: "present",
    });

    // Notify the student after successful attendance recording.
    try {
      await createNotification({
        recipient: req.user._id,
        mess: mess._id,
        createdBy: req.user._id,
        title: "Attendance Recorded",
        message: `Your ${meal.mealType} attendance has been successfully recorded for ${date}.`,
        type: "attendance",
        data: {
          attendanceId: attendance._id.toString(),
          mealType: meal.mealType,
          date,
          markedAt: attendance.markedAt,
          status: attendance.status,
        },
      });
    } catch (notificationError) {
      // Attendance must remain successful even if notification fails.
      console.error(
        "Attendance notification failed:",
        notificationError.message,
      );
    }

    return res.status(201).json({
      success: true,
      message: "Attendance marked successfully",
      attendance: {
        id: attendance._id,
        date: attendance.date,
        mealType: attendance.mealType,
        markedAt: attendance.markedAt,
        status: attendance.status,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance already marked for this meal today",
      });
    }

    next(error);
  }
};

// ADMIN / STAFF: View attendance for a mess and date.
export const getMessAttendance = async (req, res, next) => {
  try {
    const mess = await getOperatorMess(req.params.messId, req.user);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const { date: today } = getMessDateTime();
    const date = req.query.date || today;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format",
      });
    }

    const filter = {
      mess: mess._id,
      date,
      status: "present",
    };

    if (req.query.mealType) {
      if (!["breakfast", "lunch", "dinner"].includes(req.query.mealType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid mealType",
        });
      }

      filter.mealType = req.query.mealType;
    }

    const attendance = await Attendance.find(filter)
      .populate({
        path: "student",
        select: "studentId hostelName roomNumber user",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate("meal", "mealType startTime endTime")
      .sort({ markedAt: -1 })
      .lean();

    const summary = {
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      total: attendance.length,
    };

    for (const record of attendance) {
      summary[record.mealType] += 1;
    }

    return res.status(200).json({
      success: true,
      mess: mess.name,
      date,
      timezone: MESS_TIMEZONE,
      summary,
      count: attendance.length,
      attendance,
    });
  } catch (error) {
    next(error);
  }
};

// STUDENT: View their own attendance history.
export const getMyAttendance = async (req, res, next) => {
  try {
    const student = await Student.findOne({
      user: req.user._id,
      status: "active",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found",
      });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20),
    );

    const [attendance, total] = await Promise.all([
      Attendance.find({
        student: student._id,
        mess: student.mess,
        status: "present",
      })
        .populate("meal", "mealType")
        .sort({ date: -1, markedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Attendance.countDocuments({
        student: student._id,
        mess: student.mess,
        status: "present",
      }),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      attendance,
    });
  } catch (error) {
    next(error);
  }
};

// ADMIN: Get attendance reports for a mess over a date range.
export const getAdminAttendanceReport = async (req, res, next) => {
  try {
    const mess = await getOperatorMess(req.params.messId, req.user);

    if (!mess || req.user.role !== "admin") {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const { date: today } = getMessDateTime();

    const startDate = req.query.startDate || today;
    const endDate = req.query.endDate || today;
    const mealType = req.query.mealType;

    const isValidDate = (value) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

      const parsed = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === value
      );
    };

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Dates must be valid and use YYYY-MM-DD format",
      });
    }

    if (startDate > endDate) {
      return res.status(400).json({
        success: false,
        message: "startDate cannot be after endDate",
      });
    }

    const rangeDays =
      (new Date(`${endDate}T00:00:00.000Z`) -
        new Date(`${startDate}T00:00:00.000Z`)) /
      (1000 * 60 * 60 * 24);

    if (rangeDays > 365) {
      return res.status(400).json({
        success: false,
        message: "Report range cannot exceed 366 days",
      });
    }

    if (mealType && !["breakfast", "lunch", "dinner"].includes(mealType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mealType",
      });
    }

    const filter = {
      mess: mess._id,
      date: {
        $gte: startDate,
        $lte: endDate,
      },
      status: "present",
    };

    if (mealType) {
      filter.mealType = mealType;
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 50),
    );

    const [summaryResults, total, attendance] = await Promise.all([
      Attendance.aggregate([
        { $match: filter },
        {
          $group: {
            _id: {
              date: "$date",
              mealType: "$mealType",
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.date": 1 } },
      ]),

      Attendance.countDocuments(filter),

      Attendance.find(filter)
        .populate({
          path: "student",
          select: "studentId hostelName roomNumber user",
          populate: {
            path: "user",
            select: "name email phone",
          },
        })
        .populate("meal", "mealType startTime endTime")
        .populate("markedBy", "name email role")
        .sort({ date: -1, markedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const summary = {
      total: 0,
      breakfast: 0,
      lunch: 0,
      dinner: 0,
    };

    const dailyMap = new Map();

    for (const item of summaryResults) {
      const date = item._id.date;
      const type = item._id.mealType;
      const count = item.count;

      summary.total += count;
      summary[type] += count;

      if (!dailyMap.has(date)) {
        dailyMap.set(date, {
          date,
          total: 0,
          breakfast: 0,
          lunch: 0,
          dinner: 0,
        });
      }

      const daily = dailyMap.get(date);
      daily.total += count;
      daily[type] += count;
    }

    return res.status(200).json({
      success: true,
      mess: mess.name,
      timezone: MESS_TIMEZONE,
      filters: {
        startDate,
        endDate,
        mealType: mealType || "all",
      },
      summary,
      dailyReports: Array.from(dailyMap.values()),
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
      attendance,
    });
  } catch (error) {
    next(error);
  }
};

// ADMIN: Get student-wise attendance analytics for a mess.
export const getStudentAttendanceAnalytics = async (req, res, next) => {
  try {
    const mess = await getOperatorMess(req.params.messId, req.user);

    if (!mess || req.user.role !== "admin") {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const { date: today } = getMessDateTime();

    const startDate = req.query.startDate || today;
    const endDate = req.query.endDate || today;

    const isValidDate = (value) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

      const parsed = new Date(`${value}T00:00:00.000Z`);

      return (
        !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().slice(0, 10) === value
      );
    };

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Dates must be valid and use YYYY-MM-DD format",
      });
    }

    if (startDate > endDate) {
      return res.status(400).json({
        success: false,
        message: "startDate cannot be after endDate",
      });
    }

    const rangeDays =
      (new Date(`${endDate}T00:00:00.000Z`) -
        new Date(`${startDate}T00:00:00.000Z`)) /
      (1000 * 60 * 60 * 24);

    if (rangeDays > 365) {
      return res.status(400).json({
        success: false,
        message: "Analytics range cannot exceed 366 days",
      });
    }

    const lowAttendanceThreshold = Number(
      req.query.lowAttendanceThreshold ?? 75,
    );

    if (
      !Number.isFinite(lowAttendanceThreshold) ||
      lowAttendanceThreshold < 0 ||
      lowAttendanceThreshold > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Low attendance threshold must be between 0 and 100",
      });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 50),
    );

    const startBoundary = new Date(`${startDate}T00:00:00.000Z`);
    const endBoundary = new Date(`${endDate}T23:59:59.999Z`);

    const [students, meals, subscriptions, attendanceCounts] =
      await Promise.all([
        Student.find({
          mess: mess._id,
          status: "active",
        })
          .populate("user", "name email phone")
          .sort({ studentId: 1 })
          .lean(),

        Meal.find({
          mess: mess._id,
          isActive: true,
        })
          .select("mealType")
          .lean(),

        Subscription.find({
          mess: mess._id,
          paymentStatus: "paid",
          status: { $in: ["active", "expired"] },
          startDate: { $lte: endBoundary },
          endDate: { $gte: startBoundary },
        })
          .select("student startDate endDate")
          .lean(),

        Attendance.aggregate([
          {
            $match: {
              mess: mess._id,
              status: "present",
              date: {
                $gte: startDate,
                $lte: endDate,
              },
            },
          },
          {
            $group: {
              _id: {
                student: "$student",
                mealType: "$mealType",
              },
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

    const activeMealTypes = meals.map((meal) => meal.mealType);
    const attendanceMap = new Map();

    for (const item of attendanceCounts) {
      const studentId = item._id.student.toString();

      if (!attendanceMap.has(studentId)) {
        attendanceMap.set(studentId, {
          breakfast: 0,
          lunch: 0,
          dinner: 0,
          total: 0,
        });
      }

      const studentAttendance = attendanceMap.get(studentId);

      studentAttendance[item._id.mealType] += item.count;
      studentAttendance.total += item.count;
    }

    const subscriptionMap = new Map();

    for (const subscription of subscriptions) {
      const studentId = subscription.student.toString();

      if (!subscriptionMap.has(studentId)) {
        subscriptionMap.set(studentId, []);
      }

      subscriptionMap.get(studentId).push({
        startDate: subscription.startDate,
        endDate: subscription.endDate,
      });
    }

    // Generate each date in the requested range.
    const dates = [];
    const currentDate = new Date(startBoundary);

    while (currentDate <= new Date(`${endDate}T00:00:00.000Z`)) {
      dates.push(currentDate.toISOString().slice(0, 10));
      currentDate.setUTCDate(currentDate.getUTCDate() + 1);
    }

    const analytics = students.map((student) => {
      const studentId = student._id.toString();
      const studentSubscriptions = subscriptionMap.get(studentId) || [];

      const counts = attendanceMap.get(studentId) || {
        breakfast: 0,
        lunch: 0,
        dinner: 0,
        total: 0,
      };

      let eligibleDays = 0;

      for (const date of dates) {
        const dateStart = new Date(`${date}T00:00:00.000Z`);
        const dateEnd = new Date(`${date}T23:59:59.999Z`);

        const covered = studentSubscriptions.some((subscription) => {
          return (
            subscription.startDate <= dateEnd &&
            subscription.endDate >= dateStart
          );
        });

        if (covered) eligibleDays += 1;
      }

      const expectedMeals = eligibleDays * activeMealTypes.length;

      const attendancePercentage =
        expectedMeals > 0
          ? Number(
              Math.min(100, (counts.total / expectedMeals) * 100).toFixed(2),
            )
          : 0;

      return {
        student: {
          _id: student._id,
          name: student.user?.name || "Student",
          email: student.user?.email || "",
          phone: student.user?.phone || "",
          studentId: student.studentId,
          hostelName: student.hostelName,
          roomNumber: student.roomNumber,
        },
        eligibleDays,
        expectedMeals,
        totalAttendance: counts.total,
        breakfast: counts.breakfast,
        lunch: counts.lunch,
        dinner: counts.dinner,
        attendancePercentage,
        isLowAttendance:
          expectedMeals > 0 && attendancePercentage < lowAttendanceThreshold,
      };
    });

    const totalStudents = analytics.length;

    const studentsWithEligibleMeals = analytics.filter(
      (item) => item.expectedMeals > 0,
    );

    const lowAttendanceStudents = analytics.filter(
      (item) => item.isLowAttendance,
    );

    const totalExpectedMeals = analytics.reduce(
      (sum, item) => sum + item.expectedMeals,
      0,
    );

    const totalPresentMeals = analytics.reduce(
      (sum, item) => sum + item.totalAttendance,
      0,
    );

    const averageAttendance =
      totalExpectedMeals > 0
        ? Number(
            Math.min(
              100,
              (totalPresentMeals / totalExpectedMeals) * 100,
            ).toFixed(2),
          )
        : 0;

    const search = String(req.query.search || "")
      .trim()
      .toLowerCase();

    const filteredAnalytics = analytics.filter((item) => {
      if (!search) return true;

      return (
        item.student.name.toLowerCase().includes(search) ||
        item.student.studentId.toLowerCase().includes(search) ||
        String(item.student.roomNumber || "")
          .toLowerCase()
          .includes(search)
      );
    });

    filteredAnalytics.sort(
      (a, b) => a.attendancePercentage - b.attendancePercentage,
    );

    const total = filteredAnalytics.length;

    const paginatedAnalytics = filteredAnalytics.slice(
      (page - 1) * limit,
      page * limit,
    );

    return res.status(200).json({
      success: true,
      mess: mess.name,
      timezone: MESS_TIMEZONE,
      filters: {
        startDate,
        endDate,
        lowAttendanceThreshold,
        search,
      },
      summary: {
        totalStudents,
        studentsWithEligibleMeals: studentsWithEligibleMeals.length,
        lowAttendanceStudents: lowAttendanceStudents.length,
        totalExpectedMeals,
        totalPresentMeals,
        averageAttendance,
      },
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
      students: paginatedAnalytics,
    });
  } catch (error) {
    next(error);
  }
};
