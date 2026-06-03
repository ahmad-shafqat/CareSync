const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    startTime: {
      type: Date,
      required: true,
    },

    endTime: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["PENDING", "CONFIRMED", "CANCELLED", "PAYMENT_FAILED", "COMPLETED"],
      default: "PENDING",
    },

    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PAID", "FAILED"],
      default: "UNPAID",
    },

    verificationStatus: {
      type: String,
      enum: ["NONE", "PENDING", "VERIFIED", "DISPUTED"],
      default: "NONE",
    },

    completedAt: {
      type: Date,
    },

    verifiedAt: {
      type: Date,
    },

    reason: {
      type: String,
      default: "",
    },

    fee: {
      type: Number,
      default: 0,
    },

    discount: {
      type: Number,
      default: 0,
    },

    voucherCode: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

appointmentSchema.virtual("slotTime")
  .get(function () {
    return this.startTime;
  })
  .set(function (value) {
    this.startTime = value;
  });

appointmentSchema.set("toJSON", { virtuals: true });
appointmentSchema.set("toObject", { virtuals: true });

appointmentSchema.index({ doctorId: 1, startTime: 1, endTime: 1, status: 1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
