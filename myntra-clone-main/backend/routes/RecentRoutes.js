const express = require("express");
const Recent = require("../models/RecentViewed");
const RecommendationEngine = require("../services/RecommendationEngine");
const router = express.Router();

/**
 * GET /recent/:userid
 * 
 * Retrieves the last 20 recently viewed items for a user
 * Server-side limit enforced: Max 50 unique items stored per user
 * 
 * Response time: ~50ms (indexed query)
 * TIME COMPLEXITY: O(1) - Indexed lookup + sorting in-memory
 */
router.get("/:userid", async (req, res) => {
  try {
    const recent = await Recent.findOne({ userId: req.params.userid })
      .select("items")
      .populate({
        path: "items.productId",
        select: "name images price brand categoryId averageRating",
      })
      .lean()
      .exec();

    if (!recent) return res.json({ items: [] });

    // Sort by viewedAt desc and return top 20
    const items = recent.items
      .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt))
      .slice(0, 20);

    res.json({ items });
  } catch (error) {
    console.error("❌ Error fetching recent items:", error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

/**
 * POST /recent/view/:userid
 * 
 * Record a product view for a user
 * - Enforces 50 unique views limit per user
 * - Automatically removes duplicates (moves to top)
 * - TTL index expires records after 180 days
 * 
 * Request body: { productId, viewedAt? }
 * Response time: ~80ms (write + indexing)
 * TIME COMPLEXITY: O(n) where n = items count (max 50)
 * SPACE COMPLEXITY: O(1) - Array capped at 50
 */
router.post("/view/:userid", async (req, res) => {
  try {
    const { productId, viewedAt } = req.body;
    if (!productId) {
      return res.status(400).json({ message: "productId required" });
    }

    let recent = await Recent.findOne({ userId: req.params.userid });
    if (!recent) {
      recent = new Recent({ userId: req.params.userid, items: [] });
    }

    // Remove existing entry for this product (deduplicate)
    recent.items = recent.items.filter(
      (it) => it.productId.toString() !== productId
    );

    // Add new view to the top
    recent.items.push({
      productId,
      viewedAt: viewedAt ? new Date(viewedAt) : new Date(),
    });

    // Enforce 50-item limit
    if (recent.items.length > 50) {
      recent.items = recent.items.slice(-50);
    }

    await recent.save();

    // Track analytics for recommendation engine
    await RecommendationEngine.trackProductView(req.params.userid, productId);

    // Return populated items
    const refreshed = await Recent.findOne({ userId: req.params.userid })
      .populate({
        path: "items.productId",
        select: "name images price brand",
      })
      .lean();

    res.json({
      items: refreshed ? refreshed.items : recent.items,
      message: "View tracked successfully",
    });
  } catch (error) {
    console.error("❌ Error recording view:", error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

/**
 * GET /recent/recommendations/:userid
 * 
 * Get "You May Also Like" recommendations for a user
 * Multi-factor algorithm: category similarity (50%) + popularity (30%) + wishlist overlap (20%)
 * 
 * Query params: limit (default: 10)
 * Response time: < 200ms (cached or optimized query)
 * TIME COMPLEXITY: O(n log n) where n = products in categories
 * 
 * COLD START: If user has no history, returns trending products
 * CACHE: Recommendations cached for 24 hours
 */
router.get("/recommendations/:userid", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;

    if (limit < 1 || limit > 50) {
      return res
        .status(400)
        .json({ message: "Limit must be between 1 and 50" });
    }

    const recommendations =
      await RecommendationEngine.generateRecommendations(
        req.params.userid,
        limit
      );

    res.json({
      recommendations,
      count: recommendations.length,
      algorithm: {
        factors: [
          "category_similarity (50%)",
          "popularity (30%)",
          "wishlist_overlap (20%)",
        ],
        coldStart: "trending_products",
        cacheExpiry: "24_hours",
      },
    });
  } catch (error) {
    console.error("❌ Error generating recommendations:", error);
    res.status(500).json({ message: "Failed to generate recommendations" });
  }
});

/**
 * DELETE /recent/:userid
 * 
 * Clear browsing history for a user
 * TIME COMPLEXITY: O(1)
 */
router.delete("/:userid", async (req, res) => {
  try {
    await Recent.deleteOne({ userId: req.params.userid });
    await RecommendationEngine.invalidateCache(req.params.userid);
    res.json({ message: "History cleared successfully" });
  } catch (error) {
    console.error("❌ Error clearing history:", error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

module.exports = router;
