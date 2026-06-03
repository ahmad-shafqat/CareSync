const Appointment = require("../models/appointment");
const User = require("../models/user");
const DoctorProfile = require("../models/doctorProfile");
const Review = require("../models/review");
const paymentService = require("./payment");
const Payment = require("../models/payment");
const Transaction = require("../models/transaction");
const walletService = require("./wallet");
const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");

dayjs.extend(utc);
dayjs.extend(timezone);

const RELEASABLE_STATUSES = ["CANCELLED", "PAYMENT_FAILED"];
const DEFAULT_CONSULTATION_FEE = 1;

const toUtcDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const error = new Error("Invalid date provided");
    error.status = 400;
    throw error;
  }
  return date;
};

function sortAppointments(appts) {
  const statusOrder = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "PAYMENT_FAILED"];
  const now = new Date();

  const groups = appts.reduce((acc, a) => {
    const s = String(a.status || "").toUpperCase();
    acc[s] = acc[s] || [];
    acc[s].push(a);
    return acc;
  }, {});

  const compareStartAsc = (x, y) => new Date(x.startTime) - new Date(y.startTime);
  const compareDateDesc = (field) => (x, y) => {
    const dx = x[field] ? new Date(x[field]) : new Date(0);
    const dy = y[field] ? new Date(y[field]) : new Date(0);
    return dy - dx;
  };

  const sortedGroups = {};

  // Pending: earliest expiry first (startTime ascending)
  if (groups.PENDING) sortedGroups.PENDING = groups.PENDING.sort(compareStartAsc);

  // Confirmed: nearest upcoming first (upcoming startTimes first, then ascending)
  if (groups.CONFIRMED) {
    sortedGroups.CONFIRMED = groups.CONFIRMED.sort((a, b) => {
      const aUpcoming = new Date(a.startTime) >= now ? 0 : 1;
      const bUpcoming = new Date(b.startTime) >= now ? 0 : 1;
      if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming;
      return compareStartAsc(a, b);
    });
  }

  // Completed: most recently completed first
  if (groups.COMPLETED) sortedGroups.COMPLETED = groups.COMPLETED.sort(compareDateDesc('completedAt'));

  // Cancelled: most recently cancelled first -> use updatedAt as proxy
  if (groups.CANCELLED) sortedGroups.CANCELLED = groups.CANCELLED.sort(compareDateDesc('updatedAt'));

  // Payment failed: most recent first -> use updatedAt
  if (groups.PAYMENT_FAILED) sortedGroups.PAYMENT_FAILED = groups.PAYMENT_FAILED.sort(compareDateDesc('updatedAt'));

  // Build final list in the requested status order, include any other statuses afterwards
  const final = [];
  for (const s of statusOrder) {
    if (sortedGroups[s]) final.push(...sortedGroups[s]);
  }

  // Append any leftover statuses not specified explicitly
  const leftoverStatuses = Object.keys(groups).filter(s => !statusOrder.includes(s));
  for (const s of leftoverStatuses) {
    final.push(...groups[s].sort(compareStartAsc));
  }

  return final;
}

