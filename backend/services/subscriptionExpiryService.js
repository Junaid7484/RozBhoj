import Subscription from "../models/Subscription.js";
import { createNotification } from "../utils/createNotification.js";

const processExpiredSubscriptions = async () => {
  const now = new Date();

  let processed = 0;
  let failed = 0;

  try {
    // Find paid subscriptions whose end date has passed.
    const expiredSubscriptions = await Subscription.find({
      status: { $in: ["active", "expired"] },
      paymentStatus: "paid",
      endDate: { $lt: now },
      expiryNotificationSentAt: null,
    })
      .populate({
        path: "student",
        select: "user",
        populate: {
          path: "user",
          select: "_id name",
        },
      })
      .limit(100);

    for (const subscription of expiredSubscriptions) {
      try {
        // Atomically claim this subscription to prevent duplicate notifications.
        const claimedSubscription = await Subscription.findOneAndUpdate(
          {
            _id: subscription._id,
            status: { $in: ["active", "expired"] },
            paymentStatus: "paid",
            endDate: { $lt: now },
            expiryNotificationSentAt: null,
          },
          {
            $set: {
              status: "expired",
              expiryNotificationSentAt: now,
            },
          },
          {
            new: true,
          },
        );

        if (!claimedSubscription) {
          continue;
        }

        const studentUser = subscription.student?.user;

        if (!studentUser?._id) {
          // Release the claim so it can be retried later.
          await Subscription.updateOne(
            {
              _id: claimedSubscription._id,
              expiryNotificationSentAt: now,
            },
            {
              $set: {
                expiryNotificationSentAt: null,
              },
            },
          );

          console.error(
            `Expiry notification skipped: student user missing for subscription ${subscription._id}`,
          );

          failed++;
          continue;
        }

        await createNotification({
          recipient: studentUser._id,
          mess: subscription.mess,
          createdBy: null,
          title: "Subscription Expired",
          message: `Your ${subscription.planName} subscription has expired. Please renew your subscription to continue using mess services.`,
          type: "subscription",
          data: {
            subscriptionId: subscription._id.toString(),
            planName: subscription.planName,
            amount: subscription.amount,
            startDate: subscription.startDate,
            endDate: subscription.endDate,
          },
        });

        processed++;

        console.log(
          `Expiry notification sent for subscription: ${subscription._id}`,
        );
      } catch (error) {
        failed++;

        console.error(
          `Failed to process subscription ${subscription._id}:`,
          error.message,
        );

        // Release the claim so the next scheduled run can retry.
        await Subscription.updateOne(
          {
            _id: subscription._id,
            expiryNotificationSentAt: now,
          },
          {
            $set: {
              expiryNotificationSentAt: null,
            },
          },
        );
      }
    }

    return {
      success: true,
      checked: expiredSubscriptions.length,
      processed,
      failed,
    };
  } catch (error) {
    console.error("Subscription expiry service error:", error.message);
    throw error;
  }
};

export default processExpiredSubscriptions;
