const axios = require("axios");
const Order = require("../models/Order");

async function updateOrders() {
  try {

    const pendingOrders = await Order.find({ status: "pending" });

    for (let order of pendingOrders) {

      const res = await axios.post("https://peakerr.com/api/v2", null, {
        params: {
          key: process.env.SMM_API_KEY,
          action: "status",
          order: order.externalId
        }
      });

      const status = res.data.status;

      if (status === "Completed") {
        order.status = "completed";
      } else if (status === "Canceled") {
        order.status = "cancelled";
      } else {
        order.status = "pending";
      }

      await order.save();
    }

    console.log("✅ Auto Status Updated");

  } catch (err) {
    console.log("❌ Auto Status Error:", err.message);
  }
}

module.exports = updateOrders;