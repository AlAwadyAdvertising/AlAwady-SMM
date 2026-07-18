const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },
  userName: String, // أضفنا هذا الحقل لاسم العميل
  serviceId: String, 
  serviceName: String,
  link: String,
  quantity: Number,
  price: Number,
  status: {
    type: String,
    default: "pending"
  },
  externalId: String
}, { timestamps: true });

module.exports = mongoose.model("Order", orderSchema);