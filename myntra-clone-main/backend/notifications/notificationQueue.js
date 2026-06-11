const { Expo } = require("expo-server-sdk");
const NotificationToken = require("../models/NotificationToken");

const expo = new Expo();
const queue = [];
let isProcessing = false;

const RATE_LIMIT_MS = 60 * 1000;
const MAX_RETRIES = 3;

function queueNotification(job) {
  queue.push(job);
  if (!isProcessing) {
    processQueue();
  }
}

async function processQueue() {
  if (isProcessing) return;
  isProcessing = true;

  while (queue.length > 0) {
    const job = queue.shift();
    try {
      await deliverJob(job);
    } catch (error) {
      console.error("Notification job failed:", error);
    }
  }

  isProcessing = false;
}

async function deliverJob(job) {
  const { userId, title, body, data = {}, retries = 0, scheduledAt = null } = job;

  if (scheduledAt && Date.now() < scheduledAt) {
    setTimeout(() => queueNotification({ ...job, scheduledAt: null }), scheduledAt - Date.now());
    return;
  }

  const tokens = await NotificationToken.find({
    userId,
    invalidatedAt: null,
  }).lean();

  if (!tokens.length) return;

  const messages = [];

  for (const tokenDoc of tokens) {
    if (!Expo.isExpoPushToken(tokenDoc.token)) {
      await NotificationToken.updateOne({ _id: tokenDoc._id }, { $set: { invalidatedAt: new Date() } });
      continue;
    }

    const lastSentAt = tokenDoc.lastSentAt ? new Date(tokenDoc.lastSentAt).getTime() : 0;
    if (Date.now() - lastSentAt < RATE_LIMIT_MS) {
      continue;
    }

    messages.push({
      to: tokenDoc.token,
      sound: "default",
      title,
      body,
      data,
      priority: "high",
    });
  }

  if (!messages.length) return;

  const chunks = expo.chunkPushNotifications(messages);

  for (const chunk of chunks) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      for (let i = 0; i < tickets.length; i += 1) {
        const ticket = tickets[i];
        const tokenDoc = tokens.find((doc) => doc.token === chunk[i].to);

        if (!tokenDoc) continue;

        if (ticket.status === "ok") {
          await NotificationToken.updateOne(
            { _id: tokenDoc._id },
            { $set: { lastSentAt: new Date(), lastSeenAt: new Date() } }
          );
          continue;
        }

        const error = ticket.details && ticket.details.error;
        if (error === "DeviceNotRegistered" || error === "InvalidCredentials") {
          await NotificationToken.updateOne(
            { _id: tokenDoc._id },
            { $set: { invalidatedAt: new Date(), lastSeenAt: new Date() } }
          );
          continue;
        }

        if (retries < MAX_RETRIES) {
          setTimeout(() => {
            queueNotification({ ...job, retries: retries + 1 });
          }, 1000 * (retries + 1));
        }
      }
    } catch (error) {
      if (retries < MAX_RETRIES) {
        setTimeout(() => queueNotification({ ...job, retries: retries + 1 }), 1000 * (retries + 1));
      } else {
        console.error("Push delivery failed after retries", error);
      }
    }
  }
}

module.exports = { queueNotification };
