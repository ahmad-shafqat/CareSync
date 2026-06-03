const express = require("express");
const router = express.Router();
const authMiddleware = require("../middlewares/auth");
const doctorController = require("../controllers/doctor");
const upload = require("../middlewares/upload");

router.post("/profile", authMiddleware, doctorController.createOrUpdateProfile);
router.post("/onboarding/progress", authMiddleware, doctorController.saveOnboardingProgress);
router.get("/profile/me", authMiddleware, doctorController.getMyProfile);
router.get("/specializations", doctorController.getSpecializations);
router.post("/upload", authMiddleware, (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message });
    }
    next();
  });
}, (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }
    const filePath = `/uploads/${req.file.filename}`;
    res.json({ filePath });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
router.get("/:id/profile", doctorController.getProfileById);

module.exports = router;
