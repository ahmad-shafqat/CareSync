const router = require("express").Router();

const authController = require("../controllers/auth");
const auth = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const {
  registerSchema,
  loginSchema,
  resetPasswordSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
  updateProfileSchema,
} = require("../validations/auth");
const upload = require("../middlewares/upload");

// Register
router.post("/register", validate(registerSchema), authController.registerUser);

// List approved doctors
router.get("/doctors", auth, authController.listDoctors);

// Verify OTP
router.post("/verify-otp", validate(verifyOtpSchema), authController.verifyOtp);

// Login
router.post("/login", validate(loginSchema), authController.loginUser);

// Profile
router.get("/profile", auth, authController.getProfile);

// Update Profile (supports avatar upload via multipart/form-data)
router.put(
  "/profile",
  auth,
  (req, res, next) => {
    upload.single('avatar')(req, res, (err) => {
      if (err) {
        return res.status(400).json({ message: err.message });
      }
      next();
    });
  },
  validate(updateProfileSchema),
  authController.updateProfile,
);

// Resend OTP
router.post("/resend-otp", authController.resendOtp);

// Forgot Password
router.post("/forgot-password",validate(forgotPasswordSchema),authController.forgotPassword,);

// Verify Forgot OTP
router.post("/verify-forgot-otp", authController.verifyForgotOtp);

// Reset Password
router.post("/reset-password",validate(resetPasswordSchema),authController.resetPassword,);

module.exports = router;
