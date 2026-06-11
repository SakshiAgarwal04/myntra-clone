const mongoose = require("mongoose");

const NotificationTokenSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    token: { type: String, required: true, unique: true, trim: true },
    platform: { type: String, enum: ["ios", "android", "web"], default: "android" },
    deviceName: { type: String, default: "unknown" },
    lastSeenAt: { type: Date, default: Date.now },
    invalidatedAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("NotificationToken", NotificationTokenSchema);
