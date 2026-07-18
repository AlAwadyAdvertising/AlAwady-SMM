const express = require("express");
const router = express.Router();
const Order = require("../models/Order"); 
const User = require("../models/User");
const auth = require("../middleware/auth"); 
const axios = require("axios"); // تمت إضافة استدعاء axios هنا

router.post("/", auth, async (req, res) => {
    try {
        // 1. استلام البيانات
        let { serviceId, serviceName, link, quantity, price } = req.body;

        // 2. تنظيف وتحويل الأرقام
        const cleanPrice = parseFloat(String(price || 0).replace(/[^\d.]/g, ''));
        const cleanQuantity = parseInt(quantity || 0);
        const totalCost = (cleanPrice * cleanQuantity) / 1000;

        console.log(`🚀 طلب من ${req.user.name} | التكلفة: ${totalCost}`);

        if (totalCost <= 0) {
            return res.status(400).json({ message: "خطأ في بيانات السعر أو الكمية!" });
        }

        // --- 🛡️ إضافة حاجز الأمان لخصم الرصيد 🛡️ ---
        
        // 3. الخصم الفعلي بشرط أن يكون الرصيد أكبر من أو يساوي التكلفة
        const updatedUser = await User.findOneAndUpdate(
            { 
                _id: req.user.id, 
                balance: { $gte: totalCost } // اخصم فقط لو الرصيد يكفي
            },
            { 
                $inc: { balance: -totalCost } 
            },
            { 
                new: true, 
                runValidators: true 
            }
        );

        if (!updatedUser) {
            return res.status(400).json({ 
                message: "❌ رصيدك الحالي لا يسمح بإتمام الطلب، يرجى شحن المحفظة." 
            });
        }

        console.log("💰 الرصيد الجديد بعد التأمين:", updatedUser.balance);

        // --- 🚀 إرسال الطلب الفعلي لمزود الخدمة (Peaker API) 🚀 ---
        let externalId = null;
        try {
            const peakerResponse = await axios.post("https://peakerr.com/api/v2", null, {
                params: {
                    key: process.env.SMM_API_KEY, // المفتاح السري الخاص بك من ملف .env
                    action: "add",
                    service: serviceId,
                    link: link,
                    quantity: cleanQuantity
                }
            });

            // التأكد من أن المزود قبل الطلب ورجع رقم الطلب (order)
            if (peakerResponse.data && peakerResponse.data.order) {
                externalId = peakerResponse.data.order;
                console.log(`✅ تم إرسال الطلب للمزود بنجاح، رقم الطلب الخارجي: ${externalId}`);
            } else {
                // في حال فشل المزود في قبول الطلب (مثل رابط خاطئ من العميل)
                console.error("❌ المزود رفض الطلب:", peakerResponse.data);
                
                // استرجاع الرصيد للعميل فورا
                await User.findByIdAndUpdate(req.user.id, { $inc: { balance: totalCost } });
                return res.status(400).json({ 
                    message: "❌ فشل إرسال الطلب للمزود (تأكد من صحة الرابط)، تم استرجاع رصيدك." 
                });
            }
        } catch (apiError) {
            console.error("❌ خطأ في الاتصال بالمزود:", apiError.message);
            // استرجاع الرصيد في حالة حدوث مشكلة في سيرفرات المزود
            await User.findByIdAndUpdate(req.user.id, { $inc: { balance: totalCost } });
            return res.status(500).json({ 
                message: "❌ فشل الاتصال بمزود الخدمة، تم استرجاع رصيدك كاملاً." 
            });
        }

        // 5. حفظ الطلب في قاعدة البيانات بعد ضمان الخصم ونجاح الإرسال للمزود
        const newOrder = new Order({
            userId: updatedUser._id,
            userName: updatedUser.name || "عميل",
            serviceId,
            serviceName,
            link,
            quantity: cleanQuantity,
            price: totalCost,
            status: "pending",
            externalId: externalId // حفظ رقم طلب المزود هنا ليفحصه الطيار الآلي لاحقاً
        });

        await newOrder.save();

        res.status(201).json({ 
            message: "تم الخصم والطلب بنجاح! ✅",
            newBalance: updatedUser.balance 
        });

    } catch (err) {
        console.error("❌ خطأ أثناء تنفيذ الطلب:", err);
        res.status(500).json({ message: "حدث خطأ في السيرفر: " + err.message });
    }
});

module.exports = router;