import mongoose from "mongoose";

import Mess from "../models/Mess.js";
import Student from "../models/Student.js";
import Subscription from "../models/Subscription.js";
import { createNotification } from "../utils/createNotification.js";

// Send a notification without failing the main subscription operation.
const notifySubscription = async ({
  studentUserId,
  messId,
  createdBy,
  title,
  message,
  subscription,
}) => {
  if (!studentUserId) return;

  try {
    await createNotification({
      recipient: studentUserId,
      mess: messId,
      createdBy: createdBy || null,
      title,
      message,
      type: "subscription",
      data: {
        subscriptionId: subscription._id.toString(),
        planName: subscription.planName,
        amount: subscription.amount,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
      },
    });
  } catch (error) {
    console.error("Subscription notification failed:", error.message);
  }
};

// Verify mess ownership.
const getAdminMess = async (messId, adminId) => {
  if (!mongoose.Types.ObjectId.isValid(messId)) return null;

  return Mess.findOne({
    _id: messId,
    admin: adminId,
  });
};

// Add one calendar month, preserving the day where possible.
const addOneMonth = (date) => {
  const result = new Date(date);
  const originalDay = result.getUTCDate();

  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 1);

  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();

  result.setUTCDate(Math.min(originalDay, lastDay));
  return result;
};

// Calculate the effective subscription status.
const getEffectiveStatus = (subscription) => {
  const now = new Date();

  if (subscription.status === "cancelled") {
    return "cancelled";
  }

  if (subscription.paymentStatus !== "paid") {
    return "pending";
  }

  if (now < new Date(subscription.startDate)) {
    return "pending";
  }

  if (now > new Date(subscription.endDate)) {
    return "expired";
  }

  return "active";
};

// ADMIN: Create a subscription for a student.
export const createSubscription = async (req, res, next) => {
  try {
    const {
      studentId,
      planName,
      amount,
      startDate,
      paymentStatus = "unpaid",
      paymentMethod = "manual",
      transactionId,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.messId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid mess ID",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({
        success: false,
        message: "A valid student profile ID is required",
      });
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be a number greater than zero",
      });
    }

    if (!["paid", "unpaid"].includes(paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: "paymentStatus must be paid or unpaid",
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
      _id: studentId,
      mess: mess._id,
      status: "active",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student not found in this mess",
      });
    }

    const parsedStartDate = startDate
      ? new Date(`${startDate}T00:00:00.000Z`)
      : new Date();

    if (Number.isNaN(parsedStartDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid startDate",
      });
    }

    // Normalize start date to UTC midnight.
    parsedStartDate.setUTCHours(0, 0, 0, 0);

    const endDate = addOneMonth(parsedStartDate);
    endDate.setUTCMilliseconds(endDate.getUTCMilliseconds() - 1);

    // Do not allow overlapping active or pending paid subscriptions.
    const overlapping = await Subscription.findOne({
      student: student._id,
      mess: mess._id,
      status: { $ne: "cancelled" },
      startDate: { $lte: endDate },
      endDate: { $gte: parsedStartDate },
    });

    if (overlapping) {
      return res.status(409).json({
        success: false,
        message: "This student already has a subscription covering these dates",
      });
    }

    const subscription = await Subscription.create({
      student: student._id,
      mess: mess._id,
      planName:
        typeof planName === "string" && planName.trim()
          ? planName.trim()
          : "Monthly Mess Subscription",
      amount,
      currency: "INR",
      startDate: parsedStartDate,
      endDate,
      status: paymentStatus === "paid" ? "active" : "pending",
      paymentStatus,
      paymentMethod,
      transactionId: transactionId || undefined,
      paidAt: paymentStatus === "paid" ? new Date() : undefined,
      createdBy: req.user._id,
    });

    // Notify the student if the subscription was created as paid.
    if (paymentStatus === "paid") {
      await notifySubscription({
        studentUserId: student.user,
        messId: mess._id,
        createdBy: req.user._id,
        title: "Subscription Activated",
        message: `Your ${subscription.planName} subscription has been activated successfully.`,
        subscription,
      });
    }

    return res.status(201).json({
      success: true,
      message: "Subscription created successfully",
      subscription,
      effectiveStatus: getEffectiveStatus(subscription),
    });
  } catch (error) {
    next(error);
  }
};

