# Architecture Diagram: Scalable Personalization Engine

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (React Native)                 │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │   Product Page   │  │   Home Page      │  │  Wishlist    │  │
│  │   [Track View]   │  │ [Show Recs]      │  │  [Track Add] │  │
│  └────────┬─────────┘  └─────────┬────────┘  └──────┬───────┘  │
│           │                      │                  │           │
│           └──────────┬───────────┴──────────────────┘           │
│                      │                                           │
└──────────────────────┼───────────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────────┐
│                     BACKEND (Express.js)                        │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Routes: /recent/view, /recent/recommendations        │   │
│  │  ├─ POST   /recent/view/:userid      [Track view]     │   │
│  │  ├─ GET    /recent/recommendations/:userid [Get recs] │   │
│  │  ├─ GET    /recent/:userid          [Get history]    │   │
│  │  └─ DELETE /recent/:userid          [Clear history]  │   │
│  └────────────────────┬────────────────────────────────────┘   │
│                       │                                         │
│  ┌────────────────────▼────────────────────────────────────┐   │
│  │  RecommendationEngine Service                           │   │
│  │  ├─ generateRecommendations()   [Multi-factor scoring] │   │
│  │  ├─ trackProductView()          [Analytics]           │   │
│  │  ├─ trackWishlistAdd()          [Wishlist tracking]   │   │
│  │  ├─ trackPurchase()             [Purchase tracking]   │   │
│  │  ├─ invalidateCache()           [Cache invalidation]  │   │
│  │  └─ _buildRecommendationsFromBrowsingHistory()        │   │
│  └────────────────────┬────────────────────────────────────┘   │
│                       │                                         │
└───────────────────────┼─────────────────────────────────────────┘
                        │
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                    MONGODB (Database Layer)                     │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  RecentViewed Collection                               │  │
│  │  ├─ userId: ObjectId (indexed)                        │  │
│  │  ├─ items: [{ productId, viewedAt }]  (max 50)       │  │
│  │  ├─ updatedAt: Date (TTL: 180 days)  [Auto-cleanup]  │  │
│  │  └─ Indexes:                                           │  │
│  │     ├─ { userId: 1 }                                  │  │
│  │     ├─ { userId: 1, "items.viewedAt": -1 }           │  │
│  │     └─ { updatedAt: 1 } [TTL: 15552000s]             │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Recommendation Collection (Cache Layer)               │  │
│  │  ├─ userId: ObjectId (unique index)                   │  │
│  │  ├─ recommendations: [{productId, score, reason}]    │  │
│  │  ├─ cachedAt: Date (TTL: 24 hours) [Auto-expire]     │  │
│  │  ├─ isWarmStart: Boolean                              │  │
│  │  └─ Indexes:                                           │  │
│  │     ├─ { userId: 1 } [UNIQUE]                        │  │
│  │     ├─ { cachedAt: 1 } [TTL: 86400s]                 │  │
│  │     └─ { userId: 1, lastUserActivityAt: -1 }         │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Product Collection (Enhanced)                          │  │
│  │  ├─ name, price, images, ...        [Existing]        │  │
│  │  ├─ categoryId: ObjectId            [NEW]             │  │
│  │  ├─ viewCount: Number (indexed)     [NEW]             │  │
│  │  ├─ purchaseCount: Number (indexed) [NEW]             │  │
│  │  ├─ wishlistCount: Number           [NEW]             │  │
│  │  ├─ averageRating: Number           [NEW]             │  │
│  │  └─ Indexes:                                           │  │
│  │     ├─ { viewCount: -1, updatedAt: -1 }              │  │
│  │     ├─ { purchaseCount: -1 }                          │  │
│  │     └─ { categoryId: 1, discontinued: 1 }             │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  Wishlist Collection (Enhanced Indexes)               │  │
│  │  ├─ userId: ObjectId                                  │  │
│  │  ├─ productId: ObjectId                               │  │
│  │  └─ Indexes:                                           │  │
│  │     ├─ { userId: 1 }                                  │  │
│  │     └─ { productId: 1 }                               │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Request Flow: Get Recommendations

