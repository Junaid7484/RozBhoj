import crypto from "crypto";
import Mess from "../models/Mess.js";
import Meal from "../models/Meal.js";
import Student from "../models/Student.js";
import Staff from "../models/Staff.js";

// Generate a unique registration code for a mess.
const generateMessCode = () => {
  return `MESS-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
};

// Create a new mess.
export const createMess = async (req, res, next) => {
  try {
    const { name, collegeName, address, contactNumber } = req.body;

    if (!name?.trim() || !collegeName?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Mess name and college name are required",
      });
    }

    let code;
    let exists = true;

    while (exists) {
      code = generateMessCode();
      exists = await Mess.exists({ code });
    }

    const mess = await Mess.create({
      name: name.trim(),
      code,
      collegeName: collegeName.trim(),
      address: address?.trim() || "",
      contactNumber: contactNumber?.trim() || "",
      admin: req.user._id,
      isActive: true,
    });

    const defaultMeals = [
      {
        mess: mess._id,
        mealType: "breakfast",
        startTime: "07:00",
        endTime: "09:00",
        isActive: true,
        sortOrder: 1,
      },
      {
        mess: mess._id,
        mealType: "lunch",
        startTime: "12:00",
        endTime: "14:00",
        isActive: true,
        sortOrder: 2,
      },
      {
        mess: mess._id,
        mealType: "dinner",
        startTime: "19:00",
        endTime: "21:00",
        isActive: true,
        sortOrder: 3,
      },
    ];

    await Meal.insertMany(defaultMeals);

    return res.status(201).json({
      success: true,
      message: "Mess created successfully",
      mess,
      registrationCode: code,
      defaultMeals,
    });
  } catch (error) {
    next(error);
  }
};

// Get all messes created by the logged-in admin.
export const getMyMesses = async (req, res, next) => {
  try {
    const messes = await Mess.find({
      admin: req.user._id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: messes.length,
      messes,
    });
  } catch (error) {
    next(error);
  }
};

// Get one mess owned by the logged-in admin.
export const getMessById = async (req, res, next) => {
  try {
    const mess = await Mess.findOne({
      _id: req.params.messId,
      admin: req.user._id,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found",
      });
    }

    return res.status(200).json({
      success: true,
      mess,
    });
  } catch (error) {
    next(error);
  }
};

// Update mess details.
export const updateMess = async (req, res, next) => {
  try {
    const allowedFields = ["name", "collegeName", "address", "contactNumber"];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return res.status(400).json({
            success: false,
            message: `${field} must be a string`,
          });
        }

        updates[field] = req.body[field].trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const mess = await Mess.findOneAndUpdate(
      {
        _id: req.params.messId,
        admin: req.user._id,
      },
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Mess updated successfully",
      mess,
    });
  } catch (error) {
    next(error);
  }
};

// Activate or deactivate a mess.
export const updateMessStatus = async (req, res, next) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false",
      });
    }

    const mess = await Mess.findOneAndUpdate(
      {
        _id: req.params.messId,
        admin: req.user._id,
      },
      { $set: { isActive } },
      { new: true, runValidators: true },
    );

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Mess ${isActive ? "activated" : "deactivated"} successfully`,
      mess,
    });
  } catch (error) {
    next(error);
  }
};

// Get meal schedules.
// Students can view only their assigned mess.
// Admins can view only their own mess.

export const getMealSchedules = async (req, res, next) => {
  try {
    const { messId } = req.params;
    let mess = null;

    if (req.user.role === "student") {
      const student = await Student.findOne({
        user: req.user._id,
        mess: messId,
        status: "active",
      });

      if (!student) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this mess",
        });
      }

      mess = await Mess.findOne({
        _id: messId,
        isActive: true,
      });
    } else if (req.user.role === "staff") {
      const staff = await Staff.findOne({
        user: req.user._id,
        mess: messId,
        status: "active",
      });

      if (!staff) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this mess",
        });
      }

      mess = await Mess.findOne({
        _id: messId,
        isActive: true,
      });
    } else if (req.user.role === "admin") {
      mess = await Mess.findOne({
        _id: messId,
        admin: req.user._id,
        isActive: true,
      });
    }

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Active mess not found",
      });
    }

    const meals = await Meal.find({
      mess: mess._id,
    }).sort({ sortOrder: 1 });

    return res.status(200).json({
      success: true,
      count: meals.length,
      meals,
    });
  } catch (error) {
    next(error);
  }
};

// Update meal schedules.
// Only the admin who owns the mess can update schedules.
export const updateMealSchedule = async (req, res, next) => {
  try {
    const mess = await Mess.findOne({
      _id: req.params.messId,
      admin: req.user._id,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or you are not authorized",
      });
    }

    const mealUpdates = Array.isArray(req.body.meals)
      ? req.body.meals
      : [req.body];

    if (mealUpdates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one meal schedule is required",
      });
    }

    const allowedMealTypes = ["breakfast", "lunch", "dinner"];
    const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;
    const updatedMeals = [];

    for (const item of mealUpdates) {
      const { mealType, startTime, endTime, isActive } = item;

      if (!allowedMealTypes.includes(mealType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid meal type",
        });
      }

      if (
        !timePattern.test(startTime || "") ||
        !timePattern.test(endTime || "")
      ) {
        return res.status(400).json({
          success: false,
          message: "Meal times must use HH:mm format",
        });
      }

      if (startTime >= endTime) {
        return res.status(400).json({
          success: false,
          message: "End time must be later than start time",
        });
      }

      if (isActive !== undefined && typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be true or false",
        });
      }

      const updateFields = {
        startTime,
        endTime,
      };

      if (isActive !== undefined) {
        updateFields.isActive = isActive;
      }

      const meal = await Meal.findOneAndUpdate(
        {
          mess: mess._id,
          mealType,
        },
        { $set: updateFields },
        {
          new: true,
          runValidators: true,
        },
      );

      if (!meal) {
        return res.status(404).json({
          success: false,
          message: `${mealType} schedule not found`,
        });
      }

      updatedMeals.push(meal);
    }

    return res.status(200).json({
      success: true,
      message: "Meal schedule updated successfully",
      meals: updatedMeals,
    });
  } catch (error) {
    next(error);
  }
};
