const Stripe = require("stripe");
const Payment = require("../models/payment");
const Appointment = require("../models/appointment");
const Transaction = require("../models/transaction");

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const currency = (process.env.STRIPE_CURRENCY || "usd").toLowerCase();

const resolveAmountInMinorUnits = (amount) => {
  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    const error = new Error("Consultation fee must be greater than 0");
    error.status = 400;
    throw error;
  }

  return Math.round(numericAmount * 100);
};

exports.createPaymentIntentForAppointment = async ({ appointment, payerId, payeeId, amount }) => {
  const minorAmount = resolveAmountInMinorUnits(amount);

  // 1. Instantiate the Payment document first to obtain its mongo _id
  const payment = new Payment({
    appointmentIds: [appointment._id],
    payerId,
    payeeId,
    amountInCents: minorAmount,
    currency,
    status: "PENDING",
  });

  // 2. Pass paymentId and other context to Stripe PaymentIntent metadata
  const paymentIntent = await stripe.paymentIntents.create({
    amount: minorAmount,
    currency,
    automatic_payment_methods: { enabled: true },
    metadata: {
      paymentId: String(payment._id),
      appointmentIds: String(appointment._id),
      doctorId: String(payeeId),
      patientId: String(payerId),
    },
  });

  // 3. Store the paymentIntent ID and save to DB
  payment.stripePaymentIntentId = paymentIntent.id;
  await payment.save();

  return paymentIntent.client_secret;
};

exports.createPaymentIntentForAppointments = async ({ appointments, payerId, payeeId, amount }) => {
  const minorAmount = resolveAmountInMinorUnits(amount);

  const payment = new Payment({
    appointmentIds: appointments.map(a => a._id),
    payerId,
    payeeId,
    amountInCents: minorAmount,
    currency,
    status: "PENDING",
  });

  const paymentIntent = await stripe.paymentIntents.create({
    amount: minorAmount,
    currency,
    automatic_payment_methods: { enabled: true },
    metadata: {
      paymentId: String(payment._id),
      appointmentIds: appointments.map(a => String(a._id)).join(","),
      doctorId: String(payeeId),
      patientId: String(payerId),
    },
  });

  payment.stripePaymentIntentId = paymentIntent.id;
  await payment.save();

  return paymentIntent.client_secret;
};

exports.getPaymentIntentClientSecret = async (payment) => {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
    
    if (paymentIntent.status === "succeeded") {
      payment.status = "SUCCESS";
      await payment.save();
      const err = new Error("Payment has already succeeded.");
      err.status = 400;
      throw err;
    }

    if (paymentIntent.status !== "canceled" && paymentIntent.client_secret) {
      return paymentIntent.client_secret;
    }
  } catch (stripeErr) {
    if (stripeErr.message?.includes("Payment has already succeeded")) {
      throw stripeErr;
    }
    console.log("Stripe retrieval failed, creating a new PaymentIntent:", stripeErr.message);
  }

  const paymentIntentNew = await stripe.paymentIntents.create({
    amount: payment.amountInCents,
    currency: payment.currency || "usd",
    automatic_payment_methods: { enabled: true },
    metadata: {
      paymentId: String(payment._id),
      appointmentIds: payment.appointmentIds.map(id => String(id)).join(","),
      doctorId: String(payment.payeeId),
      patientId: String(payment.payerId),
    },
  });

  payment.stripePaymentIntentId = paymentIntentNew.id;
  await payment.save();
  return paymentIntentNew.client_secret;
};

exports.constructWebhookEvent = (rawBody, signature) => {
  if (!stripeWebhookSecret) {
    console.warn("\n==========================================================================");
    console.warn("⚠️  WARNING: STRIPE_WEBHOOK_SECRET is not configured in your backend environment!");
    console.warn("👉 Webhook signature verification bypassed (Only acceptable in local/dev mode).");
    console.warn("==========================================================================\n");

    try {
      const bodyString = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : rawBody;
      return JSON.parse(bodyString);
    } catch (e) {
      const error = new Error("Invalid raw body JSON for stripe webhook");
      error.status = 400;
      throw error;
    }
  }

  try {
    return stripe.webhooks.constructEvent(rawBody, signature, stripeWebhookSecret);
  } catch (err) {
    console.error("❌ Stripe Webhook Signature Verification Failed:", err.message);
    const error = new Error(`Signature verification failed: ${err.message}`);
    error.status = 400;
    throw error;
  }
};

