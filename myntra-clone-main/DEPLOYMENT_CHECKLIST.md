# Deployment & Verification Checklist

## Pre-Deployment

### Code Review
- [ ] All 4 new files created and reviewed
- [ ] All 3 model updates reviewed
- [ ] Routes updated correctly
- [ ] No breaking changes to existing API
- [ ] Error handling implemented
- [ ] Logging added for debugging

### Testing (Local)
```bash
# Install dependencies (if needed)
npm install

# Start MongoDB locally
mongod

# Run server
node server.js

# Check console for:
# ✅ Mongodb connected successfully
# ✅ [All indexes created successfully]
```

- [ ] Server starts without errors
- [ ] Indexes initialized successfully
- [ ] No database connection issues
- [ ] No module import errors

### Database Setup
- [ ] MongoDB running
- [ ] Database accessible
- [ ] Network connectivity verified
- [ ] Credentials correct

---

## Deployment Steps

### Step 1: Code Deployment
```bash
# 1. Pull latest code
git pull origin main

# 2. Install new dependencies (if needed)
npm install

# 3. Verify files exist
ls -la backend/models/Recommendation.js
ls -la backend/services/RecommendationEngine.js
ls -la backend/config/indexStrategy.js

# 4. Check syntax
node -c backend/services/RecommendationEngine.js
node -c backend/config/indexStrategy.js
node -c backend/routes/RecentRoutes.js
```

- [ ] All files deployed
- [ ] No syntax errors
- [ ] Correct file permissions
- [ ] Dependencies installed

### Step 2: Server Restart
```bash
# Stop current server
# Start updated server
node server.js

# Monitor startup logs
```

**Expected output:**
```
✅ Mongodb connected successfully
🔍 Initializing recommendation engine indexes...
✅ Created index: products (viewCount, updatedAt)
✅ Created index: products (purchaseCount)
✅ Created index: products (categoryId, discontinued)
... (13 indexes total)
✅ All indexes created successfully!
✅ Server is running on port 5000
```

- [ ] Server started successfully
- [ ] All 13 indexes created
- [ ] No errors in logs
- [ ] Ready for traffic

---

## Post-Deployment Verification

### 1. Database Indexes Verification

```bash
# Connect to MongoDB
mongosh myntra_db

# Verify Product indexes (4)
db.products.getIndexes()
# Should show:
#   - idx_popularity_recency
#   - idx_purchase_count
#   - idx_category_availability
#   - idx_stock (and default _id)

# Verify RecentViewed indexes (3)
db.recentvieweds.getIndexes()
# Should show:
#   - idx_user_id
#   - idx_user_recency
#   - idx_ttl_180days

# Verify Recommendation indexes (3)
db.recommendations.getIndexes()
# Should show:
#   - idx_user_recommendations
#   - idx_ttl_24hours

# Verify Wishlist indexes (2)
db.wishlists.getIndexes()
# Should show:
#   - idx_user_wishlist
#   - idx_product_wishlist
```

- [ ] All 13 indexes present
- [ ] TTL indexes configured correctly
- [ ] No duplicate indexes
- [ ] Index sizes reasonable

### 2. API Endpoint Testing

**Test 1: Record Product View**
```bash
curl -X POST http://localhost:5000/recent/view/USER_ID \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "507f1f77bcf86cd799439011"
  }'

# Expected response: { items: [...], message: "View tracked successfully" }
# Status: 200 OK
```

- [ ] Endpoint responds with 200
- [ ] Records view successfully
- [ ] Returns populated items

**Test 2: Get Browsing History**
```bash
curl http://localhost:5000/recent/USER_ID

# Expected response: { items: [...] }
# Status: 200 OK
```

- [ ] Endpoint responds with 200
- [ ] Returns last 20 items
- [ ] Items properly populated

**Test 3: Get Recommendations (NEW)**
```bash
curl "http://localhost:5000/recent/recommendations/USER_ID?limit=10"

# Expected response:
# {
#   "recommendations": [...],
#   "count": 10,
#   "algorithm": { ... }
# }
# Status: 200 OK
```

- [ ] Endpoint responds with 200
- [ ] Returns recommendations array
- [ ] Algorithm metadata included
- [ ] Response time < 200ms

**Test 4: Clear History**
```bash
curl -X DELETE http://localhost:5000/recent/USER_ID

# Expected response: { message: "History cleared successfully" }
# Status: 200 OK
```

- [ ] Endpoint responds with 200
- [ ] Clears history successfully
- [ ] Cache invalidated

### 3. Performance Testing

