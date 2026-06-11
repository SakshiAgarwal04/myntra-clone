const express = require("express");
const router = express.Router();
const Transaction = require("../models/Transaction");
const AuditLog = require("../models/AuditLog");
const crypto = require("node:crypto");
const PDFDocument = require("pdfkit");

// Idempotent webhook endpoint for payment providers
router.post("/webhook", async (req, res) => {
  try {
    const { provider, providerEventId, userId, amount, currency = "INR", paymentMethod, status = "completed", metadata = {} } = req.body;

    if (!provider || !providerEventId) {
      return res.status(400).json({ message: "provider and providerEventId are required" });
    }

    // Idempotency: if providerEventId already processed, return existing
    const existing = await Transaction.findOne({ provider, providerEventId });
    if (existing) {
      await AuditLog.create({ transactionId: existing._id, event: "webhook_duplicate", data: req.body });
      return res.status(200).json({ message: "Already processed", transactionId: existing._id });
    }

    const invoiceId = `INV-${crypto.randomUUID()}`;

    const tx = await Transaction.create({ userId, amount, currency, paymentMethod, status, provider, providerEventId, metadata, invoiceId });

    await AuditLog.create({ transactionId: tx._id, event: "created", data: req.body });

    return res.status(201).json({ message: "Transaction created", transactionId: tx._id });
  } catch (error) {
    console.error("Webhook error", error);
    return res.status(500).json({ message: "Webhook processing failed" });
  }
});

// List transactions with server-side filtering, sorting and pagination
router.get("/", async (req, res) => {
  try {
    const { userId, status, paymentMethod, from, to, sortBy = "createdAt", order = "desc", page = 1, limit = 25 } = req.query;

    const q = {};
    if (userId) q.userId = userId;
    if (status) q.status = status;
    if (paymentMethod) q.paymentMethod = paymentMethod;
    if (from || to) q.createdAt = {};
    if (from) q.createdAt.$gte = new Date(from);
    if (to) q.createdAt.$lte = new Date(to);

    const numericLimit = Math.min(Number(limit) || 25, 1000);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * numericLimit;

    const docs = await Transaction.find(q)
      .sort({ [sortBy]: order === "asc" ? 1 : -1 })
      .skip(skip)
      .limit(numericLimit)
      .lean();

    const total = await Transaction.countDocuments(q);

    return res.json({ data: docs, total, page: Number(page) || 1, limit: numericLimit });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Failed to list transactions" });
  }
});

// Stream CSV export to avoid high memory usage
router.get("/export.csv", async (req, res) => {
  try {
    const { userId, status, paymentMethod } = req.query;
    const q = {};
    if (userId) q.userId = userId;
    if (status) q.status = status;
    if (paymentMethod) q.paymentMethod = paymentMethod;

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="transactions-${Date.now()}.csv"`);

    // CSV header
    res.write("transactionId,userId,invoiceId,amount,currency,paymentMethod,status,createdAt\n");

    const cursor = Transaction.find(q).cursor();
    for await (const doc of cursor) {
      const row = [
        doc._id,
        doc.userId,
        doc.invoiceId || "",
        doc.amount ?? "",
        doc.currency ?? "",
        doc.paymentMethod ?? "",
        doc.status ?? "",
        doc.createdAt ? new Date(doc.createdAt).toISOString() : "",
      ];
      res.write(row.map((v) => String(v).replace(/\n/g, " ")).join(",") + "\n");
    }

    res.end();
  } catch (error) {
    console.error("CSV export error", error);
    res.status(500).json({ message: "Failed to export CSV" });
  }
});

// Generate PDF receipt for a transaction
router.get(":id/receipt.pdf", async (req, res) => {
  try {
    const tx = await Transaction.findById(req.params.id).lean();
    if (!tx) return res.status(404).json({ message: "Transaction not found" });

    // Ensure invoiceId exists
    if (!tx.invoiceId) {
      const invoiceId = `INV-${crypto.randomUUID()}`;
      await Transaction.updateOne({ _id: tx._id }, { $set: { invoiceId } });
      tx.invoiceId = invoiceId;
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="receipt-${tx.invoiceId}.pdf"`);

    const doc = new PDFDocument({ size: "A4", margin: 50 });
    doc.pipe(res);

    doc.fontSize(20).text("Receipt", { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(`Invoice: ${tx.invoiceId}`);
    doc.text(`Transaction ID: ${tx._id}`);
    doc.text(`User ID: ${tx.userId}`);
    doc.text(`Amount: ${tx.amount} ${tx.currency || ""}`);
    doc.text(`Payment Method: ${tx.paymentMethod || ""}`);
    doc.text(`Status: ${tx.status}`);
    doc.text(`Date: ${tx.createdAt ? new Date(tx.createdAt).toISOString() : new Date().toISOString()}`);

    doc.moveDown();
    doc.text("Thank you for your purchase.");

    doc.end();

    await AuditLog.create({ transactionId: tx._id, event: "receipt_generated", data: { invoiceId: tx.invoiceId } });
  } catch (error) {
    console.error("Receipt generation error", error);
    return res.status(500).json({ message: "Failed to generate receipt" });
  }
});

module.exports = router;