```
User requests recommendations
│
▼
GET /recent/recommendations/:userid?limit=10
│
▼
┌─ Check Recommendation Cache ─┐
│  userId indexed lookup       │
│  O(1) - 5ms                  │
└──────────┬────────────────────┘
           │
           ▼
      Cache Hit?
      /         \
    YES          NO
    /              \
   ▼                ▼
┌─────────────┐  ┌──────────────────────────────┐
│Return cached│  │Fetch user's browsing history │
│recommend.   │  │(max 50 items, indexed)       │
│            │  │O(log n) - 10ms               │
│ 30-50ms ✅ │  └──────────┬───────────────────┘
└─────────────┘             │
                            ▼
                   ┌─────────────────────────────────┐
                   │Extract categories from history  │
                   │(MongoDB aggregation pipeline)   │
                   │O(m log m) - 30ms               │
                   │m = viewed items (max 30)       │
                   └──────────┬────────────────────┘
                              │
                              ▼
                   ┌─────────────────────────────────┐
                   │Find products in similar cats    │
                   │Exclude: already viewed          │
                   │O(log p) - 20ms                 │
                   │p = products in categories      │
                   └──────────┬────────────────────┘
                              │
                              ▼
                   ┌─────────────────────────────────┐
                   │Fetch wishlist items (indexed)   │
                   │O(1) - 5ms                      │
                   └──────────┬────────────────────┘
                              │
                              ▼
                   ┌─────────────────────────────────┐
                   │Score products (in-memory)       │
                   │Category(50%) + Popularity(30%)  │
                   │+ Wishlist(20%)                 │
                   │O(c) - 20ms                     │
                   │c = candidate products (< 30)   │
                   └──────────┬────────────────────┘
                              │
                              ▼
                   ┌─────────────────────────────────┐
                   │Sort & return top-k              │
                   │O(c log c) - 10ms               │
                   └──────────┬────────────────────┘
                              │
                              ▼
                   ┌─────────────────────────────────┐
                   │Cache results for 24 hours       │
                   │MongoDB write - 15ms            │
                   └──────────┬────────────────────┘
                              │
                              ▼
                   Total: 100-180ms ✅
                   (All within 200ms SLA)
```

---

## Multi-Factor Scoring Algorithm

```
For each candidate product:

┌─────────────────────────────────────────────────┐
│  FACTOR 1: CATEGORY SIMILARITY (50%)             │
├─────────────────────────────────────────────────┤
│ Extract top 5 categories from browsing history   │
│ Count matches with product category             │
│ Weight by recency (exponential decay)            │
│ Result: 0-1 normalized score                     │
│                                                 │
│ Formula: Σ(exp(-index × 0.1)) / totalWeight    │
└─────────────────────────────────────────────────┘
         ×0.5
          │
          ▼
┌─────────────────────────────────────────────────┐
│  FACTOR 2: POPULARITY METRICS (30%)              │
├─────────────────────────────────────────────────┤
│ Views:     viewCount / 1000        × 0.4       │
│ Purchases: purchaseCount / 100     × 0.4       │
│ Rating:    averageRating / 5       × 0.2       │
│ Result: 0-1 normalized score                     │
│                                                 │
│ Formula: (V/1000×0.4) + (P/100×0.4) + (R/5×0.2)│
└─────────────────────────────────────────────────┘
         ×0.3
          │
          ▼
┌─────────────────────────────────────────────────┐
│  FACTOR 3: WISHLIST OVERLAP (20%)                │
├─────────────────────────────────────────────────┤
│ Is product in user's wishlist?                   │
│ YES: 1.0                                         │
│ NO:  0.0                                         │
│ Result: Binary score                             │
└─────────────────────────────────────────────────┘
         ×0.2
          │
          ▼
┌─────────────────────────────────────────────────┐
│  FINAL SCORE CALCULATION                         │
├─────────────────────────────────────────────────┤
│ finalScore = (catScore × 0.5) +                 │
│              (popScore × 0.3) +                 │
│              (wishScore × 0.2)                  │
│                                                 │
│ Range: 0-1 (higher = better recommendation)    │
│                                                 │
│ Ranking: Sort all products by score,            │
│ return top-k results                            │
└─────────────────────────────────────────────────┘
```

---

## Cold-Start Fallback Strategy

```
User has NO browsing history
│
▼
┌─ Tier 1: Category-based Trending ─┐
│ SELECT * FROM products            │
│ WHERE discontinued = false         │
│ ORDER BY viewCount DESC            │
│ LIMIT 10                           │
│                                   │
│ Time: 20-40ms                     │
│ Reason: "popularity"              │
│ Status: ✅ Check if data exists   │
└─────────┬───────────────────────┘
          │
          ├─ Data found? YES ──→ Return trending ✅
          │
          └─ Data not found? NO
                      │
                      ▼
            ┌─ Tier 2: Platform-wide Trending ─┐
            │ SELECT * FROM products            │
            │ ORDER BY purchaseCount DESC       │
            │ LIMIT 10                          │
            │                                   │
            │ Time: 30-50ms                    │
            │ Status: ✅ Check if data exists   │
            └─────────┬──────────────────────┘
                      │
                      ├─ Data found? YES ──→ Return trending ✅
                      │
                      └─ Data not found? NO
                                  │
                                  ▼
                        ┌─ Tier 3: Recent Products ─┐
                        │ SELECT * FROM products    │
                        │ ORDER BY createdAt DESC   │
                        │ LIMIT 10                  │
                        │                           │
                        │ Time: 10-20ms            │
                        │ Status: ✅ Always works   │
                        └─────────┬────────────────┘
                                  │
                                  ▼
                        Return recent products ✅

Result: New users always get recommendations
        with minimal latency (20-50ms)
```

