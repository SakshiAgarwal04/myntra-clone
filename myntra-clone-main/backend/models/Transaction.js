const mongoose = require("mongoose");

const TransactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    paymentMethod: { type: String },
    status: { type: String, enum: ["pending", "completed", "failed", "refunded"], default: "pending", index: true },
    provider: { type: String },
    providerEventId: { type: String, index: true, unique: true, sparse: true },
    invoiceId: { type: String, unique: true, sparse: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Transaction", TransactionSchema);
