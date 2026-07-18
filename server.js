require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const axios = require("axios");
const cron = require("node-cron");
const jwt = require("jsonwebtoken");

// استيراد الموديلات
const Order = require("./models/Order");
const User = require("./models/User");

const app = express();

app.use(express.json());
app.use(cors());
app.use(express.static("public"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// الاتصال بقاعدة البيانات
mongoose.connect(process.env.MONGO_URI)
.then(()=> console.log("✅ Mongo Connected"))
.catch(err=> console.log("❌ Mongo Error:", err));

// --- Middleware للتحقق من التوكن ---
const verifyToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];
    
    if (!token) return res.status(403).json({ message: "يرجى تسجيل الدخول أولاً" });

    jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
        if (err) return res.status(401).json({ message: "جلسة منتهية، سجل دخول مجدداً" });
        req.user = decoded; // يحتوي على id المستخدم
        next();
    });
};

// --- إعدادات واتساب بيزنس ---
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { 
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        executablePath: 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe' 
    }
});

client.on('qr', (qr) => {
    qrcode.generate(qr, {small: true});
    console.log('⚠️ امسح رمز QR لتفعيل واتساب العوضي');
});

client.on('ready', () => {
    console.log('✅ واتساب العوضي جاهز للإرسال!');
});

client.initialize();
global.whatsappClient = client;

// --- نظام التحديث التلقائي (الطيار الآلي) ---
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const autoUpdateOrders = async () => {
    try {
        const activeOrders = await Order.find({ 
            status: { $in: ['Pending', 'Processing', 'In progress', 'pending'] },
            externalId: { $exists: true } 
        });

        if (activeOrders.length === 0) return;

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
                    const newStatus = response.data.status;
                    if (order.status !== newStatus) {
                        order.status = newStatus;
                        await order.save();
                        
                        if (newStatus.toLowerCase() === 'completed') {
                            const user = await User.findById(order.userId);
                            if (user && user.phone && global.whatsappClient) {
                                let phone = user.phone.replace(/[^\d]/g, '');
                                if (!phone.startsWith('2')) phone = '2' + phone;
                                const msg = `أهلاً يا ${user.name} 🌹\n\nطلبك رقم #${order.externalId || 'المسجل'} اكتمل الآن بنجاح ✅\nشكراً لثقتك في العوضي SMM!`;
                                await global.whatsappClient.sendMessage(`${phone}@c.us`, msg);
                            }
                        }
                    }
                }
                await sleep(1000); 
            } catch (err) { console.error(`❌ خطأ في تحديث الطلب: ${err.message}`); }
        }
    } catch (err) { console.error("❌ خطأ في نظام التحديث:", err); }
};

cron.schedule('*/10 * * * *', autoUpdateOrders);

// --- المسارات (Routes) ---

// مسار جلب طلبات المستخدم (هام لصفحة orders.html)
app.get("/api/orders/my-orders", verifyToken, async (req, res) => {
    try {
        const orders = await Order.find({ userId: req.user.id }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (err) {
        res.status(500).json({ message: "خطأ في جلب بياناتك" });
    }
});

app.use("/api/auth", require("./routes/auth"));
app.use("/api/charge", require("./routes/charge"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/orders", require("./routes/orders")); 
app.use("/api/services", require("./routes/services"));
app.use("/api/user", require("./routes/user"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=> console.log(`🚀 Server running on port ${PORT}`));