exports.handleWebhookEvent = async (event) => {
  console.log(`🔌 Received Stripe Webhook Event [${event.type}] (Event ID: ${event.id})`);

  const TARGET_EVENTS = ["payment_intent.succeeded", "payment_intent.payment_failed"];
  if (!TARGET_EVENTS.includes(event.type)) {
    console.log(`ℹ️ Webhook event [${event.type}] skipped (no action needed).`);
    return { status: "SKIPPED" };
  }

  const paymentIntent = event.data.object;
  if (!paymentIntent) {
    console.warn("⚠️ Webhook event object is missing/empty.");
    return;
  }

  // 1. Look up existing payment record in our DB using Stripe's PaymentIntent ID
  const existingPayment = await Payment.findOne({ stripePaymentIntentId: paymentIntent.id });
  if (existingPayment) {
    console.log(`🔍 Found matching Payment record in DB (ID: ${existingPayment._id}) for PaymentIntent: ${paymentIntent.id}`);
  } else {
    console.warn(`🔍 No matching Payment record found in DB for PaymentIntent: ${paymentIntent.id}`);
  }

  // 2. Resolve metadata (use database record, fallback to event metadata)
  const metadata = paymentIntent.metadata || {};
  const doctorId = metadata.doctorId || existingPayment?.payeeId;
  const patientId = metadata.patientId || existingPayment?.payerId;

  // Resolve all appointment IDs
  let appointmentIds = [];
  if (existingPayment) {
    appointmentIds = existingPayment.appointmentIds || [];
  }

  if (appointmentIds.length === 0) {
    const metaApptIds = metadata.appointmentIds;
    if (metaApptIds) {
      appointmentIds = metaApptIds.split(",").map(id => id.trim());
    }
  }

  if (appointmentIds.length === 0 || !doctorId || !patientId) {
    console.error(`❌ Failed to resolve required metadata (appointmentIds, doctorId, patientId) for PaymentIntent ${paymentIntent.id}`);
    const error = new Error("Missing required identifiers: could not resolve from DB record or event metadata");
    error.status = 400;
    throw error;
  }

  // 3. Handle Succeeded Event
  if (event.type === "payment_intent.succeeded") {
    if (existingPayment && existingPayment.status === "SUCCESS") {
      console.log(`ℹ️ Idempotency trigger: Payment intent ${paymentIntent.id} is already processed as SUCCESS. Skipping updates.`);
      return { status: "ALREADY_PROCESSED_SUCCESS" };
    }

    console.log(`✨ Confirming payment and appointments. Updating DB...`);

    const updatedPayment = await Payment.findOneAndUpdate(
      { stripePaymentIntentId: paymentIntent.id, status: { $ne: "SUCCESS" } },
      { status: "SUCCESS" },
      { new: true }
    );

    if (!updatedPayment) {
      console.log(`ℹ️ Concurrency protection: Payment intent ${paymentIntent.id} was already marked as SUCCESS by another webhook call. Skipping duplicate processing.`);
      return { status: "ALREADY_PROCESSED_SUCCESS" };
    }

    await Appointment.updateMany(
      { _id: { $in: appointmentIds } },
      {
        paymentStatus: "PAID",
        status: "PENDING",
      }
    );

    // Record voucher usage if a voucher was applied to these appointments
    try {
      const apptWithVoucher = await Appointment.findOne({
        _id: { $in: appointmentIds },
        voucherCode: { $exists: true, $ne: "" }
      });

      if (apptWithVoucher && apptWithVoucher.voucherCode) {
        const voucherCode = apptWithVoucher.voucherCode;
        const Voucher = require("../models/voucher");
        const VoucherUsage = require("../models/voucherUsage");

        const existingUsage = await VoucherUsage.findOne({
          voucherCode,
          paymentId: updatedPayment._id
        });

        if (!existingUsage) {
          await Voucher.findOneAndUpdate(
            { code: voucherCode },
            { $inc: { usedCount: 1 } }
          );

          await VoucherUsage.create({
            voucherCode,
            patientId,
            appointmentIds,
            paymentId: updatedPayment._id
          });
          console.log(`✅ Recorded voucher usage in DB for code: ${voucherCode}`);
        }
      }
    } catch (vErr) {
      console.error("❌ Failed to process voucher usage in webhook:", vErr.message);
    }

    for (const apptId of appointmentIds) {
      try {
        const appt = await Appointment.findById(apptId);
        if (!appt) continue;
        const amount = appt.fee || 0;
        const discount = appt.discount || 0;

        // Log transaction for Patient
        await Transaction.create({
          userId: patientId,
          amount,
          discount,
          type: "deposit",
          status: "SUCCESS",
          appointmentId: apptId,
          description: "Consultation fee paid and held in escrow for appointment."
        });
        console.log(`✅ Recorded patient deposit transaction for appointment ${apptId}`);
      } catch (txErr) {
        if (txErr.code === 11000 || txErr.message?.includes("E11000")) {
          console.log(`ℹ️ Duplicate protection: deposit transaction already exists for appointment ${apptId}. Skipping creation.`);
        } else {
          console.error(`❌ Failed to record patient deposit transaction for appointment ${apptId}:`, txErr.message);
        }
      }
    }

    console.log(`✅ Webhook processed successfully. ${appointmentIds.length} appointments are now PENDING/PAID (Awaiting doctor confirmation).`);
    return { status: "PROCESSED_SUCCESS" };
  }

  // 4. Handle Failed Event
  if (event.type === "payment_intent.payment_failed") {
    if (existingPayment && existingPayment.status === "FAILED") {
      console.log(`ℹ️ Idempotency trigger: Payment intent ${paymentIntent.id} is already processed as FAILED. Skipping updates.`);
      return { status: "ALREADY_PROCESSED_FAILED" };
    }

    console.log(`⚠️ Marking payment and appointments as failed in DB...`);

    await Payment.findOneAndUpdate(
      { stripePaymentIntentId: paymentIntent.id },
      { status: "FAILED" },
      { new: true, upsert: true }
    );

    await Appointment.updateMany(
      { _id: { $in: appointmentIds } },
      {
        paymentStatus: "FAILED",
        status: "PAYMENT_FAILED",
      }
    );

    console.log(`❌ Webhook processed. ${appointmentIds.length} appointments marked as PAYMENT_FAILED.`);
    return { status: "PROCESSED_FAILED" };
  }
};

exports.refundPaymentIntent = async (paymentIntentId, amountInCents) => {
  try {
    const params = {
      payment_intent: paymentIntentId,
    };
    if (amountInCents !== undefined) {
      params.amount = amountInCents;
    }
    const refund = await stripe.refunds.create(params);
    return refund;
  } catch (err) {
    console.error(`Stripe refund failed for PaymentIntent ${paymentIntentId}:`, err.message);
    throw err;
  }
};