exports.createAppointment = async (patientId, data) => {
  const { doctorId, slots, startTime, endTime, reason, voucherCode } = data;

  let normalizedSlots = slots;
  if (!normalizedSlots && startTime && endTime) {
    normalizedSlots = [{ startTime, endTime }];
  }

  if (!doctorId || !normalizedSlots || !Array.isArray(normalizedSlots) || normalizedSlots.length === 0) {
    const err = new Error("Missing required fields or invalid slots");
    err.status = 400;
    throw err;
  }

  const doctor = await User.findById(doctorId);
  if (!doctor || doctor.role !== "doctor") {
    const err = new Error("Doctor not found");
    err.status = 404;
    throw err;
  }

  // Fetch doctor's profile to snapshot current fee
  const profile = await DoctorProfile.findOne({ user: doctorId });
  const consultationFee = Math.max(Number(profile?.consultationFee) || 0, DEFAULT_CONSULTATION_FEE);

  // Validate and parse slots
  const appointmentsToCreate = [];
  for (const slot of normalizedSlots) {
    const slotStart = slot.startTime;
    const slotEnd = slot.endTime;

    if (!slotStart || !slotEnd) {
      const err = new Error("Missing slot start or end time");
      err.status = 400;
      throw err;
    }

    const selectedStartUTC = toUtcDate(slotStart);
    const selectedEndUTC = toUtcDate(slotEnd);

    if (selectedEndUTC <= selectedStartUTC) {
      const err = new Error("End time must be after start time");
      err.status = 400;
      throw err;
    }

    // Delete patient's own unpaid pending appointments that overlap with this slot to prevent self-blocking
    await Appointment.deleteMany({
      patientId,
      status: "PENDING",
      paymentStatus: "UNPAID",
      startTime: { $lt: selectedEndUTC },
      endTime: { $gt: selectedStartUTC }
    });

    // Check overlap with existing appointments in DB
    const existingAppt = await Appointment.findOne({
      doctorId,
      status: { $nin: RELEASABLE_STATUSES },
      startTime: { $lt: selectedEndUTC },
      endTime: { $gt: selectedStartUTC }
    });

    if (existingAppt) {
      const err = new Error("One or more selected slots are already booked");
      err.status = 409;
      throw err;
    }

    appointmentsToCreate.push({
      startTime: selectedStartUTC,
      endTime: selectedEndUTC
    });
  }

  // Check overlap among selected slots themselves
  for (let i = 0; i < appointmentsToCreate.length; i++) {
    for (let j = i + 1; j < appointmentsToCreate.length; j++) {
      const a = appointmentsToCreate[i];
      const b = appointmentsToCreate[j];
      if (a.startTime < b.endTime && a.endTime > b.startTime) {
        const err = new Error("Selected slots cannot overlap with each other");
        err.status = 400;
        throw err;
      }
    }
  }

  // Validate voucher if voucherCode is passed
  let discountPerSlot = 0;
  let appliedCode = "";
  if (voucherCode) {
    const Voucher = require("../models/voucher");
    const uppercaseCode = voucherCode.trim().toUpperCase();
    const voucher = await Voucher.findOne({ code: uppercaseCode });
    if (!voucher) {
      const err = new Error("Invalid voucher code");
      err.status = 404;
      throw err;
    }
    if (!voucher.isActive) {
      const err = new Error("This voucher is inactive");
      err.status = 400;
      throw err;
    }

    // Check total uses
    if ((voucher.usedCount || 0) >= voucher.maxUses) {
      const err = new Error("Voucher limit has been reached");
      err.status = 400;
      throw err;
    }

    // Check user uses
    const VoucherUsage = require("../models/voucherUsage");
    const userUses = await VoucherUsage.countDocuments({
      patientId,
      voucherCode: uppercaseCode,
    });
    if (userUses >= voucher.limitPerUser) {
      const err = new Error("You have already used this voucher the maximum number of times");
      err.status = 400;
      throw err;
    }

    discountPerSlot = Math.min(
      Math.round(consultationFee * (voucher.discountPercentage / 100)),
      consultationFee
    );
    appliedCode = uppercaseCode;
  }

  const createdAppointments = [];
  try {
    for (const item of appointmentsToCreate) {
      const appt = await Appointment.create({
        patientId,
        doctorId,
        startTime: item.startTime,
        endTime: item.endTime,
        reason: reason || "",
        status: "PENDING",
        paymentStatus: "UNPAID",
        fee: consultationFee,
        discount: discountPerSlot,
        voucherCode: appliedCode,
      });
      createdAppointments.push(appt);
    }
  } catch (err) {
    for (const appt of createdAppointments) {
      await Appointment.findByIdAndUpdate(appt._id, {
        status: "PAYMENT_FAILED",
        paymentStatus: "FAILED",
      });
    }
    throw err;
  }

  try {
    const totalNetPrice = (consultationFee - discountPerSlot) * createdAppointments.length;

    const clientSecret = await paymentService.createPaymentIntentForAppointments({
      appointments: createdAppointments,
      payerId: patientId,
      payeeId: doctorId,
      amount: totalNetPrice,
    });

    return {
      appointments: createdAppointments,
      appointment: createdAppointments[0], // for backward compatibility
      clientSecret
    };
  } catch (error) {
    for (const appt of createdAppointments) {
      await Appointment.findByIdAndUpdate(appt._id, {
        status: "PAYMENT_FAILED",
        paymentStatus: "FAILED",
      });
    }
    throw error;
  }
};

