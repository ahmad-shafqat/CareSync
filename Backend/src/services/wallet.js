const Wallet = require("../models/wallet");
const Transaction = require("../models/transaction");
const Appointment = require("../models/appointment");

const getOrCreateWallet = async (userId) => {
  let wallet = await Wallet.findOne({ userId });
  if (!wallet) {
    wallet = await Wallet.create({ userId, availableBalance: 0, earning: 0 });
  }
  return wallet;
};

const dayjs = require("dayjs");

exports.getOrCreateWallet = getOrCreateWallet;

exports.getWalletAndTransactions = async (userId) => {
  const wallet = await getOrCreateWallet(userId);
  const transactions = await Transaction.find({ userId })
    .populate({
      path: "appointmentId",
      select: "startTime endTime fee discount status doctorId patientId",
      populate: [
        { path: "doctorId", select: "name" },
        { path: "patientId", select: "name" }
      ]
    })
    .sort({ createdAt: -1 })
    .lean();

  const Payment = require("../models/payment");
  const payments = await Payment.find({
    $or: [{ payerId: userId }, { payeeId: userId }]
  }).lean();

  const groupedList = [];
  const processedTxIds = new Set();

  for (const tx of transactions) {
    if (processedTxIds.has(tx._id.toString())) continue;

    if (tx.appointmentId && (tx.type === "deposit" || tx.type === "refunded")) {
      const apptIdStr = tx.appointmentId._id.toString();
      
      const payment = payments.find(p => 
        p.appointmentIds && p.appointmentIds.map(id => id.toString()).includes(apptIdStr)
      );

      if (payment) {
        const siblingTxs = transactions.filter(otherTx => {
          if (otherTx._id.toString() === tx._id.toString()) return false;
          if (otherTx.type !== tx.type) return false;
          if (!otherTx.appointmentId) return false;
          const otherApptIdStr = otherTx.appointmentId._id.toString();
          return payment.appointmentIds.map(id => id.toString()).includes(otherApptIdStr);
        });

        if (siblingTxs.length > 0) {
          const allGroupTxs = [tx, ...siblingTxs];
          
          allGroupTxs.forEach(t => processedTxIds.add(t._id.toString()));

          const totalAmount = allGroupTxs.reduce((sum, t) => sum + (t.amount || 0), 0);
          const totalDiscount = allGroupTxs.reduce((sum, t) => sum + (t.discount || 0), 0);
          
          const slotDetails = allGroupTxs.map(t => {
            const dateStr = dayjs(t.appointmentId.startTime).format("MMM DD");
            const timeStr = dayjs(t.appointmentId.startTime).format("hh:mm A");
            return `${dateStr} @ ${timeStr}`;
          }).join(", ");

          const groupDesc = tx.type === "deposit"
            ? `Payment for ${allGroupTxs.length} slots (${slotDetails})`
            : `Refund for ${allGroupTxs.length} slots (${slotDetails})`;

          const parentTx = {
            _id: `GROUP_${payment._id}_${tx.type}`,
            stripePaymentIntentId: payment.stripePaymentIntentId,
            paymentId: payment._id,
            userId: tx.userId,
            amount: totalAmount,
            discount: totalDiscount,
            type: tx.type,
            status: tx.status,
            description: groupDesc,
            createdAt: tx.createdAt,
            updatedAt: tx.updatedAt,
            appointments: allGroupTxs.map(t => ({
              _id: t._id,
              appointmentId: t.appointmentId._id,
              startTime: t.appointmentId.startTime,
              endTime: t.appointmentId.endTime,
              fee: t.amount,
              discount: t.discount,
              doctorName: t.appointmentId.doctorId?.name || "Doctor",
              patientName: t.appointmentId.patientId?.name || "Patient",
              status: t.status,
              description: t.description,
              createdAt: t.createdAt
            }))
          };

          groupedList.push(parentTx);
          continue;
        }
      }
    }

    processedTxIds.add(tx._id.toString());

    let associatedPayment = null;
    if (tx.appointmentId && (tx.type === "deposit" || tx.type === "refunded")) {
      const apptIdStr = tx.appointmentId._id.toString();
      associatedPayment = payments.find(p =>
        p.appointmentIds && p.appointmentIds.map(id => id.toString()).includes(apptIdStr)
      );
    }
    
    const singleTx = {
      ...tx,
      stripePaymentIntentId: associatedPayment ? associatedPayment.stripePaymentIntentId : null,
      paymentId: associatedPayment ? associatedPayment._id : null,
      appointments: tx.appointmentId ? [{
        _id: tx._id,
        appointmentId: tx.appointmentId._id,
        startTime: tx.appointmentId.startTime,
        endTime: tx.appointmentId.endTime,
        fee: tx.amount,
        discount: tx.discount,
        doctorName: tx.appointmentId.doctorId?.name || "Doctor",
        patientName: tx.appointmentId.patientId?.name || "Patient",
        status: tx.status,
        description: tx.description,
        createdAt: tx.createdAt
      }] : []
    };
    groupedList.push(singleTx);
  }

  return { wallet, transactions: groupedList };
};

exports.releaseEscrowToDoctor = async (appointmentId) => {
  const appt = await Appointment.findById(appointmentId);
  if (!appt) {
    throw new Error("Appointment not found");
  }

  //リリースは一度だけ行う
  if (appt.verificationStatus === "VERIFIED") {
    console.log(` Escrow already released for appointment ${appointmentId}`);
    return;
  }

  const doctorId = appt.doctorId;
  const amount = appt.fee || 0;

  // Doctor's Wallet
  const wallet = await getOrCreateWallet(doctorId);
  wallet.availableBalance += amount;
  await wallet.save();

  // Create Transaction Audit Log for Doctor
  await Transaction.create({
    userId: doctorId,
    amount,
    type: "released",
    status: "SUCCESS",
    appointmentId: appt._id,
    description: `Consultation fee released for appointment with patient.`
  });
  appt.verificationStatus = "VERIFIED";
  appt.verifiedAt = new Date();
  await appt.save();
};

exports.withdrawDoctorBalance = async (doctorId) => {
  const wallet = await getOrCreateWallet(doctorId);

  if (wallet.availableBalance <= 0) {
    const error = new Error("No available balance to withdraw");
    error.status = 400;
    throw error;
  }

  const amount = wallet.availableBalance;
  wallet.earning += amount;
  wallet.availableBalance = 0;
  await wallet.save();

  // Log Transaction for Doctor
  await Transaction.create({
    userId: doctorId,
    amount,
    type: "withdrawn",
    status: "SUCCESS",
    description: `Withdrew available balance to accumulated earnings.`
  });

  return wallet;
};
