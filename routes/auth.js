const router = require("express").Router();
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// 🟢 تسجيل مستخدم جديد (الاسم، الموبايل، الباسورد) + ترحيب واتساب
router.post("/register", async (req, res) => {
  try {
    const { name, phone, password } = req.body;

    // 1. التحقق من البيانات الأساسية فقط (بدون إيميل)
    if (!name || !phone || !password) {
      return res.status(400).send("املأ كل البيانات");
    }

    if (password.length < 6) {
      return res.status(400).send("الباسورد لازم 6 حروف على الأقل");
    }

    // 2. التحقق من رقم الهاتف فقط (لأن الإيميل مبقاش إلزامي)
    const exists = await User.findOne({ phone });

    if (exists) {
      return res.status(400).send("رقم الهاتف مستخدم بالفعل");
    }

    const hash = await bcrypt.hash(password, 10);

    const user = new User({
      name,
      phone,
      password: hash,
      balance: 0,
      role: "user"
      // لاحظ إننا شيلنا الإيميل من هنا عشان ميضربش error في الداتابيز لو مبعتوش
    });

    await user.save();

    // 📱 إرسال رسالة الترحيب الفورية (فن البيع)
    if (global.whatsappClient && user.phone) {
      try {
        let cleanPhone = user.phone.replace(/[^\d]/g, '');
        if (cleanPhone.length === 11 && cleanPhone.startsWith('01')) {
          cleanPhone = '2' + cleanPhone;
        }

        const welcomeMsg = `أهلاً بك يا أستاذ *${user.name}* نورت عائلة العوضي! ✨\n\nشكراً لكونكم جزءاً من رحلة نجاحنا، وأهلاً بكم كعضو جديد وشريك نجاح في منصتنا.\n\n*العوضي لخدمات السوشيال ميديا*\n_(إحدى فروع العوضي للدعاية والإعلان)_ 🏛️\n\nابدأ الآن استكشاف خدماتنا وانطلق نحو الصدارة! 🚀`;

        await global.whatsappClient.sendMessage(`${cleanPhone}@c.us`, welcomeMsg);
      } catch (err) {
        console.log("فشل إرسال رسالة الترحيب: " + err.message);
      }
    }

    res.send("تم التسجيل بنجاح ✅");
  } catch (err) {
    console.error(err);
    res.status(500).send("خطأ في السيرفر");
  }
});


// 🔵 تسجيل دخول (بالموبايل أو الإيميل) + تضمين الاسم في التوكن
router.post("/login", async (req, res) => {
  try {
    const { email, phone, password } = req.body;

    if ((!email && !phone) || !password) {
      return res.status(400).send("ادخل البيانات");
    }

    const user = await User.findOne({
      $or: [
        { email: email || "no-email-provided" }, // قيمة افتراضية للبحث لو مفيش إيميل
        { phone: phone || "" }
      ]
    });

    if (!user) {
      return res.status(400).send("بيانات غلط");
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(400).send("بيانات غلط");
    }

    // 🔑 إضافة الاسم للتوكن
    const token = jwt.sign(
      { id: user._id, role: user.role, name: user.name }, 
      process.env.JWT_SECRET
    );

    res.json({
      token,
      name: user.name,
      phone: user.phone,
      role: user.role
    });
  } catch (err) {
    res.status(500).send("خطأ في السيرفر");
  }
});

module.exports = router;