const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    discount: {
      type: Number,
      default: 0,
    },
    type: {
      type: String,
      enum: ["deposit", "released", "withdrawn", "refunded"],
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "SUCCESS", "FAILED"],
      default: "SUCCESS",
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
    },
    description: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

transactionSchema.index(
  { appointmentId: 1, type: 1 },
  { 
    unique: true, 
    partialFilterExpression: { appointmentId: { $exists: true } }
  }
);

module.exports = mongoose.model("Transaction", transactionSchema);
