import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    mess: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mess",
      required: true,
    },

    planName: {
      type: String,
      default: "Monthly Mess Plan",
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    currency: {
      type: String,
      default: "INR",
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "active", "expired", "cancelled"],
      default: "pending",
    },

    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "failed", "refunded"],
      default: "unpaid",
    },

    paymentMethod: {
      type: String,
      default: "manual",
    },

    transactionId: {
      type: String,
      default: "",
    },

    paidAt: {
      type: Date,
      default: null,
    },

    // Tracks whether the expiry notification was successfully sent.
    expiryNotificationSentAt: {
      type: Date,
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

subscriptionSchema.index({
  student: 1,
  mess: 1,
  status: 1,
});

subscriptionSchema.index({
  endDate: 1,
  status: 1,
});

subscriptionSchema.index({
  status: 1,
  paymentStatus: 1,
  endDate: 1,
  expiryNotificationSentAt: 1,
});

const Subscription = mongoose.model("Subscription", subscriptionSchema);

export default Subscription;
