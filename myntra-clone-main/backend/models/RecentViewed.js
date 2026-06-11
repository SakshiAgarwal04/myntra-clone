const mongoose = require("mongoose");

const RecentItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  viewedAt: { type: Date, required: true, index: true },
});

const RecentViewedSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    items: { type: [RecentItemSchema], default: [] },
  },
  { timestamps: true }
);

// Create compound index for efficient queries on user + time
RecentViewedSchema.index({ userId: 1, "items.viewedAt": -1 });

// TTL Index: Automatically delete records 180 days after last update
RecentViewedSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 15552000 });

module.exports = mongoose.model("RecentViewed", RecentViewedSchema);
