const paymentService = require("../services/payment");

exports.handleStripeWebhook = async (req, res) => {
  try {
    const signature = req.headers["stripe-signature"];
    if (!signature) {
      return res.status(400).json({ message: "Missing Stripe signature" });
    }

    const event = paymentService.constructWebhookEvent(req.body, signature);
    await paymentService.handleWebhookEvent(event);

    return res.json({ received: true });
  } catch (error) {
    return res.status(error.status || 400).json({ message: error.message });
  }
};