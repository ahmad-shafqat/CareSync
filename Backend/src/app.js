const express = require("express");

const app = express();
const cors = require("cors");
const path = require('path');


// Routes
const userRoutes = require("./routes/user");
const doctorRoutes = require("./routes/doctor");
const adminRoutes = require("./routes/admin");
const appointmentRoutes = require("./routes/appointment");
const paymentRoutes = require("./routes/payment");
const reviewRoutes = require("./routes/review");
const paymentController = require("./controllers/payment");
const walletRoutes = require("./routes/wallet");
const appointmentService = require("./services/appointment");


// Middleware
app.use(cors());

// Standalone Stripe Webhook Route (MUST be defined before express.json() is applied)
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  paymentController.handleStripeWebhook
);

app.use(express.json());

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));


// Test Route
app.get("/", (req, res) => {
  res.send("API Running...");
});


// User Routes
app.use("/api/users", userRoutes);
// Doctor Routes
app.use("/api/doctors", doctorRoutes);
// Admin Routes
app.use("/api/admin", adminRoutes);
// Appointment Routes
app.use("/api/appointments", appointmentRoutes);
// Payment Routes
app.use("/api/payments", paymentRoutes);
// Review Routes
app.use("/api/reviews", reviewRoutes);
// Wallet Routes
app.use("/api/wallet", walletRoutes);
// Voucher Routes
const voucherRoutes = require("./routes/voucher");
app.use("/api/vouchers", voucherRoutes);

// Initial check on server start
appointmentService.runAutomatedChecks().catch(err => {
  console.error("Initial background checks failed:", err);
});

// Run automated checks every 10 minutes in the background
setInterval(() => {
  console.log("🤖 Running scheduled auto-verification and auto-refund tasks...");
  appointmentService.runAutomatedChecks().catch(err => {
    console.error("Scheduled background checks failed:", err);
  });
}, 10 * 60 * 1000);

// Export App
module.exports = app;