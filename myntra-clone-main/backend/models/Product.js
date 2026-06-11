const mongoose = require("mongoose");
const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    brand: String,
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },
    price: { type: Number, required: true },
    stock: { type: Number, default: 0, min: 0 },
    discontinued: { type: Boolean, default: false },
    discount: String,
    description: String,
    sizes: [String],
    images: [String],
    // Popularity metrics for recommendation engine
    viewCount: { type: Number, default: 0, index: true },
    wishlistCount: { type: Number, default: 0, index: true },
    purchaseCount: { type: Number, default: 0, index: true },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Index for popularity-based queries (time-decay factor will be applied in application)
ProductSchema.index({ viewCount: -1, updatedAt: -1 });
ProductSchema.index({ purchaseCount: -1 });
ProductSchema.index({ categoryId: 1, discontinued: 1 });

module.exports = mongoose.model("Product", ProductSchema);
