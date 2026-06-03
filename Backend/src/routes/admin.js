const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth");
const adminController = require("../controllers/admin");

router.get("/doctors/pending", authMiddleware, adminController.listPendingDoctors);
router.patch("/doctors/:id/approve", authMiddleware, adminController.approveDoctor);
router.patch("/doctors/:id/reject", authMiddleware, adminController.rejectDoctor);

module.exports = router;
