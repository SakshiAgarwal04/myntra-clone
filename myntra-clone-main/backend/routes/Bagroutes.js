const express = require("express");
const Bag = require("../models/Bag");
const Product = require("../models/Product");
const router = express.Router();

const MAX_SAVE_RETRIES = 3;

async function saveBagItemWithRetry(item) {
  let attempts = 0;

  while (attempts < MAX_SAVE_RETRIES) {
    try {
      return await item.save();
    } catch (error) {
      if (error.code === 11000) {
        const existing = await Bag.findOne({
          userId: item.userId,
          productId: item.productId,
          size: item.size,
          status: item.status,
        });

        if (!existing) {
          throw error;
        }

        existing.quantity = Math.max(existing.quantity, item.quantity);
        item = existing;
        attempts += 1;
        continue;
      }

      if (error.name === "VersionError") {
        item = await Bag.findById(item._id);
        if (!item) {
          throw error;
        }
        attempts += 1;
        continue;
      }

      throw error;
    }
  }

  throw new Error("Could not save bag item after retrying due to concurrent updates.");
}

router.post("/", async (req, res) => {
  try {
    const { userId, productId, size, quantity = 1, status = "active" } = req.body;

    if (!userId || !productId || !size) {
      return res.status(400).json({ message: "Missing required bag item fields." });
    }

    if (!["active", "saved"].includes(status)) {
      return res.status(400).json({ message: "Invalid cart item status." });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    if (product.discontinued) {
      return res.status(400).json({ message: "This product is discontinued." });
    }

    const availableStock = product.stock ?? 0;
    if (status === "active" && quantity > availableStock) {
      return res.status(400).json({
        message: `Only ${availableStock} unit(s) are available for this product.`,
      });
    }

    let bagItem = await Bag.findOne({ userId, productId, size, status });

    if (bagItem) {
      if (status === "active") {
        bagItem.quantity = Math.min(bagItem.quantity + quantity, availableStock);
      } else {
        bagItem.quantity = Math.max(1, quantity);
      }
      bagItem = await saveBagItemWithRetry(bagItem);
      return res.status(200).json(bagItem);
    }

    if (status === "active") {
      const savedItem = await Bag.findOne({ userId, productId, size, status: "saved" });
      if (savedItem) {
        savedItem.status = "active";
        savedItem.quantity = Math.min(savedItem.quantity + quantity, availableStock);
        bagItem = await saveBagItemWithRetry(savedItem);
        return res.status(200).json(bagItem);
      }
    }

    bagItem = new Bag({ userId, productId, size, quantity, status });
    const saveditem = await saveBagItemWithRetry(bagItem);
    res.status(200).json(saveditem);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

router.get("/:userid", async (req, res) => {
  try {
    const bag = await Bag.find({ userId: req.params.userid }).populate(
      "productId"
    );
    res.status(200).json(bag);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

router.patch("/:itemid", async (req, res) => {
  try {
    const { quantity, status } = req.body;
    const bagItem = await Bag.findById(req.params.itemid);
    if (!bagItem) {
      return res.status(404).json({ message: "Bag item not found." });
    }

    const product = await Product.findById(bagItem.productId);
    if (!product) {
      return res.status(404).json({ message: "Associated product not found." });
    }

    const availableStock = product.stock ?? 0;

    if (quantity != null) {
      if (bagItem.status === "active" && quantity > availableStock) {
        return res.status(400).json({
          message: `Only ${availableStock} unit(s) are available for this product.`,
        });
      }
      if (quantity < 1) {
        return res.status(400).json({ message: "Quantity must be at least 1." });
      }
      bagItem.quantity = quantity;
    }

    if (status && status !== bagItem.status) {
      if (!["active", "saved"].includes(status)) {
        return res.status(400).json({ message: "Invalid cart item status." });
      }

      if (status === "active") {
        if (product.discontinued) {
          return res.status(400).json({ message: "This product is discontinued." });
        }

        const existingActive = await Bag.findOne({
          userId: bagItem.userId,
          productId: bagItem.productId,
          size: bagItem.size,
          status: "active",
          _id: { $ne: bagItem._id },
        });

        bagItem.status = "active";
        bagItem.quantity = Math.min(bagItem.quantity, availableStock);

        if (existingActive) {
          existingActive.quantity = Math.min(
            existingActive.quantity + bagItem.quantity,
            availableStock
          );
          await saveBagItemWithRetry(existingActive);
          await bagItem.deleteOne();
          return res.status(200).json(existingActive);
        }
      } else {
        const existingSaved = await Bag.findOne({
          userId: bagItem.userId,
          productId: bagItem.productId,
          size: bagItem.size,
          status: "saved",
          _id: { $ne: bagItem._id },
        });

        bagItem.status = "saved";
        if (existingSaved) {
          existingSaved.quantity = Math.max(existingSaved.quantity, bagItem.quantity);
          await saveBagItemWithRetry(existingSaved);
          await bagItem.deleteOne();
          return res.status(200).json(existingSaved);
        }
      }
    }

    const updatedItem = await saveBagItemWithRetry(bagItem);
    res.status(200).json(updatedItem);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
});

router.delete("/:itemid", async (req, res) => {
  try {
    await Bag.findByIdAndDelete(req.params.itemid);
    res.status(200).json({ message: "Item removed from bag" });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Error removing item from bag" });
  }
});

module.exports = router;
