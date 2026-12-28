import mongoose from "mongoose";

const menuSchema = new mongoose.Schema(
  {
    mess: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mess",
      required: true,
      index: true,
    },

    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    mealType: {
      type: String,
      enum: ["breakfast", "lunch", "dinner"],
      required: true,
    },

    items: {
      type: [String],
      required: true,
      validate: {
        validator: (items) =>
          items.length > 0 && items.every((item) => item.trim().length > 0),
        message: "At least one valid menu item is required",
      },
    },

    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    isPublished: {
      type: Boolean,
      default: false,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

menuSchema.index({ mess: 1, date: 1, mealType: 1 }, { unique: true });

const Menu = mongoose.model("Menu", menuSchema);

export default Menu;