exports.getPatientAppointments = async (patientId) => {
  // Automatically verify and refund elapsed appointments in real-time
  await runAutomatedChecks();

  const appts = await Appointment.find({ patientId }).populate("doctorId", "name email avatar");
  const sorted = sortAppointments(appts);

  const apptIds = sorted.map(a => a._id);
  const reviews = await Review.find({ appointment: { $in: apptIds } });
  const reviewMap = new Map(reviews.map(r => [String(r.appointment), r]));

  return sorted.map(appt => {
    const obj = appt.toJSON();
    obj.review = reviewMap.get(String(appt._id)) || null;
    return obj;
  });
};

exports.getDoctorAppointments = async (doctorId) => {
  // Automatically verify and refund elapsed appointments in real-time
  await runAutomatedChecks();

  const appts = await Appointment.find({ doctorId }).populate("patientId", "name email avatar");
  const sorted = sortAppointments(appts);
  const apptIds = sorted.map(a => a._id);
  const reviews = await Review.find({ appointment: { $in: apptIds } });
  const reviewMap = new Map(reviews.map(r => [String(r.appointment), r]));

  return sorted.map(appt => {
    const obj = appt.toJSON();
    obj.review = reviewMap.get(String(appt._id)) || null;
    return obj;
  });
};

exports.updateAppointmentStatus = async (operatorUserId, appointmentId, status) => {
  const appt = await Appointment.findById(appointmentId);
  if (!appt) {
    const err = new Error("Appointment not found");
    err.status = 404;
    throw err;
  }

  const user = await User.findById(operatorUserId);
  if (String(appt.doctorId) !== operatorUserId && (!user || user.role !== "admin")) {
    const err = new Error("Forbidden");
    err.status = 403;
    throw err;
  }

  const normalizedStatus = String(status || "").toUpperCase();

  if (!["CONFIRMED", "CANCELLED", "PENDING", "COMPLETED"].includes(normalizedStatus)) {
    const err = new Error("Invalid status");
    err.status = 400;
    throw err;
  }

  if (normalizedStatus === "COMPLETED") {
    if (String(appt.status || "").toUpperCase() !== "CONFIRMED") {
      const err = new Error("Only confirmed appointments can be marked as completed");
      err.status = 400;
      throw err;
    }
    if (appt.endTime && new Date() < new Date(appt.endTime)) {
      const err = new Error("Cannot mark appointment as completed before the booking slot has elapsed");
      err.status = 400;
      throw err;
    }
  }

  const updatePayload = { status: normalizedStatus };
  if (normalizedStatus === "COMPLETED") {
    updatePayload.verificationStatus = "PENDING";
    updatePayload.completedAt = new Date();
  }

  const updatedAppt = await Appointment.findByIdAndUpdate(
    appointmentId,
    updatePayload,
    { new: true }
  );

  return updatedAppt;
};