**Load Test Script:**
```bash
# Install artillery (if not already)
npm install -g artillery

# Create test file: load-test.yml
```

```yaml
config:
  target: "http://localhost:5000"
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Ramp up"
    - duration: 300
      arrivalRate: 30
      name: "High load"

scenarios:
  - name: "Recommendation workflow"
    flow:
      - post:
          url: "/recent/view/USER_ID"
          json:
            productId: "507f1f77bcf86cd799439011"
      - get:
          url: "/recent/recommendations/USER_ID"
      - think: 5
```

```bash
# Run load test
artillery run load-test.yml

# Verify results:
# - p50 latency: < 50ms (cache hits)
# - p95 latency: < 160ms
# - p99 latency: < 200ms
# - Error rate: < 0.1%
```

- [ ] Response times within SLA
- [ ] No errors under load
- [ ] Database handles concurrency
- [ ] Cache hit rate > 90%

### 4. Data Validation

```bash
# Check browsing history limit (should be ≤ 50)
db.recentvieweds.aggregate([
  { $project: { userId: 1, itemCount: { $size: "$items" } } },
  { $match: { itemCount: { $gt: 50 } } }
])
# Should return: [] (empty - no violations)

# Check cache structure
db.recommendations.findOne()
# Should have: userId, recommendations[], cachedAt, isWarmStart, stats

# Verify TTL working (optional, takes time)
db.recentvieweds.findOne()
# Check: updatedAt is recent
# In 180 days, old records should auto-delete
```

- [ ] 50-item limit enforced
- [ ] Cache structure correct
- [ ] TTL indexes functioning

### 5. Frontend Integration

**Update frontend tracking:**
```typescript
// In product/[id].tsx
useEffect(() => {
  const trackView = async () => {
    await api.post(`/recent/view/${userId}`, { productId: id });
  };
  trackView();
}, [id]);

// In index.tsx  
useEffect(() => {
  const fetchRecs = async () => {
    const res = await api.get(`/recent/recommendations/${userId}?limit=10`);
    setRecommendations(res.recommendations);
  };
  fetchRecs();
}, []);
```

- [ ] Import RecommendationEngine utilities
- [ ] Track views on product pages
- [ ] Display recommendations on home
- [ ] Handle loading states
- [ ] Test in mobile app

---

## Monitoring Checklist

### Real-Time Monitoring

**Dashboard Metrics:**
```
┌─────────────────────────────────────────────────────┐
│ Recommendation Engine Metrics Dashboard              │
├─────────────────────────────────────────────────────┤
│ Cache Hit Rate:          [████████░] 95.2%          │
│ Avg Response Time:       [███░░░░░░] 87ms           │
│ P95 Response Time:       [████░░░░░] 155ms          │
│ P99 Response Time:       [█████░░░░] 185ms          │
│ Error Rate:              [░░░░░░░░░] 0.01%          │
│ Concurrent Users:        [███░░░░░░] 45/100         │
│ Database Queries/sec:    [███░░░░░░] 1,250/s        │
│ Cache Size:              [██░░░░░░░] 125MB/500MB    │
└─────────────────────────────────────────────────────┘
```

**Alerts to Set Up:**
- [ ] Response time > 200ms → Alert
- [ ] Cache hit rate < 90% → Warning
- [ ] Error rate > 0.1% → Alert
- [ ] Database size > 5GB → Warning
- [ ] TTL cleanup failures → Alert

### Log Monitoring

```bash
# Watch server logs
tail -f server.log

# Look for patterns:
# ✅ [CACHE HIT] - Healthy
# ✅ [GENERATED] - Cache miss (normal)
# ⚠️  [ERROR] - Investigation needed
# ⚠️  Could not initialize indexes - Non-blocking
```

- [ ] No error spikes
- [ ] Cache hit rate stable
- [ ] Response times consistent
- [ ] TTL cleanup running

### Database Monitoring

```bash
# Check MongoDB metrics
mongosh
> db.serverStatus()

# Look for:
# - Normal memory usage
# - Index usage stats
# - Query performance

# Check collection sizes
> db.recentvieweds.stats()
> db.recommendations.stats()
> db.products.stats()
```

- [ ] Database responsive
- [ ] Indexes being used
- [ ] No slow queries
- [ ] Storage within limits

---

## Rollback Procedure (If Issues)

### Immediate Rollback (Reversible)
```bash
# 1. Stop server
pkill node

# 2. Revert code
git revert HEAD

# 3. Restart server
node server.js

# 4. Verify
curl http://localhost:5000/
```

