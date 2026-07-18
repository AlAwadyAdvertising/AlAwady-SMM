const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, unique: true, required: true },
  email: { type: String, unique: true, sparse: true }, // sparse تسمح بترك الإيميل فارغاً دون تعارض
  password: { type: String, required: true },
  avatar: { type: String, default: "https://cdn-icons-png.flaticon.com/512/149/149071.png" },
  balance: { 
    type: Number, 
    default: 0,
    min: [0, 'عفواً، لا يمكن أن يقل الرصيد عن صفر'] // صمام الأمان لمنع الرصيد السالب
  },
  isBlocked: { type: Boolean, default: false }, // خاصية الحظر
  role: {
    type: String,
    enum: ["user", "admin", "mod"], // تم تغيير moderator إلى mod لتطابق الكود
    default: "user"
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("User", userSchema);