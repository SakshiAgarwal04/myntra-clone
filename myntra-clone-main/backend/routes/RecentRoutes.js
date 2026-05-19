const express = require("express");
const Recent = require("../models/RecentViewed");
const router = express.Router();

// Get recent list for a user
router.get("/:userid", async (req, res) => {
  try {
    const recent = await Recent.findOne({ userId: req.params.userid }).populate({ path: 'items.productId', select: 'name images price brand' });
    if (!recent) return res.json({ items: [] });
    // sort by viewedAt desc and limit
    const items = recent.items
      .slice()
      .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt))
      .slice(0, 20);
    res.json({ items });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

// Add a single view (merge)
router.post("/view/:userid", async (req, res) => {
  try {
    const { productId, viewedAt } = req.body;
    if (!productId) return res.status(400).json({ message: "productId required" });

    let recent = await Recent.findOne({ userId: req.params.userid });
    if (!recent) {
      recent = new Recent({ userId: req.params.userid, items: [] });
    }

    // remove existing for productId
    recent.items = recent.items.filter((it) => it.productId.toString() !== productId);
    recent.items.push({ productId, viewedAt: viewedAt ? new Date(viewedAt) : new Date() });

    // sort desc and cap 20
    recent.items = recent.items
      .slice()
      .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt))
      .slice(0, 20);

    await recent.save();
    // return populated items
    const refreshed = await Recent.findOne({ userId: req.params.userid }).populate({ path: 'items.productId', select: 'name images price brand' });
    res.json({ items: refreshed ? refreshed.items : recent.items });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

// Merge local list with server list
router.post("/merge/:userid", async (req, res) => {
  try {
    const { items } = req.body; // items: [{productId, viewedAt}]
    if (!Array.isArray(items)) return res.status(400).json({ message: "items array required" });

    let recent = await Recent.findOne({ userId: req.params.userid });
    if (!recent) recent = new Recent({ userId: req.params.userid, items: [] });

    // combine server and client
    const map = new Map();
    // existing server items
    for (const it of recent.items) {
      map.set(it.productId.toString(), { productId: it.productId.toString(), viewedAt: it.viewedAt });
    }
    // incoming items
    for (const it of items) {
      const pid = it.productId;
      const vt = it.viewedAt ? new Date(it.viewedAt) : new Date();
      const existing = map.get(pid);
      if (!existing || new Date(existing.viewedAt) < vt) {
        map.set(pid, { productId: pid, viewedAt: vt });
      }
    }

    // create sorted array
    const merged = Array.from(map.values())
      .sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt))
      .slice(0, 20)
      .map((it) => ({ productId: it.productId, viewedAt: it.viewedAt }));

    recent.items = merged;
    await recent.save();
    const refreshed = await Recent.findOne({ userId: req.params.userid }).populate({ path: 'items.productId', select: 'name images price brand' });
    res.json({ items: refreshed ? refreshed.items : recent.items });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Something went wrong" });
  }
});

module.exports = router;
