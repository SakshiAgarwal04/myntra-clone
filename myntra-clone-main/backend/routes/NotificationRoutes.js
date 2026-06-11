const express = require("express");
const NotificationToken = require("../models/NotificationToken");
const { queueNotification } = require("../notifications/notificationQueue");

const router = express.Router();

function isValidToken(token) {
  return typeof token === "string" && token.trim().length > 0;
}

router.post("/register", async (req, res) => {
  try {
    const { userId, token, platform = "android", deviceName = "unknown" } = req.body;

    if (!userId || !isValidToken(token)) {
      return res.status(400).json({ message: "userId and token are required" });
    }

    const normalizedToken = token.trim();

    await NotificationToken.updateOne(
      { token: normalizedToken },
      {
        $set: {
          userId,
          token: normalizedToken,
          platform,
          deviceName,
          invalidatedAt: null,
          lastSeenAt: new Date(),
        },
      },
      { upsert: true }
    );

    return res.status(200).json({ message: "Push token registered securely" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to register token" });
  }
});

router.post("/send", async (req, res) => {
  try {
    const { userId, title, body, data = {} } = req.body;

    if (!userId || !title || !body) {
      return res.status(400).json({ message: "userId, title, and body are required" });
    }

    queueNotification({ userId, title, body, data });
    return res.status(202).json({ message: "Notification queued for delivery" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to queue notification" });
  }
});

router.post("/schedule", async (req, res) => {
  try {
    const { userId, title, body, delayMinutes = 5, data = {} } = req.body;

    if (!userId || !title || !body) {
      return res.status(400).json({ message: "userId, title, and body are required" });
    }

    const scheduledAt = Date.now() + Number(delayMinutes) * 60 * 1000;

    queueNotification({ userId, title, body, data, scheduledAt });
    return res.status(202).json({ message: "Scheduled notification accepted" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to schedule notification" });
  }
});

module.exports = router;
