const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema({
  name: String,

  email: {
    type: String,
    required: true,
  },

  otp: {
    type: String,
    required: true,
  },

  expiresAt: {
    type: Date,
    required: true,
    expires: 0,
  },
});

module.exports = mongoose.model("OTP", otpSchema);