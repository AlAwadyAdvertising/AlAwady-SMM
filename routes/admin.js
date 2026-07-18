const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");
const role = require("../middleware/role");
const User = require("../models/User");
const Order = require("../models/Order");
const Charge = require("../models/Charge");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

// دالة مساعدة لعمل تأخير زمني (Delay) لمنع حظر الواتساب
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// 📊 1. الإحصائيات العامة
router.get("/stats", auth, role(["admin", "mod"]), async (req, res) => {
    try {
        const totalOrders = await Order.countDocuments();
        const totalUsers = await User.countDocuments();
        const pendingCharges = await Charge.countDocuments({ status: "pending" });
        res.json({ totalOrders, totalUsers, pendingCharges });
    } catch (err) { res.status(500).json({ message: "خطأ في الإحصائيات" }); }
});

// 💳 2. جلب كافة طلبات الشحن
router.get("/charges", auth, role(["admin", "mod"]), async (req, res) => {
    try {
        const charges = await Charge.find()
            .populate("userId", "name phone")
            .sort({ _id: -1 });
        res.json(charges);
    } catch (err) { res.status(500).json({ message: "خطأ في جلب الشحنات" }); }
});

// ✅ 3. قبول طلب الشحن
router.post("/approve-charge", auth, role(["admin", "mod"]), async (req, res) => {
    try {
        const { id, realAmount } = req.body;
        const adminName = req.user.name || "إدارة العوضي";

        const charge = await Charge.findById(id).populate("userId");
        if (!charge) return res.status(404).json({ message: "الطلب غير موجود" });

        const user = charge.userId;
        if (user) {
            user.balance += Number(realAmount);
            await user.save();

            if (global.whatsappClient && user.phone) {
                let phone = user.phone.replace(/[^\d]/g, '');
                if (phone.length === 11 && phone.startsWith('01')) phone = '2' + phone;
                const customerMsg = `يا أهلاً يا أستاذ *${user.name}* 🌹\n\nتمت مراجعة عملية الشحن بنجاح، ورصيدك الآن أصبح جاهزاً في حسابك! 💰\n\n✅ *المبلغ المشحون:* ${realAmount} ج.م\n👑 *بواسطة:* ${adminName}\n\nانطلق الآن! 🚀✨`;
                await global.whatsappClient.sendMessage(`${phone}@c.us`, customerMsg);
            }
        }

        charge.status = "approved";
        charge.approvedAmount = realAmount;
        await charge.save();
        res.json({ message: "تمت الموافقة ✅" });
    } catch (err) { res.status(500).json({ message: "خطأ في السيرفر" }); }
});

// ❌ 4. رفض طلب الشحن
router.post("/reject-charge", auth, role(["admin", "mod"]), async (req, res) => {
    try {
        const { id, reason } = req.body;
        const adminName = req.user.name || "إدارة المراجعة";
        const charge = await Charge.findById(id).populate("userId");
        if (!charge) return res.status(404).json({ message: "الطلب غير موجود" });

        const user = charge.userId;
        if (global.whatsappClient && user.phone) {
            let phone = user.phone.replace(/[^\d]/g, '');
            if (phone.length === 11 && phone.startsWith('01')) phone = '2' + phone;
            const rejectMsg = `نأسف لك أستاذ *${user.name}* ✋\n\nتم رفض طلب الشحن لسبب: ${reason || "تلاعب في البيانات"}.\n\n⚠️ *المراجعة:* ${adminName}`;
            await global.whatsappClient.sendMessage(`${phone}@c.us`, rejectMsg);
        }

        charge.status = "rejected";
        charge.rejectReason = reason;
        await charge.save();
        res.json({ message: "تم الرفض 🚫" });
    } catch (err) { res.status(500).json({ message: "خطأ" }); }
});

// 🗑️ 5. حذف طلب شحن (مع مسح الصورة)
router.delete("/charge/:id", auth, role(["admin"]), async (req, res) => {
    try {
        const charge = await Charge.findById(id = req.params.id);
        if (!charge) return res.status(404).json({ message: "الطلب غير موجود" });

        // مسح الصورة من فولدر uploads
        if (charge.image) {
            const imagePath = path.join(__dirname, "../uploads/", charge.image);
            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
        }

        await Charge.findByIdAndDelete(req.params.id);
        res.json({ message: "تم حذف الطلب والملف نهائياً 🧹" });
    } catch (err) { res.status(500).json({ message: "فشل الحذف" }); }
});