exports.getAvailableSlots = async (doctorId, dateString, patientUserId = null) => {
  // Find doctor's profile
  const profile = await DoctorProfile.findOne({ user: doctorId });
  if (!profile) {
    const err = new Error("Doctor profile not found");
    err.status = 404;
    throw err;
  }

  // Get timezones
  const doctorUser = await User.findById(doctorId);
  const doctorTz = doctorUser?.timeZone || "UTC";

  let patientTz = doctorTz; // Fallback to doctor timezone if patient is not logged in or doesn't have one
  if (patientUserId) {
    const patientUser = await User.findById(patientUserId);
    if (patientUser && patientUser.timeZone) {
      patientTz = patientUser.timeZone;
    }
  }

  // Define the selected 24-hour day in the patient's timezone
  const startOfPatientDay = dayjs.tz(`${dateString} 00:00:00`, patientTz);
  const endOfPatientDay = dayjs.tz(`${dateString} 23:59:59.999`, patientTz);

  const startUTC = startOfPatientDay.toDate();
  const endUTC = endOfPatientDay.toDate();

  // Find overlapping doctor-timezone days (at most 2 consecutive calendar days)
  const startInDoctorTz = dayjs(startUTC).tz(doctorTz);
  const endInDoctorTz = dayjs(endUTC).tz(doctorTz);

  // We will check Date 1 and Date 2 in the doctor's timezone
  const doctorDatesToCheck = [];
  let curr = startInDoctorTz.clone().startOf("day");
  while (curr.isBefore(endInDoctorTz) || curr.isSame(endInDoctorTz, "day")) {
    doctorDatesToCheck.push({
      dateStr: curr.format("YYYY-MM-DD"),
      dayName: curr.format("dddd")
    });
    curr = curr.add(1, "day");
  }

  const slotDuration = 30; // fixed
  const buffer = profile.buffer !== undefined ? profile.buffer : 0;

  const parseTimeStr = (str) => {
    if (!str) return 0;
    const match = str.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (!match) return 0;
    let h = Number(match[1]);
    const m = Number(match[2]);
    const ampm = match[3];
    if (ampm) {
      const isPM = ampm.toUpperCase() === "PM";
      if (isPM && h !== 12) h += 12;
      if (!isPM && h === 12) h = 0;
    }
    return h * 60 + m;
  };

  const candidateSlots = [];

  // Generate slots for each overlapping date in the doctor's timezone
  for (const { dateStr, dayName } of doctorDatesToCheck) {
    // If this date falls in doctor's unavailableDates list, skip
    if (profile.unavailableDates && profile.unavailableDates.includes(dateStr)) {
      continue;
    }

    const dayAvail = profile.availability.find(a => a.day === dayName);
    if (!dayAvail || !dayAvail.periods || dayAvail.periods.length === 0) {
      continue;
    }

    // Map and sort periods
    const periodsInMinutes = dayAvail.periods.map(p => ({
      startMin: parseTimeStr(p.startTime),
      endMin: parseTimeStr(p.endTime)
    })).filter(p => p.startMin < p.endMin);

    const mergedPeriods = [];
    if (periodsInMinutes.length > 0) {
      periodsInMinutes.sort((a, b) => a.startMin - b.startMin);
      let current = periodsInMinutes[0];
      for (let i = 1; i < periodsInMinutes.length; i++) {
        let next = periodsInMinutes[i];
        if (next.startMin <= current.endMin) {
          current.endMin = Math.max(current.endMin, next.endMin);
        } else {
          mergedPeriods.push(current);
          current = next;
        }
      }
      mergedPeriods.push(current);
    }

    mergedPeriods.forEach(({ startMin, endMin }) => {
      let currentStart = startMin;
      while (currentStart + slotDuration <= endMin) {
        // Construct the slot time as a Date in the doctor's timezone
        const startH = Math.floor(currentStart / 60);
        const startM = currentStart % 60;

        const slotDateInDoctorTz = dayjs.tz(`${dateStr} ${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}:00`, doctorTz);
        const slotDateUTC = slotDateInDoctorTz.toDate();

        // Check if the generated slot fits within the patient's selected 24-hour day
        if (slotDateUTC >= startUTC && slotDateUTC <= endUTC) {
          candidateSlots.push(slotDateUTC);
        }
        currentStart += slotDuration + buffer;
      }
    });
  }

  // Query already booked appointments for this doctor that overlap with the selected patient day
  const existingAppointments = await Appointment.find({
    doctorId,
    status: { $nin: ["CANCELLED", "PAYMENT_FAILED"] },
    startTime: { $lt: endUTC },
    endTime: { $gt: startUTC }
  });

  // Map each candidate slot to slot object with timezone-aware details
  const slotsWithBookingStatus = candidateSlots.map(slotDate => {
    const slotStart = slotDate;
    const slotEnd = dayjs(slotDate).add(slotDuration, "minute").toDate();

    // Check if the generated slot overlaps with any already booked appointment
    const hasOverlap = existingAppointments.some(app => {
      const appStart = new Date(app.startTime);
      const appEnd = new Date(app.endTime);
      return appStart < slotEnd && appEnd > slotStart;
    });

    return {
      startTime: slotStart.toISOString(),
      endTime: slotEnd.toISOString(),
      booked: hasOverlap || slotStart < new Date()
    };
  });

  // Sort slots chronologically using physical 'startTime' field
  slotsWithBookingStatus.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

  return slotsWithBookingStatus;
};

