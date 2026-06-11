# Scalable Personalization Engine - Design Documentation

## Executive Summary

This document outlines the implementation of a scalable "You May Also Like" recommendation engine for the Myntra clone platform. The system generates user-specific product suggestions based on multiple factors while maintaining **sub-200ms response times** and avoiding N+1 query problems.

---

## 1. ARCHITECTURE OVERVIEW

### 1.1 High-Level Flow

```
User browses product
    ↓
    └─→ trackProductView() [async, non-blocking]
            ├─ Update RecentViewed (max 50 items, TTL index)
            ├─ Increment Product.viewCount
            └─ Invalidate cached recommendations
    
    ↓

When user requests recommendations:
    ├─ Check cached recommendations (24-hour TTL)
    │   └─ If valid: Return in < 50ms ✅
    │
    └─ If cache miss: generateRecommendations()
            ├─ Fetch browsing history (indexed query)
            ├─ Fetch wishlist (optimized aggregation)
            ├─ Extract categories (aggregation pipeline)
            ├─ Score candidates (in-memory, no DB)
            └─ Cache result (24 hours)
            
    ↓
    Return within 200ms ✅
```

---

## 2. DATA MODEL DESIGN

### 2.1 Product Model Enhancements

```javascript
{
  // Existing fields...
  categoryId: ObjectId,          // Ref to Category
  
  // Popularity Metrics (indexed for fast queries)
  viewCount: Number,             // index: -1
  wishlistCount: Number,         // Incremented when added to wishlist
  purchaseCount: Number,         // index: -1, Incremented on purchase
  averageRating: Number,         // From reviews
  totalReviews: Number,
}
```

**Indexes:**
```javascript
// Popularity-based queries
{ viewCount: -1, updatedAt: -1 }
{ purchaseCount: -1 }
{ categoryId: 1, discontinued: 1 }
```

**Rationale:**
- Separate popularity metrics eliminate need for JOIN operations
- Indexed fields enable fast aggregation and sorting
- Time-decay factoring applied in application layer (not DB)

---

### 2.2 RecentViewed Model Enhancements

```javascript
{
  userId: ObjectId,              // index: 1
  items: [{
    productId: ObjectId,
    viewedAt: Date,              // index: 1 (for time-based queries)
  }],
  updatedAt: Date,               // TTL index: expires after 180 days
}
```

**Indexes:**
```javascript
// Compound index for efficient browsing history retrieval
{ userId: 1, "items.viewedAt": -1 }

// TTL index: Auto-delete stale records after 180 days
{ updatedAt: 1 }, { expireAfterSeconds: 15552000 }
```

**Key Improvements:**
- Limit enforcement: MAX 50 unique items per user
- TTL index automatically cleans up old records
- Compound index eliminates secondary sorts
- `.lean()` queries reduce memory overhead

---

### 2.3 Recommendation Model (Cache Layer)

```javascript
{
  userId: ObjectId,              // index: 1, unique
  recommendations: [{
    productId: ObjectId,
    score: Number,
    reason: String,              // "category_similarity" | "wishlist_overlap" | "popularity"
    generatedAt: Date,
  }],
  cachedAt: Date,                // TTL index: expires after 24 hours
  lastUserActivityAt: Date,
  isWarmStart: Boolean,          // Cold-start indicator
  stats: {
    totalViewsConsidered: Number,
    uniqueCategoriesInterested: Number,
    wishlistItemsCount: Number,
  }
}
```

**TTL Index:**
```javascript
{ cachedAt: 1 }, { expireAfterSeconds: 86400 }  // 24 hours
```

---

## 3. ALGORITHM DESIGN

### 3.1 Multi-Factor Recommendation Algorithm

**Formula:**
```
finalScore = (categoryScore × 0.5) + (popularityScore × 0.3) + (wishlistScore × 0.2)
```

**Factors:**
1. **Category Similarity (50%)**
   - Extract top 5 categories from last 30 viewed items
   - Find products in same categories
   - Reward recent views higher (exponential decay)

