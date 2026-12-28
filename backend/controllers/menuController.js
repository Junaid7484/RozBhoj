import Menu from "../models/Menu.js";
import Mess from "../models/Mess.js";
import Student from "../models/Student.js";

const MEAL_TYPES = ["breakfast", "lunch", "dinner"];

const getTodayDate = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const isValidDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
};

const cleanItems = (items) => {
  if (!Array.isArray(items)) return null;

  const cleaned = items
    .filter((item) => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean);

  return cleaned.length > 0 ? cleaned : null;
};

const getOwnedMess = async (messId, adminId) => {
  return Mess.findOne({
    _id: messId,
    admin: adminId,
    isActive: true,
  });
};

// Admin: Create a menu.
export const createMenu = async (req, res, next) => {
  try {
    const { date, mealType, items, description } = req.body;

    if (!isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "A valid date in YYYY-MM-DD format is required",
      });
    }

    if (!MEAL_TYPES.includes(mealType)) {
      return res.status(400).json({
        success: false,
        message: "Meal type must be breakfast, lunch or dinner",
      });
    }

    const cleanedItems = cleanItems(items);

    if (!cleanedItems) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one valid menu item",
      });
    }

    if (
      description !== undefined &&
      (typeof description !== "string" || description.length > 500)
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be a string of at most 500 characters",
      });
    }

    const mess = await getOwnedMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Active mess not found or you do not own this mess",
      });
    }

    const existingMenu = await Menu.findOne({
      mess: mess._id,
      date,
      mealType,
    });

    if (existingMenu) {
      return res.status(409).json({
        success: false,
        message: "A menu already exists for this meal and date",
      });
    }

    const menu = await Menu.create({
      mess: mess._id,
      date,
      mealType,
      items: cleanedItems,
      description: description?.trim() || "",
      isPublished: false,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Menu created successfully. Publish it when ready.",
      menu,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A menu already exists for this meal and date",
      });
    }

    next(error);
  }
};

// Admin: Get menus for a mess.
export const getMessMenus = async (req, res, next) => {
  try {
    const mess = await getOwnedMess(req.params.messId, req.user._id);

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Active mess not found or you do not own this mess",
      });
    }

    const date = req.query.date;

    if (date && !isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format",
      });
    }

    const filter = { mess: mess._id };

    if (date) filter.date = date;

    const menus = await Menu.find(filter).sort({
      date: 1,
      mealType: 1,
    });

    return res.status(200).json({
      success: true,
      count: menus.length,
      menus,
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Update a menu.
export const updateMenu = async (req, res, next) => {
  try {
    const { date, mealType, items, description } = req.body;

    const menu = await Menu.findById(req.params.menuId);

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Menu not found",
      });
    }

    const mess = await getOwnedMess(menu.mess, req.user._id);

    if (!mess) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this menu",
      });
    }

    const updates = {};

    if (date !== undefined) {
      if (!isValidDate(date)) {
        return res.status(400).json({
          success: false,
          message: "Date must be in YYYY-MM-DD format",
        });
      }
      updates.date = date;
    }

    if (mealType !== undefined) {
      if (!MEAL_TYPES.includes(mealType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid meal type",
        });
      }
      updates.mealType = mealType;
    }

    if (items !== undefined) {
      const cleanedItems = cleanItems(items);

      if (!cleanedItems) {
        return res.status(400).json({
          success: false,
          message: "At least one valid menu item is required",
        });
      }

      updates.items = cleanedItems;
    }

    if (description !== undefined) {
      if (typeof description !== "string" || description.length > 500) {
        return res.status(400).json({
          success: false,
          message: "Description must be at most 500 characters",
        });
      }

      updates.description = description.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    const nextDate = updates.date || menu.date;
    const nextMealType = updates.mealType || menu.mealType;

    const duplicate = await Menu.findOne({
      _id: { $ne: menu._id },
      mess: menu.mess,
      date: nextDate,
      mealType: nextMealType,
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "Another menu already exists for this meal and date",
      });
    }

    Object.assign(menu, updates);
    await menu.save();

    return res.status(200).json({
      success: true,
      message: "Menu updated successfully",
      menu,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A menu already exists for this meal and date",
      });
    }

    next(error);
  }
};

// Admin: Publish or unpublish a menu.
export const updateMenuPublishStatus = async (req, res, next) => {
  try {
    const { isPublished } = req.body;

    if (typeof isPublished !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isPublished must be true or false",
      });
    }

    const menu = await Menu.findById(req.params.menuId);

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Menu not found",
      });
    }

    const mess = await getOwnedMess(menu.mess, req.user._id);

    if (!mess) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to publish this menu",
      });
    }

    menu.isPublished = isPublished;
    await menu.save();

    return res.status(200).json({
      success: true,
      message: isPublished
        ? "Menu published successfully"
        : "Menu unpublished successfully",
      menu,
    });
  } catch (error) {
    next(error);
  }
};

// Admin: Delete a menu.
export const deleteMenu = async (req, res, next) => {
  try {
    const menu = await Menu.findById(req.params.menuId);

    if (!menu) {
      return res.status(404).json({
        success: false,
        message: "Menu not found",
      });
    }

    const mess = await getOwnedMess(menu.mess, req.user._id);

    if (!mess) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this menu",
      });
    }

    await menu.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Menu deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Student: Get published menus for their assigned mess.
export const getMyDailyMenu = async (req, res, next) => {
  try {
    const date = req.query.date || getTodayDate();

    if (!isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format",
      });
    }

    const student = await Student.findOne({
      user: req.user._id,
      status: "active",
    });

    if (!student || !student.mess) {
      return res.status(404).json({
        success: false,
        message: "Active student mess assignment not found",
      });
    }

    const mess = await Mess.findOne({
      _id: student.mess,
      isActive: true,
    });

    if (!mess) {
      return res.status(404).json({
        success: false,
        message: "Your assigned mess is not active",
      });
    }

    const menus = await Menu.find({
      mess: mess._id,
      date,
      isPublished: true,
    }).sort({ mealType: 1 });

    return res.status(200).json({
      success: true,
      date,
      mess: {
        _id: mess._id,
        name: mess.name,
      },
      count: menus.length,
      menus,
    });
  } catch (error) {
    next(error);
  }
};
