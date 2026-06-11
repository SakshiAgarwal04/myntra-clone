// ===== DNS FIX - Add this at the VERY TOP =====
const dns = require('node:dns').promises;
dns.setServers(['1.1.1.1', '8.8.8.8']);
// ==============================================

const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const userrouter = require("./routes/Userroutes");
const categoryrouter = require("./routes/Categoryroutes");
const productrouter = require("./routes/Productroutes");
const Bagroutes = require("./routes/Bagroutes");
const Wishlistroutes = require("./routes/Wishlistroutes");
const OrderRoutes = require("./routes/OrderRoutes");
const RecentRoutes = require("./routes/RecentRoutes");
const NotificationRoutes = require("./routes/NotificationRoutes");
const TransactionRoutes = require("./routes/TransactionRoutes");
const { initializeIndexes } = require("./config/indexStrategy");
const cors = require('cors');

dotenv.config();

const app = express();

app.use(express.json());
app.use(cors({
  origin: '*', 
  credentials: true, 
}));

app.get("/", (req, res) => {
  res.send("✅ Myntra backend in working");
});

app.use("/user", userrouter);
app.use("/category", categoryrouter);
app.use("/product", productrouter);
app.use("/bag", Bagroutes);
app.use("/wishlist", Wishlistroutes);
app.use("/Order", OrderRoutes);
app.use("/recent", RecentRoutes);
app.use("/notifications", NotificationRoutes);
app.use("/transactions", TransactionRoutes);

// MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("✅ Mongodb connected successfully");
    
    // Initialize recommendation engine indexes
    try {
      await initializeIndexes();
    } catch (error) {
      console.warn("⚠️  Could not initialize indexes:", error.message);
      // Don't block startup if indexing fails
    }
  })
  .catch((err) => {
    console.log("❌ MongoDB connection error:", err.message);
  });

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server is running on port ${PORT}`));