const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema({
  message: String,
  type: String, // charge / order
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model("Notification", NotificationSchema);