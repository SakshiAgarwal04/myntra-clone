const mongoose = require("mongoose");

const AuditLogSchema = new mongoose.Schema(
  {
    transactionId: { type: mongoose.Schema.Types.ObjectId, ref: "Transaction", index: true },
    event: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdBy: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AuditLog", AuditLogSchema);
