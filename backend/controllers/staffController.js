import Staff from "../models/Staff.js";

export const getMyStaffProfile = async (req, res, next) => {
  try {
    const staff = await Staff.findOne({
      user: req.user._id,
      status: "active",
    })
      .populate("mess", "name code collegeName address isActive")
      .populate("user", "name email phone role");

    if (!staff || !staff.mess || !staff.mess.isActive) {
      return res.status(404).json({
        success: false,
        message: "Active staff profile or assigned mess not found",
      });
    }

    return res.status(200).json({
      success: true,
      staff: {
        id: staff._id,
        employeeId: staff.employeeId,
        designation: staff.designation,
        status: staff.status,
      },
      user: staff.user,
      mess: staff.mess,
    });
  } catch (error) {
    next(error);
  }
};
