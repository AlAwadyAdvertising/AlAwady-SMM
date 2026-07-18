const router = require("express").Router();
const multer = require("multer");
const Charge = require("../models/Charge");
const Notification = require("../models/Notification");
const auth = require("../middleware/auth");
const path = require("path");

// إعداد التخزين للصور
const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname)); 
  }
});

const upload = multer({ storage });

// 📤 استقبال طلب شحن جديد
router.post("/", auth, upload.single("image"), async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || !req.file) {
      return res.status(400).send("يجب إدخال المبلغ وإرفاق صورة الإيصال");
    }

    const charge = new Charge({
      userId: req.user.id,
      requestedAmount: Number(amount),
      image: req.file.filename,
      status: "pending"
    });

    await charge.save();

    // 1. إرسال إشعار داخلي للوحة التحكم
    await new Notification({
      message: `💳 طلب شحن جديد بمبلغ ${amount} ج.م من ${req.user.name}`,
      type: "charge"
    }).save();

    // 2. 🚨 إشعار فوري لواتساب العوضي (التنبيه الشخصي)
    if (global.whatsappClient) {
      // 💡 ضع رقمك الشخصي هنا (الرقم اللي هيستلم التنبيهات)
      const myAdminNumber = "201000035229@c.us"; 
      
      const adminAlertMsg = `🚨 *تنبيه: طلب شحن جديد* 🚨\n\n👤 العميل: *${req.user.name}*\n💰 المبلغ المطلوب: *${amount} ج.م*\n📸 الحالة: في انتظار مراجعة الإيصال.\n\n📱 _ادخل الآن للوحة التحكم لمراجعة الصورة والموافقة._`;

      try {
        await global.whatsappClient.sendMessage(myAdminNumber, adminAlertMsg);
      } catch (err) {
        console.log("فشل إرسال تنبيه الشحن للأدمن: " + err.message);
      }
    }

    res.send("تم إرسال الطلب بنجاح ✅");
  } catch (err) {
    console.error(err);
    res.status(500).send("حدث خطأ في الخادم أثناء معالجة الطلب");
  }
});

module.exports = router;