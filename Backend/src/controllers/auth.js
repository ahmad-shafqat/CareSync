const authService = require("../services/auth");
const User = require("../models/user");
const DoctorProfile = require("../models/doctorProfile");

// REGISTER
exports.registerUser = async (req, res) => {
  try {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// VERIFY OTP
exports.verifyOtp = async (req, res) => {
  try {
    const result = await authService.verifyOtp(req.body);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// LOGIN
exports.loginUser = async (req, res) => {
  try {
    const result = await authService.login(req.body);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// RESEND OTP
exports.resendOtp = async (req, res) => {
  try {
    const result = await authService.resendOtp(req.body);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// FORGOT PASSWORD
exports.forgotPassword = async (req, res) => {
  try {
    const result = await authService.forgotPassword(req.body);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// VERIFY FORGOT OTP
exports.verifyForgotOtp = async (req, res) => {
  try {
    const result = await authService.verifyForgotOtp(req.body);
    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// RESET PASSWORD
exports.resetPassword = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    const result = await authService.resetPassword({
      token,
      ...req.body,
    });

    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// GET PROFILE
exports.getProfile = async (req, res) => {
  try {
    const result = await authService.getProfile(req.user.id);
    res.json({ user: result });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// UPDATE PROFILE
exports.updateProfile = async (req, res) => {
  try {
    // If multer supplied a file, attach the public uploads path to body
    if (req.file) {
      // store only the path in DB; frontend will build the full URL
      req.body.avatar = `/uploads/${req.file.filename}`;
    }

    const result = await authService.updateProfile(req.user.id, req.body);
    res.json({ message: "Profile updated successfully", user: result });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// List approved doctors (public)
exports.listDoctors = async (req, res) => {
  try {
    const doctors = await DoctorProfile.find({ status: "approved" }).populate("user", "name email avatar");
    res.json({ doctors });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};
