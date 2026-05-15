const User = require("../models/user.model");
const OTP = require("../models/otp.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const generateOTP = require("../utils/generateOTP");
const sendEmail = require("../utils/SendEmail");

// Register
exports.register = async ({ name, email, password }) => {
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new Error("User already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    status: "inactive",
    emailVerified: false,
  });

  const otp = generateOTP();

  await OTP.deleteMany({ email });

  await OTP.create({
    email,
    otp,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  await sendEmail(email, otp);

  return {
    message: "User registered. Verify OTP.",
    user: {
      id: user._id,
      email: user.email,
      status: user.status,
    },
  };
};

// Verify OTP
exports.verifyOtp = async ({ email, otp }) => {
  const otpRecord = await OTP.findOne({ email });

  if (!otpRecord) {
    throw new Error("OTP expired or not found");
  }

  if (otpRecord.otp !== otp) {
    throw new Error("Invalid OTP");
  }

  const user = await User.findOneAndUpdate(
    { email },
    {
      status: "active",
      emailVerified: true,
    },
    { new: true }
  );

  await OTP.deleteMany({ email });

  return {
    message: "Email verified successfully",
    user,
  };
};

// Login
exports.login = async ({ email, password }) => {
  const user = await User.findOne({ email });

  if (!user) throw new Error("User not found");

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) throw new Error("Invalid credentials");

  if (user.status !== "active") {
    const otp = generateOTP();

    await OTP.deleteMany({ email });

    await OTP.create({
      email,
      otp,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    await sendEmail(email, otp);

    return {
      message: "Email not verified. OTP sent to your email.",
      requiresVerification: true,
      email,
    };
  }

  const token = jwt.sign(
    { id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  return {
    message: "Login successful",
    token,
  };
};

// Resend OTP
exports.resendOtp = async ({ email }) => {
  const user = await User.findOne({ email });

  if (!user) {
    throw new Error("User not found");
  }

  const newOtp = generateOTP();

  await OTP.deleteMany({ email });

  await OTP.create({
    email,
    otp: newOtp,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  await sendEmail(email, newOtp);

  return { message: "OTP resent successfully" };
};

// Forgot Password
exports.forgotPassword = async ({ email }) => {
  const user = await User.findOne({ email });

  if (!user) throw new Error("User not found");

  const otp = generateOTP();

  await OTP.deleteMany({ email });

  await OTP.create({
    email,
    otp,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  await sendEmail(email, otp);

  return { message: "OTP sent successfully" };
};

// Verify Forgot OTP → RPT
exports.verifyForgotOtp = async ({ email, otp }) => {
  const otpRecord = await OTP.findOne({ email });

  if (!otpRecord) throw new Error("OTP expired or not found");

  if (otpRecord.otp !== otp) throw new Error("Invalid OTP");

  const resetToken = jwt.sign(
    { email },
    process.env.RESET_PASSWORD_SECRET,
    { expiresIn: "15m" }
  );

  await OTP.deleteMany({ email });

  return {
    message: "OTP verified",
    resetToken,
  };
};

// Reset Password
exports.resetPassword = async ({ token, password, confirmPassword }) => {
  if (password !== confirmPassword) {
    throw new Error("Passwords do not match");
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.RESET_PASSWORD_SECRET);
  } catch (err) {
    throw new Error("Invalid or expired token");
  }

  const user = await User.findOne({ email: decoded.email });

  if (!user) throw new Error("User not found");

  user.password = await bcrypt.hash(password, 10);
  await user.save();

  return { message: "Password reset successful" };
};

// Get Profile
exports.getProfile = async (userId) => {
  const user = await User.findById(userId).select("-password");
  
  if (!user) throw new Error("User not found");
  
  return user;
};