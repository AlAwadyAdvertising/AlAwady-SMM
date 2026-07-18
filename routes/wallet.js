const router = require("express").Router();
const User = require("../models/User");
const auth = require("../middleware/auth");

// 📊 جلب الرصيد
router.get("/get", auth, async (req, res) => {

  const user = await User.findById(req.user.id);

  res.json({
    balance: user.balance
  });

});

module.exports = router;