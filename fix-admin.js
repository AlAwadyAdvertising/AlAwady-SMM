require('dotenv').config(); // ✅ تمت إضافة السطر ده لقراءة ملف البيئة
const mongoose = require("mongoose");
const User = require("./models/User"); // تأكد أن المسار لموديل المستخدم صحيح

// ✅ قراءة رابط الاتصال السحابي الخاص بك الموجود في ملف .env
const mongoURI = process.env.MONGO_URI; 

if (!mongoURI) {
    console.error("❌ لم يتم العثور على رابط قاعدة البيانات MONGO_URI في ملف .env");
    process.exit(1);
}

mongoose.connect(mongoURI)
  .then(async () => {
    console.log("تم الاتصال بقاعدة البيانات...");
    
    // استبدل رقم الهاتف برقم هاتفك الذي سجلت به في الموقع
    const phoneNum = "01000035229"; 

    const updatedUser = await User.findOneAndUpdate(
      { phone: phoneNum },
      { $set: { role: "admin", balance: 1000000 } }, // جعلناه أدمن وأعطيناه رصيد للتجربة
      { new: true }
    );

    if (updatedUser) {
      console.log(`✅ تم بنجاح! المستخدم ${updatedUser.name} أصبح الآن Admin ورصيده مليون جنيه.`);
    } else {
      console.log("❌ لم يتم العثور على مستخدم بهذا الرقم، تأكد من الرقم المسجل.");
    }
    
    process.exit();
  })
  .catch(err => {
      console.error("خطأ في الاتصال:", err);
      process.exit(1);
  });