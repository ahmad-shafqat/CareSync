const User = require("../models/user");
const OTP = require("../models/otp");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const generateOTP = require("../utils/generateOTP");
const sendEmail = require("../utils/SendEmail");
const fs = require("fs");
const path = require("path");
const DoctorProfile = require("../models/doctorProfile");

// Register
exports.register = async ({ name, email, password, role = "patient", age = null }) => {
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    password: hashedPassword,
    status: "inactive",
    emailVerified: false,
    isVerified: false,
    role,
    age,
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
      email: user.email,
      status: user.status,
      role: user.role,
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

  const user = await User.findOne({ email });
  if (!user) throw new Error("User not found");

  // For doctors, after OTP set them to 'incomplete' so they can finish profile
  if (user.role === "doctor") {
    user.status = "incomplete";
  } else {
    user.status = "active";
  }

  user.emailVerified = true;
  user.isVerified = true;
  await user.save();

  await OTP.deleteMany({ email });

  return {
    message: "Email verified successfully",
    user,
    token: jwt.sign({ id: user._id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1h" }),
  };
};

// Login
exports.login = async ({ email, password, role }) => {
  const user = await User.findOne({ email });

  if (!user) throw new Error("User not found");

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) throw new Error("Invalid credentials");

  // If frontend supplied a role and it doesn't match the stored role, reject
  if (role && user.role !== role) {
    throw new Error("No account found for this role with the provided credentials");
  }

  // If doctor and not verified yet, send OTP and instruct verification
  if (user.role === "doctor" && !user.isVerified) {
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
    { id: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" },
  );

  let ratingAverage = 0;
  let reviewCount = 0;
  if (user.role === "doctor") {
    const docProfile = await DoctorProfile.findOne({ user: user._id });
    if (docProfile) {
      ratingAverage = docProfile.ratingAverage || 0;
      reviewCount = docProfile.reviewCount || 0;
    }
  }

  return {
    message: "Login successful",
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      gender: user.gender,
      dob: user.dob,
      country: user.country,
      avatar: user.avatar,
      status: user.status,
      emailVerified: user.emailVerified,
      isVerified: user.isVerified,
      role: user.role,
      ratingAverage,
      reviewCount,
    },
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

  const resetToken = jwt.sign({ email }, process.env.RESET_PASSWORD_SECRET, {
    expiresIn: "15m",
  });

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
  const user = await User.findById(userId).select("-password").populate("doctorProfile");

  if (!user) throw new Error("User not found");

  const userObj = user.toObject({ virtuals: true });
  if (user.role === "doctor" && user.doctorProfile) {
    userObj.ratingAverage = user.doctorProfile.ratingAverage || 0;
    userObj.reviewCount = user.doctorProfile.reviewCount || 0;
  } else if (user.role === "doctor") {
    userObj.ratingAverage = 0;
    userObj.reviewCount = 0;
  }

  return userObj;
};

// Update Profile
exports.updateProfile = async (userId, data) => {
  // Fetch existing user to check if there is an old avatar
  const existingUser = await User.findById(userId);
  if (!existingUser) {
    throw new Error("User not found");
  }
  const oldAvatar = existingUser.avatar;

  const updateFields = {};

  if (Object.prototype.hasOwnProperty.call(data, "name")) {
    updateFields.name = data.name;
  }

  if (Object.prototype.hasOwnProperty.call(data, "gender")) {
    updateFields.gender = data.gender;
  }

  if (Object.prototype.hasOwnProperty.call(data, "dob")) {
    if (data.dob) {
      const isoDateOnly = String(data.dob);
      const dateOnlyMatch = isoDateOnly.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (dateOnlyMatch) {
        const y = Number(dateOnlyMatch[1]);
        const m = Number(dateOnlyMatch[2]);
        const d = Number(dateOnlyMatch[3]);
        updateFields.dob = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      } else {
        updateFields.dob = new Date(data.dob);
      }
    } else {
      updateFields.dob = null;
    }
  }

  if (Object.prototype.hasOwnProperty.call(data, "country")) {
    updateFields.country = data.country;
  }

  if (Object.prototype.hasOwnProperty.call(data, "avatar")) {
    updateFields.avatar = data.avatar;
  }

  if (Object.prototype.hasOwnProperty.call(data, "timeZone")) {
    updateFields.timeZone = data.timeZone;
  }

  if (Object.keys(updateFields).length === 0) {
    throw new Error("No valid fields provided for update");
  }

  const updatedUser = await User.findByIdAndUpdate(
    userId,
    { $set: updateFields },
    { new: true, runValidators: true },
  ).select("-password").populate("doctorProfile");

  if (!updatedUser) {
    throw new Error("User not found");
  }

  // If the avatar was successfully updated, and there was an old custom avatar, delete it
  if (updateFields.avatar && oldAvatar && oldAvatar.startsWith("/uploads/")) {
    const oldFilePath = path.join(__dirname, "../..", oldAvatar);
    fs.unlink(oldFilePath, (err) => {
      if (err) {
        console.error("Failed to delete old avatar file:", err);
      } else {
        console.log("Successfully deleted old avatar:", oldAvatar);
      }
    });
  }

  const userObj = updatedUser.toObject({ virtuals: true });
  if (updatedUser.role === "doctor" && updatedUser.doctorProfile) {
    userObj.ratingAverage = updatedUser.doctorProfile.ratingAverage || 0;
    userObj.reviewCount = updatedUser.doctorProfile.reviewCount || 0;
  } else if (updatedUser.role === "doctor") {
    userObj.ratingAverage = 0;
    userObj.reviewCount = 0;
  }

  return userObj;
};