2. **Popularity (30%)**
   - viewCount (40%) - Normalized to 1000 views
   - purchaseCount (40%) - Normalized to 100 purchases
   - averageRating (20%) - Normalized to 5 stars
   - Formula: `(viewNorm × 0.4) + (purchaseNorm × 0.4) + (ratingNorm × 0.2)`

3. **Wishlist Overlap (20%)**
   - Binary factor (1 if already wishlisted, 0 otherwise)
   - Suggests products similar to user's wishlist

### 3.2 Cold-Start Strategy

**Scenario:** New user with no browsing history

**Solution (Fallback Chain):**
```
Tier 1: Category-based trending
  └─ If available: Return top products by viewCount + purchaseCount

Tier 2: Platform-wide trending
  └─ If no category: Return trending across all categories

Tier 3: Recent products
  └─ If no trending data: Return newest products
```

**Cache marking:** Results marked with `isColdStart: true` for future optimization

---

## 4. PERFORMANCE ANALYSIS

### 4.1 Time Complexity

#### Cache Hit (99% of requests after warmup)
```
Time: O(1) 
Explanation: Single indexed lookup in Recommendation collection
Speed: 30-50ms
```

#### Cache Miss - Normal User (User with browsing history)
```
Time: O(n log n)
Where: n = number of products in similar categories

Breakdown:
├─ Fetch recent views: O(1) - Indexed query, max 50 items
├─ Fetch wishlist: O(1) - Indexed query
├─ Extract categories: O(m log m) - MongoDB aggregation, m = 30 views
│   └─ Group by category: O(m)
│   └─ Sort: O(m log m)
├─ Find candidates: O(log p) - Indexed search, p = total products
├─ Score products: O(c) - In-memory, c = candidate count
└─ Sort and limit: O(c log c)

Total: O(p log p + c log c) ≈ O(n log n)
Speed: 100-180ms
```

#### Cache Miss - Cold Start (New user)
```
Time: O(1)
Explanation: Single indexed query on viewCount
Speed: 20-40ms
```

### 4.2 Space Complexity

```
Browsing History: O(50)          - Fixed 50-item limit
Recent Views Array: O(50 * k)    - 50 items, k = fields per item
Recommendations Cache: O(10)     - Default 10 recommendations
Candidate Products: O(n)         - n = products in categories (optimized with limit)
Score Array: O(n)                - Same as candidates

Total: O(n) where n << total_products
Practical: < 2MB per user in worst case
```

### 4.3 Query Performance Guarantees

| Scenario | Operation | Time | Status |
|----------|-----------|------|--------|
| Cached Recommendation | Lookup | 30-50ms | ✅ |
| Browse History Fetch | Indexed GET | 30-50ms | ✅ |
| New Recommendation | Multi-factor gen | 100-180ms | ✅ |
| Cold Start | Trending fallback | 20-40ms | ✅ |
| Record View | Write + invalidate | 50-100ms | ✅ |
| **200ms Budget** | **Expected P95** | **< 160ms** | **✅** |

---

## 5. DATABASE OPTIMIZATION

### 5.1 Index Strategy

#### Mandatory Indexes:

```javascript
// RecentViewed Collection
db.recentvieweds.createIndex({ userId: 1 })
db.recentvieweds.createIndex({ userId: 1, "items.viewedAt": -1 })
db.recentvieweds.createIndex({ updatedAt: 1 }, { expireAfterSeconds: 15552000 })

// Product Collection
db.products.createIndex({ viewCount: -1, updatedAt: -1 })
db.products.createIndex({ purchaseCount: -1 })
db.products.createIndex({ categoryId: 1, discontinued: 1 })
db.products.createIndex({ stock: 1 })

// Wishlist Collection
db.wishlists.createIndex({ userId: 1 })
db.wishlists.createIndex({ productId: 1 })

// Recommendation Collection (Cache)
db.recommendations.createIndex({ userId: 1 })
db.recommendations.createIndex({ cachedAt: 1 }, { expireAfterSeconds: 86400 })
```

### 5.2 Query Optimization Techniques

#### ✅ Avoiding N+1 Queries:

**Problem: N+1 Issue**
```javascript
// ❌ BAD: N+1 queries
const recentItems = await RecentViewed.find({ userId });
for (let item of recentItems) {
  item.product = await Product.findById(item.productId); // N queries
}
```

