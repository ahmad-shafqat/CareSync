const router = require("express").Router();

const authController = require("../controllers/auth.controller");
const auth = require("../middlewares/auth.middleware");
const validate = require("../middlewares/validate");
const {
  registerSchema,
  loginSchema,
  resetPasswordSchema,
  forgotPasswordSchema,
  verifyOtpSchema,
} = require("../validations/auth.validation");

// Register
router.post("/register", validate(registerSchema), authController.registerUser);

// Verify OTP
router.post("/verify-otp", validate(verifyOtpSchema), authController.verifyOtp);

// Login
router.post("/login", validate(loginSchema), authController.loginUser);

// Profile
router.get("/profile", auth, authController.getProfile);

// Resend OTP
router.post("/resend-otp", authController.resendOtp);

// Forgot Password
router.post("/forgot-password",validate(forgotPasswordSchema),authController.forgotPassword);

// Verify Forgot OTP
router.post("/verify-forgot-otp", authController.verifyForgotOtp);

// Reset Password
router.post("/reset-password",validate(resetPasswordSchema),authController.resetPassword);

module.exports = router;