**Time: < 1 minute**
**Data Loss: None**
**Impact: Recommendations unavailable for ~1 minute**

- [ ] Code reverted
- [ ] Server restarted
- [ ] Service restored

### Clean Rollback (Full Reset)
```bash
# If database issues:

# 1. Drop recommendation cache
mongosh myntra_db
db.recommendations.deleteMany({})

# 2. Keep browsing history intact
# (RecentViewed data stays, just no cached recommendations)

# 3. Keep Product metadata
# (viewCount, purchaseCount data preserved)

# 4. Restart server
# Indexes will be recreated automatically
```

**Time: < 5 minutes**
**Data Loss: None (cache is ephemeral)**
**Impact: Recommendations regenerated fresh on demand**

- [ ] Cache cleared
- [ ] Data preserved
- [ ] Service recovered

---

## Production Handoff Checklist

### Documentation
- [ ] RECOMMENDATION_ENGINE_DESIGN.md reviewed
- [ ] IMPLEMENTATION_GUIDE.md available to team
- [ ] QUICK_REFERENCE.md bookmarked
- [ ] ARCHITECTURE_DIAGRAM.md understood
- [ ] Code comments reviewed

### Team Training
- [ ] Backend team trained on algorithm
- [ ] Frontend team trained on API
- [ ] DevOps team trained on monitoring
- [ ] Support team has runbook

### Runbook Created
- [ ] Common issues documented
- [ ] Resolution procedures written
- [ ] Escalation paths defined
- [ ] Contact information shared

### Monitoring Setup
- [ ] Dashboards created
- [ ] Alerts configured
- [ ] Logs aggregated
- [ ] Metrics collected

### Documentation Updates
- [ ] API docs updated
- [ ] README updated
- [ ] Architecture docs stored
- [ ] Design decisions recorded

---

## First Week Monitoring

### Daily Checks (Week 1)
```
Day 1-3:
✓ Check error logs
✓ Verify response times < 200ms
✓ Monitor database size growth
✓ Check TTL cleanup running
✓ Verify cache hit rate > 90%

Day 4-7:
✓ Collect performance metrics
✓ Review user feedback
✓ Check data integrity
✓ Analyze recommendation quality
✓ Plan optimizations if needed
```

- [ ] No production issues
- [ ] Performance SLA met
- [ ] Data quality verified
- [ ] Team confident

### Metrics to Track (Week 1)

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Avg Response Time | < 120ms | ___ | ___ |
| P95 Response Time | < 160ms | ___ | ___ |
| P99 Response Time | < 200ms | ___ | ___ |
| Cache Hit Rate | > 90% | ___ | ___ |
| Error Rate | < 0.1% | ___ | ___ |
| Database Size | < 5GB | ___ | ___ |

---

## Optimization Opportunities (Post-Deployment)

### If Cache Hit Rate < 90%
- [ ] Increase cache TTL (currently 24h)
- [ ] Review cache invalidation logic
- [ ] Add more recommendation variety
- [ ] Consider Redis layer

### If Response Time > 160ms (P95)
- [ ] Check database indexes
- [ ] Review query plans
- [ ] Consider connection pooling
- [ ] Profile slow queries

### If Memory Growing
- [ ] Verify TTL cleanup running
- [ ] Check for data leaks
- [ ] Review collection sizes
- [ ] Consider data archival

### If Users Report Bad Recommendations
- [ ] Adjust algorithm weights
- [ ] Review category mapping
- [ ] Check popularity metrics
- [ ] Gather user feedback

---

## Success Criteria

### Week 1
- [x] All endpoints working
- [x] Response times < 200ms
- [x] No critical errors
- [x] Users seeing recommendations
- [x] Team confident

### Month 1
- [ ] Cache hit rate > 95%
- [ ] P95 latency < 140ms
- [ ] Zero data loss
- [ ] Positive user feedback
- [ ] Team trained

### Quarter 1
- [ ] CTR on recommendations > 5%
- [ ] Conversion lift > 10%
- [ ] Platform load optimized
- [ ] Scaling plan in place
- [ ] Phase 2 approved

---

## Sign-Off

| Role | Name | Date | Sign-Off |
|------|------|------|----------|
| Backend Lead | ___________ | ____ | ☐ Approved |
| DevOps Lead | ___________ | ____ | ☐ Approved |
| Product Owner | ___________ | ____ | ☐ Approved |
| QA Lead | ___________ | ____ | ☐ Approved |

---

*Deployment Checklist Version: 1.0*  
*Last Updated: 2026-06-09*  
*Print and keep for deployment day*
