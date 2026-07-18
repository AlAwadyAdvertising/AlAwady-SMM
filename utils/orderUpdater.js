const cron = require('node-cron');
const axios = require('axios');
const Order = require('../models/Order'); // ✅ تم تصحيح المسار بإضافة نقطتين للرجوع للخلف

// وظيفة بتلف على الطلبات وتحدث حالتها
const updateOrdersStatus = async () => {
    try {
        // بنجيب الطلبات اللي حالتها لسه "قيد التنفيذ" وعندها رقم طلب خارجي
        const activeOrders = await Order.find({ 
            status: { $in: ['Processing', 'In progress', 'Pending', 'pending'] },
            externalId: { $exists: true } 
        });

        if (activeOrders.length === 0) return;

        console.log(`🔄 جاري فحص حالة ${activeOrders.length} طلب من بيكر...`);

        for (const order of activeOrders) {
            try {
                const response = await axios.post("https://peakerr.com/api/v2", null, {
                    params: {
                        key: process.env.SMM_API_KEY,
                        action: "status",
                        order: order.externalId
                    }
                });

                if (response.data && response.data.status) {
                    const newStatus = response.data.status; // بيكر بيرجع حالات زي Completed, Canceled, Partial

                    // لو الحالة اتغيرت، بنحدثها عندنا
                    if (order.status !== newStatus) {
                        order.status = newStatus;
                        await order.save();
                        console.log(`✅ طلب رقم ${order._id} اتغيرت حالته لـ ${newStatus}`);
                        
                        // (اختياري) ممكن هنا تبعت واتساب للعميل تقوله طلبه خلص!
                    }
                }
            } catch (err) {
                console.error(`❌ فشل تحديث طلب ${order.externalId}:`, err.message);
            }
        }
    } catch (err) {
        console.error("❌ خطأ في نظام التحديث التلقائي:", err);
    }
};

// تشغيل المهمة كل 10 دقائق
cron.schedule('*/10 * * * *', () => {
    updateOrdersStatus();
});

module.exports = updateOrdersStatus;