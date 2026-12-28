import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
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

    meal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Meal",
      required: true,
    },

    mealType: {
      type: String,
      enum: ["breakfast", "lunch", "dinner"],
      required: true,
    },

    date: {
      type: String,
      required: true,
    },

    markedAt: {
      type: Date,
      default: Date.now,
    },

    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    method: {
      type: String,
      enum: ["qr", "manual"],
      default: "qr",
    },

    status: {
      type: String,
      enum: ["present", "cancelled"],
      default: "present",
    },

    remarks: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

// One student can have only one record
// for a particular mess, date and meal.
attendanceSchema.index(
  {
    student: 1,
    mess: 1,
    date: 1,
    meal: 1,
  },
  {
    unique: true,
  },
);

attendanceSchema.index({
  mess: 1,
  date: 1,
  mealType: 1,
});

const Attendance = mongoose.model("Attendance", attendanceSchema);

export default Attendance;
