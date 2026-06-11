const mongoose = require("mongoose");

const BagItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    size: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["active", "saved"],
      default: "active",
      required: true,
    },
  },
  { timestamps: true, optimisticConcurrency: true }
);

BagItemSchema.index(
  { userId: 1, productId: 1, size: 1, status: 1 },
  { unique: true }
);

module.exports = mongoose.model("Bag", BagItemSchema);
