const express = require("express");
const router = express.Router();
const User = require("../models/User");
const auth = require("../middleware/auth");

// جلب بياناتي (تستخدم لتحديث الرصيد في الهيدر والصفحة الرئيسية)
router.get("/me", auth, async (req, res) => {
    try {
        // نستخدم findById لضمان جلب أحدث رصيد من الداتابيز مباشرة
        const user = await User.findById(req.user.id).select("-password");
        if (!user) return res.status(404).json({ message: "مستخدم غير موجود" });
        
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: "خطأ في الاتصال بالسيرفر" });
    }
});

// تحديث البروفايل
router.post("/update", auth, async (req, res) => {
    try {
        const { name, avatar } = req.body;
        const user = await User.findByIdAndUpdate(
            req.user.id,
            { $set: { name, avatar } },
            { new: true } // ليرجع لنا البيانات بعد التعديل
        ).select("-password");

        res.json({ message: "تم تحديث بياناتك بنجاح ✅", user });
    } catch (err) {
        res.status(500).json({ message: "خطأ أثناء الحفظ" });
    }
});

module.exports = router;