// ADMIN: List subscriptions for a mess.
export const getMessSubscriptions = async (req, res, next) => {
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

    const filter = { mess: mess._id };

    if (req.query.status) {
      if (
        !["pending", "active", "expired", "cancelled"].includes(
          req.query.status,
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid subscription status filter",
        });
      }

      filter.status = req.query.status;
    }

    const [subscriptions, total] = await Promise.all([
      Subscription.find(filter)
        .populate({
          path: "student",
          select: "studentId hostelName roomNumber user",
          populate: {
            path: "user",
            select: "name email phone",
          },
        })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      Subscription.countDocuments(filter),
    ]);

    const results = subscriptions.map((subscription) => ({
      ...subscription,
      effectiveStatus: getEffectiveStatus(subscription),
    }));

    return res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      subscriptions: results,
    });
  } catch (error) {
    next(error);
  }
};

// ADMIN: Mark an unpaid subscription as paid.
export const markSubscriptionPaid = async (req, res, next) => {
  try {
    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const subscription = await Subscription.findOne({
      _id: req.params.subscriptionId,
      mess: mess._id,
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found",
      });
    }

    if (subscription.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Cancelled subscriptions cannot be marked as paid",
      });
    }

    const wasAlreadyPaid = subscription.paymentStatus === "paid";

    subscription.paymentStatus = "paid";
    subscription.status = "active";
    subscription.paidAt = subscription.paidAt || new Date();

    if (req.body.paymentMethod) {
      subscription.paymentMethod = req.body.paymentMethod;
    }

    if (req.body.transactionId) {
      subscription.transactionId = req.body.transactionId;
    }

    await subscription.save();

    // Notify only when payment changes from unpaid to paid.
    if (!wasAlreadyPaid) {
      const student = await Student.findById(subscription.student).select(
        "user",
      );

      await notifySubscription({
        studentUserId: student?.user,
        messId: mess._id,
        createdBy: req.user._id,
        title: "Subscription Activated",
        message: `Your ${subscription.planName} subscription payment has been approved.`,
        subscription,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Subscription payment recorded",
      subscription,
      effectiveStatus: getEffectiveStatus(subscription),
    });
  } catch (error) {
    next(error);
  }
};

// ADMIN: Cancel a subscription.
export const cancelSubscription = async (req, res, next) => {
  try {
    const mess = await getAdminMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Mess not found or access denied",
      });
    }

    const subscription = await Subscription.findOne({
      _id: req.params.subscriptionId,
      mess: mess._id,
    });

    if (!subscription) {
      return res.status(404).json({
        success: false,
        message: "Subscription not found",
      });
    }

    const wasAlreadyCancelled = subscription.status === "cancelled";

    subscription.status = "cancelled";
    await subscription.save();

    // Do not send duplicate notifications for repeated cancellation requests.
    if (!wasAlreadyCancelled) {
      const student = await Student.findById(subscription.student).select(
        "user",
      );

      await notifySubscription({
        studentUserId: student?.user,
        messId: mess._id,
        createdBy: req.user._id,
        title: "Subscription Cancelled",
        message: `Your ${subscription.planName} subscription has been cancelled.`,
        subscription,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Subscription cancelled successfully",
      subscription,
    });
  } catch (error) {
    next(error);
  }
};

// STUDENT: View their own subscription history.
export const getMySubscriptions = async (req, res, next) => {
  try {
    const student = await Student.findOne({
      user: req.user._id,
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile not found",
      });
    }

    const subscriptions = await Subscription.find({
      student: student._id,
      mess: student.mess,
    })
      .sort({ startDate: -1 })
      .lean();

    const results = subscriptions.map((subscription) => ({
      ...subscription,
      effectiveStatus: getEffectiveStatus(subscription),
    }));

    return res.status(200).json({
      success: true,
      count: results.length,
      subscriptions: results,
    });
  } catch (error) {
    next(error);
  }
};
