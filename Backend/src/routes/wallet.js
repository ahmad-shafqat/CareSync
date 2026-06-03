const router = require("express").Router();
const walletController = require("../controllers/wallet");
const auth = require("../middlewares/auth");

router.get("/", auth, walletController.getWalletDetails);
router.post("/withdraw", auth, walletController.withdrawEarnings);

module.exports = router;
