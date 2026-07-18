const router = require("express").Router();
const axios = require("axios");

const API_URL = "https://peakerr.com/api/v2";
const API_KEY = process.env.SMM_API_KEY;

// الإعدادات المالية
const USD_TO_EGP = 200; // سعر الدولار الافتراضي لديك
const PROFIT_PERCENT = 10; // نسبتك

router.get("/", async (req, res) => {
  try {
    const { type = "" } = req.query;
    
    const response = await axios.post(API_URL, null, {
      params: { key: API_KEY, action: "services" }
    });

    let services = response.data;
    const t = type.toLowerCase();

    // 🛠️ نظام الفلترة الذكي الجديد
    services = services.filter(s => {
      const cat = (s.category || "").toLowerCase();
      const name = (s.name || "").toLowerCase();

      // استخراج المنصة والخدمة من الـ type المرسل من الـ HTML (مثال: facebook_comments)
      const [platform, serviceType] = t.split('_');

      // شرط أساسي: يجب أن يحتوي القسم (Category) على اسم المنصة
      if (!cat.includes(platform)) return false;

      // فلترة نوع الخدمة داخل المنصة
      switch (serviceType) {
        case 'followers':
        case 'subscribers':
        case 'members':
          return name.includes("follow") || name.includes("sub") || name.includes("member");
        case 'likes':
          return name.includes("like") || name.includes("reaction") || name.includes("fav");
        case 'views':
          return name.includes("view") || name.includes("play");
        case 'comments': // 👈 إضافة بند التعليقات
          return name.includes("comment");
        case 'shares':
          return name.includes("share") || name.includes("retweet");
        case 'live':
          return name.includes("live") || name.includes("stream");
        case 'hours':
          return name.includes("hour") || name.includes("time");
        default:
          return true; // إذا لم يحدد نوع، اعرض الكل لهذه المنصة
      }
    });

    // ترتيب من الأرخص للأغلى
    services.sort((a, b) => a.rate - b.rate);

    // تحويل السعر وتنسيق البيانات
    const formatted = services.map(s => {
      const basePrice = parseFloat(s.rate) * USD_TO_EGP;
      const finalPrice = basePrice + (basePrice * PROFIT_PERCENT / 100);

      return {
        _id: s.service, // تأكد من استخدام _id ليتوافق مع كود الفرونت إند
        name: s.name,
        price: finalPrice.toFixed(2),
        // 🔒 جعل أقل طلب 1000 دائماً كما طلبت
        min: 1000 
      };
    });

    res.json(formatted);

  } catch (err) {
    console.error("API ERROR:", err.message);
    res.status(500).json({ error: "فشل جلب الخدمات من المزود" });
  }
});

module.exports = router;