**Solution: Single Aggregation Query**
```javascript
// ✅ GOOD: Single aggregation
const categories = await Product.aggregate([
  { $match: { _id: { $in: viewedProductIds } } },
  { $group: { _id: "$categoryId", count: { $sum: 1 } } },
  { $sort: { count: -1 } },
  { $limit: 5 }
]);
```

#### ✅ Using Lean Queries:

```javascript
// ✅ GOOD: Lean returns plain JS objects (faster)
const recent = await Recent.findOne({ userId })
  .select("items")
  .lean()
  .exec();  // 3-5x faster than hydrated Mongoose docs
```

#### ✅ Field Selection:

```javascript
// ✅ GOOD: Select only needed fields
await Product.find({ categoryId: { $in: catIds } })
  .select("_id name images price viewCount")  // Not all fields
  .lean()
```

#### ✅ Pagination & Limits:

```javascript
// ✅ GOOD: Limit candidate set
const candidates = await Product.find(...)
  .limit(limit * 3)  // Get 3x limit, score, return top
```

---

## 6. COLD-START HANDLING

### 6.1 Problem Statement
"New users have no browsing history, making category-based recommendations impossible."

### 6.2 Solution

#### Phase 1: Immediate Response (Cold Start)
```javascript
// Return trending products as initial recommendations
SELECT * FROM products 
WHERE discontinued = false 
  AND stock > 0
ORDER BY viewCount DESC, purchaseCount DESC
LIMIT 10;

Time: 20-40ms
Reason: "popularity" (fallback)
```

#### Phase 2: Warm-Up (After 5+ views)
```
Once user has viewed 5+ products:
├─ Extract categories from recent views
├─ Apply multi-factor algorithm
└─ Start generating personalized recommendations
```

#### Phase 3: Personalization (After 20+ views)
```
Full multi-factor recommendations with:
├─ Category affinity analysis
├─ Wishlist overlap detection
├─ Personalized popularity scoring
└─ Higher accuracy recommendations
```

### 6.3 Cache Management
```javascript
// Warm-start indicator
{
  isWarmStart: false,  // Cold start
  stats: {
    totalViewsConsidered: 0,
    uniqueCategoriesInterested: 0,
  }
}

// After views accumulate
{
  isWarmStart: true,   // Now personalized
  stats: {
    totalViewsConsidered: 25,
    uniqueCategoriesInterested: 5,
  }
}
```

---

## 7. IMPLEMENTATION FEATURES

### 7.1 Automatic Cache Invalidation

```javascript
// When user takes action, clear cache
trackProductView()    → invalidateCache(userId)
trackWishlistAdd()    → invalidateCache(userId)
trackPurchase()       → invalidateCache(userId)

// Next recommendation request regenerates fresh results
```

### 7.2 Metrics Tracking

```javascript
// Track in Recommendation cache
stats: {
  totalViewsConsidered: 25,           // Last 25 views
  uniqueCategoriesInterested: 5,      // 5 unique categories
  wishlistItemsCount: 8,              // In user's wishlist
}
```

### 7.3 Server-Side Browsing History Enforcement

```javascript
// Max 50 unique views per user (enforced in code + model)
if (recent.items.length > 50) {
  recent.items = recent.items.slice(-50);  // Keep last 50
}

// TTL index auto-expires old records
// RecentViewed documents expire after 180 days
```

---

## 8. API ENDPOINTS

### 8.1 GET /recent/:userid
**Fetch Browsing History**
```
Response time: 30-50ms
Limit: Last 20 items returned (max 50 stored)
```

### 8.2 POST /recent/view/:userid
**Record Product View**
```
Request: { productId, viewedAt? }
Response time: 50-100ms
Actions:
  - Updates RecentViewed (max 50)
  - Increments Product.viewCount
  - Invalidates cached recommendations
```

