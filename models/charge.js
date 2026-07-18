const mongoose = require("mongoose");

const ChargeSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  // المبلغ الذي ادخله المستخدم في الطلب
  requestedAmount: Number,

  // المبلغ الفعلي الذي سيضيفه الأدمن للمحفظة
  approvedAmount: { 
    type: Number, 
    default: 0 
  },

  image: String, // اسم صورة الإيصال في مجلد uploads

  status: {
    type: String,
    default: "pending" // pending / approved / rejected
  },

  reviewedBy: String, // معرف الأدمن الذي راجع الطلب

}, { timestamps: true });

module.exports = mongoose.model("Charge", ChargeSchema);