const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth");
const voucherController = require("../controllers/voucher");

router.post("/", authMiddleware, voucherController.createVoucher);
router.get("/", authMiddleware, voucherController.listVouchers);
router.patch("/:id", authMiddleware, voucherController.updateVoucher);
router.delete("/:id", authMiddleware, voucherController.deleteVoucher);
router.post("/validate", authMiddleware, voucherController.validateVoucher);

module.exports = router;
