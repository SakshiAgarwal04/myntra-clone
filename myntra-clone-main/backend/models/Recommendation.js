const mongoose = require("mongoose");

const RecommendationSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true, 
      index: true,
      unique: true
    },
    recommendations: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
        score: { type: Number, default: 0 }, // Combined score from all factors
        reason: { 
          type: String, 
          enum: ["category_similarity", "wishlist_overlap", "popularity", "browsing_pattern"]
        },
        generatedAt: { type: Date, default: Date.now },
      }
    ],
    // Metadata for cache invalidation
    cachedAt: { type: Date, default: Date.now },
    lastUserActivityAt: { type: Date, default: Date.now },
    // Cold start indicator
    isWarmStart: { type: Boolean, default: false },
    stats: {
      totalViewsConsidered: { type: Number, default: 0 },
      uniqueCategoriesInterested: { type: Number, default: 0 },
      wishlistItemsCount: { type: Number, default: 0 },
    }
  },
  { timestamps: true }
);

// TTL Index: Cache expires after 24 hours (86400 seconds)
// This ensures recommendations are refreshed daily
RecommendationSchema.index({ cachedAt: 1 }, { expireAfterSeconds: 86400 });

// Compound index for finding user recommendations by last activity
RecommendationSchema.index({ userId: 1, lastUserActivityAt: -1 });

module.exports = mongoose.model("Recommendation", RecommendationSchema);