exports.verifyAppointment = async (appointmentId, isCompleted, userId) => {
  const appt = await Appointment.findById(appointmentId);
  if (!appt) {
    const err = new Error("Appointment not found");
    err.status = 404;
    throw err;
  }

  if (String(appt.patientId) !== userId) {
    const err = new Error("Forbidden: You are not authorized to verify this appointment");
    err.status = 403;
    throw err;
  }

  if (appt.status !== "COMPLETED" || appt.verificationStatus !== "PENDING") {
    const err = new Error("Appointment is not pending verification");
    err.status = 400;
    throw err;
  }

  if (isCompleted) {
    // Release escrow to doctor's wallet
    await walletService.releaseEscrowToDoctor(appt._id);
  } else {
    // Hold in escrow, mark as DISPUTED
    appt.verificationStatus = "DISPUTED";
    appt.verifiedAt = new Date();
    await appt.save();
  }

  return appt;
};

exports.getPaymentIntentForAppointment = async (appointmentId, patientId) => {
  const appt = await Appointment.findById(appointmentId);
  if (!appt) {
    const err = new Error("Appointment not found");
    err.status = 404;
    throw err;
  }

  if (String(appt.patientId) !== patientId) {
    const err = new Error("Forbidden: You are not authorized to pay for this appointment");
    err.status = 403;
    throw err;
  }

  if (appt.paymentStatus !== "UNPAID" || appt.status !== "PENDING") {
    const err = new Error("This appointment does not require payment");
    err.status = 400;
    throw err;
  }

  let payment = await Payment.findOne({
    appointmentIds: appt._id,
    status: "PENDING"
  });

  if (!payment) {
    const netAmount = appt.fee - (appt.discount || 0);
    const clientSecret = await paymentService.createPaymentIntentForAppointments({
      appointments: [appt],
      payerId: patientId,
      payeeId: appt.doctorId,
      amount: netAmount,
    });
    return { clientSecret, amount: netAmount };
  }

  const clientSecret = await paymentService.getPaymentIntentClientSecret(payment);
  return { clientSecret, amount: payment.amountInCents / 100 };
};

