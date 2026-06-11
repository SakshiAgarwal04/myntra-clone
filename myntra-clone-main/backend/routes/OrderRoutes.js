const express = require("express");
const Bag = require("../models/Bag");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { queueNotification } = require("../notifications/notificationQueue");
const router = express.Router();
const mongoose = require("mongoose");

function genrateRandomTracking() {
  const carriers = ["Delhivery", "Bluedart", "Ecom Express", "XpressBees"];
  const statusOptions = [
    "Shipped",
    "Out for Delivery",
    "Delivered",
    "In Transit",
  ];
  const locations = ["Mumbai", "Delhi", "Bangalore", "Hyderabad", "Pune"];
  const randomcarrier = carriers[Math.floor(Math.random() * carriers.length)];
  const randomstatusOptions =
    statusOptions[Math.floor(Math.random() * statusOptions.length)];
  const randomlocations =
    locations[Math.floor(Math.random() * locations.length)];

  return {
    number: "TRK" + Math.floor(Math.random() * 10000000),
    carrier: randomcarrier,
    estimatedDelivery: new Date(
      Date.now() + 5 * 24 * 60 * 60 * 1000
    ).toISOString(),
    currentLocation: randomlocations,
    status: randomstatusOptions,
    timeline: [
      {
        status: "Order placed",
        location: "Warehouse",
        timestamp: new Date().toISOString(),
      },
      {
        status: randomstatusOptions,
        location: randomlocations,
        timestamp: new Date().toISOString(),
      },
    ],
  };
}
router.post("/create/:userId", async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const userid = req.params.userId;
    const bag = await Bag.find({ userId: userid, status: "active" }).populate(
      "productId"
    );

    if (bag.length === 0) {
      session.endSession();
      return res.status(400).json({ message: "No active item in the bag" });
    }

    await session.withTransaction(async () => {
      let total = 0;
      const orderItems = [];

      for (const item of bag) {
        const product = await Product.findById(item.productId._id).session(session);
        if (!product) {
          throw { status: 400, message: `Product for item ${item._id} no longer exists.` };
        }

        if (product.discontinued) {
          throw {
            status: 400,
            message: `Product ${product.name} has been discontinued and cannot be ordered.`,
          };
        }

        if (product.price !== item.productId.price) {
          throw {
            status: 409,
            message: `Price changed for ${product.name}. Please review your cart before checkout.`,
          };
        }

        if (product.stock < item.quantity) {
          throw {
            status: 400,
            message: `Only ${product.stock} unit(s) are available for ${product.name}.`,
          };
        }

        product.stock -= item.quantity;
        await product.save({ session });

        const lineTotal = product.price * item.quantity;
        total += lineTotal;
        orderItems.push({
          productId: product._id,
          size: item.size,
          price: product.price,
          quantity: item.quantity,
        });
      }

      const newOrder = new Order({
        userId: userid,
        date: new Date().toISOString(),
        status: "Processing",
        items: orderItems,
        total,
        shippingAddress: req.body.shippingAddress,
        paymentMethod: req.body.paymentMethod,
        tracking: genrateRandomTracking(),
      });

      await newOrder.save({ session });
      await Bag.deleteMany({ userId: userid, status: "active" }).session(session);

      queueNotification({
        userId: userid,
        title: "Order placed",
        body: "Your order is being processed and you will receive updates shortly.",
        data: { type: "order_update", orderId: String(newOrder._id) },
      });
    });

    session.endSession();
    res.status(200).json({ message: "Order placed successfully" });
  } catch (error) {
    session.endSession();
    console.log(error);
    if (error && error.status) {
      return res.status(error.status).json({ message: error.message });
    }
    return res.status(500).json({ message: "Something went wrong" });
  }
});
router.get("/user/:userid", async (req, res) => {
  try {
    const order = await Order.find({ userId: req.params.userid }).populate(
      "items.productId"
    );
    res.status(200).json(order);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Something went wrong" });
  }
});
module.exports = router;