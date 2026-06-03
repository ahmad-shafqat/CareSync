const mongoose = require("mongoose");

const voucherUsageSchema = new mongoose.Schema(
  {
    voucherCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    appointmentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Appointment",
      }
    ],
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Payment",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("VoucherUsage", voucherUsageSchema);
