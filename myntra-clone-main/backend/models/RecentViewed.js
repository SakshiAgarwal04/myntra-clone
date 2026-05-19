const mongoose = require("mongoose");

const RecentItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  viewedAt: { type: Date, required: true },
});

const RecentViewedSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: { type: [RecentItemSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("RecentViewed", RecentViewedSchema);
