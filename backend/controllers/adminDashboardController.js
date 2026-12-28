import Mess from "../models/Mess.js";
import User from "../models/User.js";
import Student from "../models/Student.js";
import Staff from "../models/Staff.js";
import Subscription from "../models/Subscription.js";
import Attendance from "../models/Attendance.js";

const getTodayDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

// GET /api/admin/dashboard
export const getAdminDashboard = async (req, res) => {
  try {
    const messes = await Mess.find({
      admin: req.user._id,
    }).select("_id name code isActive");

    const messIds = messes.map((mess) => mess._id);

    if (messIds.length === 0) {
      return res.status(200).json({
        success: true,
        dashboard: {
          totalMesses: 0,
          totalStudents: 0,
          totalStaff: 0,
          activeSubscriptions: 0,
          todayAttendance: {
            total: 0,
            breakfast: 0,
            lunch: 0,
            dinner: 0,
          },
          messes: [],
        },
      });
    }

    const today = getTodayDate();
    const now = new Date();

    const [
      totalStudents,
      totalStaff,
      activeSubscriptions,
      breakfastAttendance,
      lunchAttendance,
      dinnerAttendance,
      messAttendance,
    ] = await Promise.all([
      Student.countDocuments({
        mess: { $in: messIds },
        status: "active",
      }),

      Staff.countDocuments({
        mess: { $in: messIds },
        status: "active",
      }),

      Subscription.countDocuments({
        mess: { $in: messIds },
        status: "active",
        paymentStatus: "paid",
        startDate: { $lte: now },
        endDate: { $gte: now },
      }),

      Attendance.countDocuments({
        mess: { $in: messIds },
        date: today,
        mealType: "breakfast",
        status: "present",
      }),

      Attendance.countDocuments({
        mess: { $in: messIds },
        date: today,
        mealType: "lunch",
        status: "present",
      }),

      Attendance.countDocuments({
        mess: { $in: messIds },
        date: today,
        mealType: "dinner",
        status: "present",
      }),

      Attendance.countDocuments({
        mess: { $in: messIds },
        date: today,
        status: "present",
      }),
    ]);

    return res.status(200).json({
      success: true,
      dashboard: {
        totalMesses: messes.length,
        totalStudents,
        totalStaff,
        activeSubscriptions,
        todayAttendance: {
          total: messAttendance,
          breakfast: breakfastAttendance,
          lunch: lunchAttendance,
          dinner: dinnerAttendance,
        },
        messes,
      },
    });
  } catch (error) {
    console.error("Admin dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load admin dashboard",
    });
  }
};