const refundAppointmentAndCancel = async (appt, reason) => {
  appt.status = "CANCELLED";

  if (appt.paymentStatus === "PAID") {
    const payment = await Payment.findOne({
      appointmentIds: appt._id,
      status: { $in: ["SUCCESS", "PARTIALLY_REFUNDED"] }
    });
    if (payment) {
      try {
        const refundAmountInCents = Math.round((appt.fee - (appt.discount || 0)) * 100);
        if (refundAmountInCents > 0) {
          await paymentService.refundPaymentIntent(payment.stripePaymentIntentId, refundAmountInCents);
        }

        const otherAppts = await Appointment.find({
          _id: { $in: payment.appointmentIds, $ne: appt._id },
          status: { $nin: ["CANCELLED", "PAYMENT_FAILED"] }
        });
        if (otherAppts.length === 0) {
          payment.status = "REFUNDED";
        } else {
          payment.status = "PARTIALLY_REFUNDED";
        }
        await payment.save();

        appt.paymentStatus = "FAILED";

        // Log transaction for Patient
        await Transaction.create({
          userId: appt.patientId,
          amount: appt.fee,
          discount: appt.discount || 0,
          type: "refunded",
          status: "SUCCESS",
          appointmentId: appt._id,
          description: `Refund: ${reason}`
        });

        console.log(`✅ Stripe refund executed successfully for appointment ${appt._id}`);
      } catch (stripeErr) {
        console.error(`❌ Stripe refund failed for appt ${appt._id}:`, stripeErr.message);

        await Transaction.create({
          userId: appt.patientId,
          amount: appt.fee,
          discount: appt.discount || 0,
          type: "refunded",
          status: "FAILED",
          appointmentId: appt._id,
          description: `Automated refund failed: ${stripeErr.message}`
        });
      }
    }
  }

  await appt.save();
};

const autoVerifyElapsedAppointments = async () => {
  try {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const appts = await Appointment.find({
      status: "COMPLETED",
      verificationStatus: "PENDING",
      completedAt: { $lte: twentyFourHoursAgo }
    });

    for (const appt of appts) {
      console.log(`🤖 Auto-verifying appointment ${appt._id} (24h limit reached)`);
      await walletService.releaseEscrowToDoctor(appt._id);
    }
  } catch (err) {
    console.error("Error in autoVerifyElapsedAppointments background task:", err);
  }
};

const autoRefundPendingSchedules = async () => {
  try {
    const now = new Date();

    // 1. Pending for more than 12 hours since creation
    const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
    const elapsedCreatedAppts = await Appointment.find({
      status: "PENDING",
      createdAt: { $lte: twelveHoursAgo }
    });

    for (const appt of elapsedCreatedAppts) {
      await refundAppointmentAndCancel(appt, "Doctor didn't confirm in time");
    }

    // 2. Pending and the slot has already started/passed
    const elapsedSlotAppts = await Appointment.find({
      status: "PENDING",
      startTime: { $lte: now }
    });

    for (const appt of elapsedSlotAppts) {
      await refundAppointmentAndCancel(appt, "Appointment slot time elapsed without doctor confirmation");
    }
  } catch (err) {
    console.error("Error in autoRefundPendingSchedules background task:", err);
  }
};

const runAutomatedChecks = async () => {
  await autoVerifyElapsedAppointments();
  await autoRefundPendingSchedules();
};

exports.runAutomatedChecks = runAutomatedChecks;
exports.refundAppointmentAndCancel = refundAppointmentAndCancel;

exports.patientCancelAppointment = async (patientId, appointmentId) => {
  const appt = await Appointment.findById(appointmentId);
  if (!appt) {
    const err = new Error("Appointment not found");
    err.status = 404;
    throw err;
  }

  if (String(appt.patientId) !== patientId) {
    const err = new Error("Forbidden: You are not authorized to cancel this appointment");
    err.status = 403;
    throw err;
  }

  if (appt.status !== "PENDING") {
    const err = new Error("Only pending appointments can be cancelled by the patient");
    err.status = 400;
    throw err;
  }

  const wasPaid = appt.paymentStatus === "PAID";
  // Trigger automated Stripe refund and cancel
  await refundAppointmentAndCancel(appt, "Patient cancelled before doctor confirmation");
  
  const result = appt.toObject();
  result.wasPaid = wasPaid;
  return result;
};