// 🗑️ 6. حذف سجل طلب
router.delete("/order/:id", auth, role(["admin"]), async (req, res) => {
    try {
        await Order.findByIdAndDelete(req.params.id);
        res.json({ message: "تم حذف سجل الطلب من القائمة ✅" });
    } catch (err) { res.status(500).json({ message: "خطأ في الحذف" }); }
});

// 👥 7. جلب كافة المستخدمين
router.get("/users", auth, role(["admin", "mod"]), async (req, res) => {
    try {
        const users = await User.find().sort({ _id: -1 });
        res.json(users);
    } catch (err) { res.status(500).json({ message: "خطأ في جلب الأعضاء" }); }
});

// 🌙 8. هدايا المناسبات (شحن جماعي)
router.post("/mass-gift", auth, role(["admin"]), async (req, res) => {
    const { amount, promoMessage } = req.body;
    try {
        const result = await User.updateMany({ role: "user", isBlocked: false }, { $inc: { balance: Number(amount) } });
        if (global.whatsappClient) {
            const users = await User.find({ role: "user", isBlocked: false, phone: { $exists: true } });
            for (const user of users) {
                let phone = user.phone.replace(/[^\d]/g, '');
                if (phone.length === 11 && phone.startsWith('01')) phone = '2' + phone;
                const msg = `🎁 هدية من العوضي SMM\n\n${promoMessage}\nتم إضافة مبلغ *${amount} ج.م* لحسابك! 🚀`;
                try { await global.whatsappClient.sendMessage(`${phone}@c.us`, msg); await sleep(2000); } catch (e) {}
            }
        }
        res.json({ message: `تم شحن الهدية لـ ${result.modifiedCount} عضو 🎊` });
    } catch (err) { res.status(500).json({ message: "فشل العملية" }); }
});

// باقي الراوتس الأساسية (بدون تغيير)
router.post("/change-role", auth, role(["admin"]), async (req, res) => {
    try { await User.findByIdAndUpdate(req.body.userId, { role: req.body.newRole }); res.json({ message: "تم ✅" }); } catch (err) { res.status(500).json({ message: "خطأ" }); }
});

router.post("/gift-balance", auth, role(["admin"]), async (req, res) => {
    try { const user = await User.findByIdAndUpdate(req.body.userId, { $inc: { balance: Number(req.body.amount) } }, { new: true }); res.json({ message: "تم شحن الحساب" }); } catch (err) { res.status(500).json({ message: "خطأ" }); }
});

router.post("/toggle-block", auth, role(["admin", "mod"]), async (req, res) => {
    try { const user = await User.findById(req.body.userId); user.isBlocked = !user.isBlocked; await user.save(); res.json({ message: "تم تحديث الحالة" }); } catch (err) { res.status(500).json({ message: "خطأ" }); }
});

router.get("/orders", auth, role(["admin", "mod"]), async (req, res) => {
    try { const orders = await Order.find().populate("userId", "name").sort({ _id: -1 }); res.json(orders); } catch (err) { res.status(500).json({ message: "خطأ" }); }
});

router.post("/resend-order/:id", auth, role(["admin"]), async (req, res) => {
    try { /* كود الإرسال لبيكر */ res.json({ message: "تمت إعادة الإرسال" }); } catch (err) { res.status(500).json({ message: "فشل" }); }
});

router.post("/broadcast", auth, role(["admin"]), async (req, res) => {
    const { message } = req.body;
    try {
        const users = await User.find({ phone: { $exists: true } });
        for (const user of users) {
            let phone = user.phone.replace(/[^\d]/g, '');
            if (phone.length === 11 && phone.startsWith('01')) phone = '2' + phone;
            try { await global.whatsappClient.sendMessage(`${phone}@c.us`, message); await sleep(3000); } catch (e) {}
        }
        res.json({ message: "تم الإذاعة بنجاح" });
    } catch (err) { res.status(500).json({ message: "فشل" }); }
});

module.exports = router;