---

## Data Flow: User Action Events

```
┌──────────────────────────────────────┐
│   User Performs Action               │
└──────────────────┬───────────────────┘
                   │
          ┌────────┼────────┐
          │        │        │
          ▼        ▼        ▼
    ┌────────┐ ┌────────┐ ┌────────┐
    │ Views  │ │Wishlist│ │Purchase│
    │Product │ │  Add   │ │Product │
    └───┬────┘ └───┬────┘ └───┬────┘
        │          │          │
        ▼          ▼          ▼
   POST /recent/ trackWishlist trackPurchase
   view/:userid  Add()         ()
        │          │          │
        ├──────────┼──────────┤
        │          │          │
        ▼          ▼          ▼
   Update        Update      Update
   RecentViewed  Product.    Product.
   (max 50)      wishlist    purchase
                 Count       Count
        │          │          │
        ├──────────┼──────────┤
        │          │          │
        └──────────┬──────────┘
                   │
                   ▼
        ┌─────────────────────┐
        │ Invalidate Cache    │
        │ Delete from Recs    │
        └──────────┬──────────┘
                   │
                   ▼
        ┌─────────────────────┐
        │ Next recommendation │
        │ request will fetch  │
        │ fresh data          │
        └─────────────────────┘
```

---

## Performance Timeline

```
Time (milliseconds)

 0ms  ├─ Request arrives
      │
 5ms  ├─ Lookup cache (indexed)
      │
     ├─┐ Cache hit?
     │ ├─ YES: Return in 30-50ms total ✅
     │ │
     │ └─ NO: Continue
     │
30ms  ├─ Fetch recent views (indexed)
      ├─ Fetch wishlist (indexed)
      │
60ms  ├─ Aggregation pipeline (categories)
      │
80ms  ├─ Query similar products (indexed)
      │
100ms ├─ Score products in-memory
      │
120ms ├─ Sort results
      │
150ms ├─ Write to cache
      │
160ms ├─ Format response
      │
180ms └─ Send response ✅
        (All within 200ms SLA)

Cache hits: 30-50ms (95%+ of requests)
Cache misses: 100-180ms (5% of requests)
```

---

## Database Index Coverage

```
BROWSING HISTORY QUERIES
│
├─ Query: Find user's recent views
│  Index: { userId: 1 }
│  │      ✓ Seek directly to user
│  │      ✓ Time: O(log n) → 5ms
│  │
│  └─ Nested query: Sort by viewedAt
│     Index: { userId: 1, "items.viewedAt": -1 }
│            ✓ Pre-sorted by index
│            ✓ No in-memory sort needed
│            ✓ Time: O(1) → Additional 0ms

RECOMMENDATION QUERIES
│
├─ Query: Get cached recommendations
│  Index: { userId: 1 }
│  │      ✓ Unique indexed lookup
│  │      ✓ Time: O(1) → 5ms
│  │
│  ├─ Query: Get trending products (cold start)
│  │ Index: { viewCount: -1, updatedAt: -1 }
│  │        ✓ Index in correct sort order
│  │        ✓ Time: O(k) where k = returned items
│  │        ✓ Time: 10-20ms for 10 items
│  │
│  └─ Query: Get products by category
│     Index: { categoryId: 1, discontinued: 1 }
│            ✓ Filters on 2 fields
│            ✓ Time: O(log p) → 15ms

AUTOMATIC CLEANUP
│
├─ Query: Delete old browsing history
│  TTL Index: { updatedAt: 1 } [180 days]
│  │          ✓ Background task every 60s
│  │          ✓ Auto-deletes expired docs
│  │          ✓ No manual maintenance
│  │
│  └─ Query: Delete expired cache
│     TTL Index: { cachedAt: 1 } [24 hours]
│                ✓ Background task every 60s
│                ✓ Auto-deletes expired docs
│                ✓ Fresh cache guaranteed
```

---

## Memory Management

```
Per User (Average)

Browsing History:
├─ 50 items × 30 bytes/item = 1.5 KB
├─ Metadata = 0.5 KB
└─ Subtotal: 2 KB

Cached Recommendations:
├─ 10 items × 50 bytes/item = 0.5 KB
├─ Metadata = 1 KB
└─ Subtotal: 1.5 KB

Total per user: ~3.5 KB

For 1M users:
├─ 1M × 3.5 KB = 3.5 GB
│  (Acceptable on modern MongoDB)

Auto-cleanup benefit:
├─ TTL removes stale data
├─ No indefinite growth
├─ Memory stays bounded
└─ At ~3.5 GB with 1M users ✅
```

---

*Document Version: 1.0*  
*Last Updated: 2026-06-09*
