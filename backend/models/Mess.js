import mongoose from "mongoose";

const messSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },

    collegeName: {
      type: String,
      required: true,
    },

    address: {
      type: String,
      default: "",
    },

    contactNumber: {
      type: String,
      default: "",
    },

    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

const Mess = mongoose.model("Mess", messSchema);

export default Mess;
