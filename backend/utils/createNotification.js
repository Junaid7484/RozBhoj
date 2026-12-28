import Notification from "../models/Notification.js";

/**
 * Create a notification for one user.
 *
 * @param {Object} options
 * @param {string} options.recipient - User ID receiving notification
 * @param {string} options.title - Notification title
 * @param {string} options.message - Notification message
 * @param {string} options.type - Notification type
 * @param {string} [options.mess] - Mess ID
 * @param {string} [options.createdBy] - User ID creating notification
 * @param {Object} [options.data] - Additional notification data
 */
export const createNotification = async ({
  recipient,
  title,
  message,
  type = "system",
  mess = null,
  createdBy = null,
  data = {},
}) => {
  try {
    if (!recipient || !title || !message) {
      throw new Error("Recipient, title and message are required.");
    }

    const allowedTypes = [
      "attendance",
      "subscription",
      "payment",
      "complaint",
      "menu",
      "announcement",
      "system",
    ];

    if (!allowedTypes.includes(type)) {
      throw new Error("Invalid notification type.");
    }

    const notification = await Notification.create({
      recipient,
      title: title.trim(),
      message: message.trim(),
      type,
      mess,
      createdBy,
      data,
    });

    return notification;
  } catch (error) {
    console.error("Create notification error:", error.message);
    throw error;
  }
};

/**
 * Create the same notification for multiple users.
 */
export const createBulkNotifications = async ({
  recipients,
  title,
  message,
  type = "announcement",
  mess = null,
  createdBy = null,
  data = {},
}) => {
  try {
    if (!Array.isArray(recipients) || recipients.length === 0) {
      throw new Error("At least one recipient is required.");
    }

    if (!title || !message) {
      throw new Error("Title and message are required.");
    }

    const notifications = recipients.map((recipient) => ({
      recipient,
      title: title.trim(),
      message: message.trim(),
      type,
      mess,
      createdBy,
      data,
    }));

    return await Notification.insertMany(notifications);
  } catch (error) {
    console.error("Bulk notification error:", error.message);
    throw error;
  }
};
