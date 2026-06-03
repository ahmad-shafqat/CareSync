const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    appointmentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Appointment",
      },
    ],

    stripePaymentIntentId: {
      type: String,
      required: true,
      unique: true,
    },

    payerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    payeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    amountInCents: {
      type: Number,
      required: true,
    },

    currency: {
      type: String,
      required: true,
      default: "usd",
      lowercase: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["PENDING", "SUCCESS", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"],
      default: "PENDING",
    },
  },
  { timestamps: true }
);
module.exports = mongoose.model("Payment", paymentSchema);