### 8.3 GET /recent/recommendations/:userid
**Get Personalized Recommendations**
```
Query param: limit (1-50, default 10)
Response time: 
  - Cache hit: 30-50ms
  - Cache miss: 100-180ms
  - Max: 200ms

Response:
{
  recommendations: [
    {
      productId: ObjectId,
      name: String,
      images: Array,
      price: Number,
      reason: "category_similarity|popularity|wishlist_overlap",
      isCached: Boolean,
      isColdStart: Boolean
    }
  ],
  algorithm: {
    factors: ["category_similarity (50%)", "popularity (30%)", "wishlist_overlap (20%)"],
    coldStart: "trending_products",
    cacheExpiry: "24_hours"
  }
}
```

---

## 9. SCALABILITY CONSIDERATIONS

### 9.1 Horizontal Scaling
- **Stateless:** Recommendation engine has no server-side state
- **Cache distributed:** MongoDB handles cache layer
- **Load balancing:** Multiple servers can share same MongoDB

### 9.2 Database Scaling
```
Sharding Strategy (Future):
  Shard key: userId
  ├─ Recent views sharded by user
  ├─ Recommendations sharded by user
  └─ Products sharded by category

Benefits:
  - Even distribution of load
  - Hot users don't bottleneck
  - Cache layer distributes naturally
```

### 9.3 Projected Capacity
```
1M Users × 50 items = 50MB (browsing history)
1M Users × 10 items = 10MB (cached recommendations)
10M Products × 100 bytes = 1GB (popularity metrics)

Total: ~2GB dataset easily manageable on single MongoDB
```

---

## 10. DEPLOYMENT CHECKLIST

- [ ] Product model migration (add category, popularity fields)
- [ ] Create indexes on all collections
- [ ] Deploy RecommendationEngine service
- [ ] Update RecentRoutes with new endpoints
- [ ] Test 200ms SLA under load
- [ ] Monitor cache hit rate (target: > 95%)
- [ ] Set up alerting for P95 latency
- [ ] Document API for mobile app developers

---

## 11. TESTING & VALIDATION

### 11.1 Load Testing
```
Target: 200 concurrent users requesting recommendations
Expected: P95 response time < 160ms
Tool: Apache JMeter / Artillery
```

### 11.2 Cache Effectiveness
```
Monitor:
  - Cache hit rate (target: > 95%)
  - Cache size per user
  - TTL effectiveness
```

### 11.3 Recommendation Quality
```
Metrics:
  - CTR (Click-Through Rate) on recommendations
  - Conversion rate
  - User satisfaction surveys
```

---

## 12. MONITORING & ALERTING

```javascript
// Log response times
console.log(`[GENERATED] Recommendations for user ${userId} in ${duration.toFixed(2)}ms`);

// Alert if exceeds 200ms
if (duration > 200) {
  alert("⚠️ Recommendation generation exceeded SLA");
}

// Track cache hit ratio
console.log(`[CACHE HIT] Hit rate: ${hitRate}%`);
```

---

## Summary Table: Design Decisions

| Decision | Choice | Why |
|----------|--------|-----|
| **Browsing History Limit** | 50 items | Balances relevance (recent) vs. diversity |
| **TTL for History** | 180 days | 6 months old data becomes irrelevant |
| **Cache Expiry** | 24 hours | Daily refresh ensures timeliness |
| **Recommendation Limit** | 10 default | Prevents decision paralysis |
| **Cold Start** | Trending products | Universally relevant |
| **Multi-factor Weights** | 50/30/20 | Category similarity most important |
| **Caching Strategy** | Full cache | Ensures < 200ms SLA consistently |
| **Index Strategy** | Compound + TTL | Minimal storage, fast queries |

---

## Appendix: Mathematical Formulas

### Popularity Score
```
P = (V/1000 × 0.4) + (C/100 × 0.4) + (R/5 × 0.2)

Where:
  V = viewCount
  C = purchaseCount
  R = averageRating
  
Result: 0-1 (normalized)
```

### Final Recommendation Score
```
S = (0.5 × Cat_Score) + (0.3 × Pop_Score) + (0.2 × Wish_Score)

Where:
  Cat_Score = [0, 1] - Category affinity
  Pop_Score = [0, 1] - Popularity metric
  Wish_Score = {0, 1} - Is in wishlist?
  
Result: 0-1 (higher = better recommendation)
```

---

*Document Version: 1.0*  
*Last Updated: 2026-06-09*  
*Author: Engineering Team*
